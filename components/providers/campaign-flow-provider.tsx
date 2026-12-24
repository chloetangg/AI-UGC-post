"use client";

import { fetchWithBackup } from "@/lib/fetch-with-backup";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { getCampaign } from "@/lib/mock/campaign";
import { CONTENT_LANGUAGE } from "@/lib/i18n";
import { finalizeGeneratedHashtags, stripAllHashtagsFromCaption } from "@/lib/hashtags";
import { pickSuggestedStrategy, resolveStrategySelection } from "@/lib/content-strategy";
import { BAAN_YING_CONTENT_STRATEGY } from "@/lib/brand/baan-ying-strategy";
import { keywordsFromTitles } from "@/lib/title-keywords";
import { buildGenerateRequest } from "@/lib/generate-prompt";
import { clientAnalyticsSessionId } from "@/lib/analytics/track-client";
import { sendFunnelEvent } from "@/lib/analytics/funnel-client";
import type { GenerateActionType } from "@/lib/analytics/types";
import { currentReviewId } from "@/lib/entry-rating";
import type { GenerationMemory } from "@/lib/generation-variation";
import { emptyCustomerInfo, type CustomerInfo } from "@/types/customer";
import { unansweredQuestions } from "@/lib/review-form";
import { composeCoverImage, preloadCoverFile } from "@/lib/compose-cover-client";
import { layoutCoverOverlay } from "@/lib/cover/cover-title";
import { ensureCoverPlaceKeyword } from "@/lib/place-keyword";
import { normalizePhotoIndexes, pickFourGridSources } from "@/lib/cover/collage";
import { fontForTemplate, generateRandomFontAssignments } from "@/lib/cover/font-match";
import {
  autoMatchTemplate,
  isCoverTemplateId,
  isFourPhotoGridCover,
  parseRemainingPhotoIndexes,
  photosInIndexOrder,
  remainingPostPhotos,
} from "@/lib/cover/post-layout";
import {
  DEFAULT_COVER_TEMPLATE_ID,
  emptyProductFeedback,
  withDefaultBranch,
  type CoverState,
  type GeneratedContent,
  type PhotoItem,
  type ProductFeedback,
  type ResultDraft,
} from "@/types/content";
import {
  detectLocationPlacement,
  detectLocationTimeFormat,
  finalizeOfficialLocationTime,
  isLocationPlacement,
  isLocationTimeFormatId,
  planLocationTime,
  resolveDiningBranch,
} from "@/lib/locations";
import type { LocationPlacement, LocationTimeFormatId } from "@/lib/locations";
import { formatGenerationCostLog, type GenerationCostReport } from "@/lib/openai-usage";
import { saveSubmissionToServer } from "@/lib/save-submission-client";
import { createId } from "@/lib/id";
import { compressPhotoForGenerate, compressPhotosForGenerate, makePhotoThumbUrl } from "@/lib/compress-photo";
import type { FlowStep } from "@/lib/flow";
import { hasKeptAnswers, keepForReload, takeKeptAnswers } from "@/lib/speech/reload-keep";

const MAX_PHOTOS = 5;
const SERVER_DEFAULT = defaultPersisted();

type PersistedFlow = {
  submissionId: string;
  generationId: string;
  customer: CustomerInfo;
  productFeedback: ProductFeedback;
  photoCount: number;
  generated: GeneratedContent | null;
  draft: ResultDraft | null;
  cover: CoverState | null;
  selectedCoverTemplateId: string;
  variantIndex: number;
  locationFormatHistory: LocationTimeFormatId[];
  locationPlacementHistory: LocationPlacement[];
  contentAngleHistory: string[];
  kspHistory: string[];
  storylineHistory: string[];
  searchKeywordHistory: string[];
  coverTemplateHistory: string[];
  generationMemoryHistory: GenerationMemory[];
};


type CampaignFlowContextValue = {
  campaignId: string;
  hydrated: boolean;
  customer: CustomerInfo;
  productFeedback: ProductFeedback;
  photos: PhotoItem[];
  generated: GeneratedContent | null;
  draft: ResultDraft | null;
  cover: CoverState | null;
  coverComposing: boolean;
  selectedCoverTemplateId: string;
  generationId: string;
  setCustomer: (customer: CustomerInfo) => void;
  setProductFeedback: (productFeedback: ProductFeedback) => void;
  saveYouPage: () => Promise<void>;
  saveFeelExpense: () => Promise<void>;
  addPhotos: (files: File[]) => { added: number; rejected: number };
  removePhoto: (id: string) => void;
  /** Reloads the page with every answer and photo put back. Rejects, without reloading, when they cannot be kept. */
  reloadKeepingAnswers: () => Promise<void>;
  /** True after such a reload, once the answers are back. */
  answersRestored: boolean;
  generatePost: () => Promise<ResultDraft>;
  /** Call from the button that really starts a generation, after its own checks pass. */
  startGenerateAction: (actionType: GenerateActionType) => void;
  updateDraft: (draft: ResultDraft) => void;
  updateGeneratedTitles: (titles: [string, string, string]) => void;
  retryCover: () => Promise<void>;
  selectCoverTemplate: (templateId: string) => Promise<void>;
  canAccess: (step: FlowStep) => boolean;
  firstBlockedStep: (step: FlowStep) => FlowStep | null;
};

const CampaignFlowContext = createContext<CampaignFlowContextValue | null>(null);
const listeners = new Map<string, Set<() => void>>();
const memoryStore = new Map<string, PersistedFlow>();

function storageKey(campaignId: string) {
  return `xhs-ugc-flow:${campaignId}`;
}

function clearLegacyStorage(campaignId: string) {
  try {
    window.sessionStorage.removeItem(storageKey(campaignId));
  } catch {
    /* ignore */
  }
}

function defaultPersisted(): PersistedFlow {
  return {
    submissionId: "",
    generationId: "",
    customer: emptyCustomerInfo,
    productFeedback: emptyProductFeedback,
    photoCount: 0,
    generated: null,
    draft: null,
    cover: null,
    selectedCoverTemplateId: DEFAULT_COVER_TEMPLATE_ID,
    variantIndex: 0,
    locationFormatHistory: [],
    locationPlacementHistory: [],
    contentAngleHistory: [],
    kspHistory: [],
    storylineHistory: [],
    searchKeywordHistory: [],
    coverTemplateHistory: [],
    generationMemoryHistory: [],
  };
}

type KeptAnswers = Pick<PersistedFlow, "submissionId" | "customer" | "productFeedback"> & { files: File[] };

function isReviewFormComplete(customer: CustomerInfo, productFeedback: ProductFeedback) {
  return unansweredQuestions(customer, productFeedback).length === 0;
}

function readPersisted(campaignId: string): PersistedFlow {
  clearLegacyStorage(campaignId);
  return defaultPersisted();
}

function subscribeToFlow(campaignId: string, onStoreChange: () => void) {
  let set = listeners.get(campaignId);
  if (!set) {
    set = new Set();
    listeners.set(campaignId, set);
  }
  set.add(onStoreChange);
  return () => {
    set.delete(onStoreChange);
  };
}

function getFlowSnapshot(campaignId: string) {
  const cached = memoryStore.get(campaignId);
  const loaded = cached ?? readPersisted(campaignId);
  const productFeedback = withDefaultBranch(loaded.productFeedback, campaignId);
  const next =
    productFeedback.branch === loaded.productFeedback.branch
      ? loaded
      : { ...loaded, productFeedback };
  memoryStore.set(campaignId, next);
  return next;
}

function ensureSubmissionId(campaignId: string) {
  const current = getFlowSnapshot(campaignId);
  if (current.submissionId) return current.submissionId;
  const submissionId = createId();
  patchFlow(campaignId, { submissionId });
  return submissionId;
}

function revokeBlobUrl(url: string | null | undefined) {
  if (url?.startsWith("blob:")) URL.revokeObjectURL(url);
}

function patchFlow(campaignId: string, partial: Partial<PersistedFlow>) {
  const current = getFlowSnapshot(campaignId);
  const nextCoverUrl = partial.cover?.generatedCoverImageUrl;
  const previousCoverUrl = current.cover?.generatedCoverImageUrl;
  if (
    previousCoverUrl &&
    previousCoverUrl !== nextCoverUrl &&
    (partial.cover || nextCoverUrl === null)
  ) {
    revokeBlobUrl(previousCoverUrl);
  }
  const next = {
    ...current,
    ...partial,
    productFeedback: withDefaultBranch(partial.productFeedback ?? current.productFeedback, campaignId),
  };
  memoryStore.set(campaignId, next);
  listeners.get(campaignId)?.forEach((listener) => listener());
}

function draftFromGenerated(generated: GeneratedContent): ResultDraft {
  const finalized = finalizeGeneratedHashtags(generated.caption, generated.hashtags);
  return {
    selectedTitleIndex: 0,
    caption: finalized.caption,
    hashtags: [...finalized.hashtags],
  };
}

async function composeCoverFromState(cover: CoverState, files: File[], diningNote = "") {
  const templateId = isCoverTemplateId(cover.selectedCoverTemplateId)
    ? cover.selectedCoverTemplateId
    : DEFAULT_COVER_TEMPLATE_ID;
  const sourceIndex = cover.selectedPhotoIndex;
  const fourGrid = isFourPhotoGridCover(files.length, templateId);
  const chosen = fourGrid
    ? pickFourGridSources(
        files,
        normalizePhotoIndexes(cover.selectedPhotoIndexes ?? [], sourceIndex, files.length),
      )
    : [files[sourceIndex] ?? files[0]].filter((file): file is File => Boolean(file));
  if (!chosen[0] || !cover.coverTitle) {
    throw new Error("Cover generation failed");
  }
  // The overlay check can swap a line, so the place word is checked again on what is drawn.
  const overlay = ensureCoverPlaceKeyword(layoutCoverOverlay(cover.coverTitle, cover.coverSubtitle, [], { diningNote }));
  if (!overlay.title) {
    throw new Error("Cover generation failed");
  }
  return composeCoverImage({
    image: chosen[0],
    images: fourGrid ? chosen.slice(1) : [],
    title: overlay.title,
    subtitle: overlay.subtitle,
    templateId,
    fontId: fontForTemplate(templateId, cover.templateFontIds, cover.selectedFontId),
  });
}

function emptySubscribe() {
  return () => {};
}

function clientTrue() {
  return true;
}

function serverFalse() {
  return false;
}

export function CampaignFlowProvider({
  campaignId,
  children,
}: {
  campaignId: string;
  children: ReactNode;
}) {
  const persisted = useSyncExternalStore(
    (onChange) => subscribeToFlow(campaignId, onChange),
    () => getFlowSnapshot(campaignId),
    () => SERVER_DEFAULT,
  );
  const hydrated = useSyncExternalStore(emptySubscribe, clientTrue, serverFalse);

  const [photos, setPhotos] = useState<PhotoItem[]>([]);
  const photosRef = useRef<PhotoItem[]>([]);
  const photoPrepRef = useRef(new Map<string, Promise<void>>());
  const generateInFlightRef = useRef<Promise<ResultDraft> | null>(null);
  /** The click waiting for its request. generatePost takes it once, so a rerender cannot reuse it. */
  const pendingActionRef = useRef<{ actionId: string; actionType: GenerateActionType } | null>(null);
  const [coverComposing, setCoverComposing] = useState(false);
  const composeInFlightRef = useRef<Promise<void> | null>(null);

  const setCustomer = useCallback(
    (customer: CustomerInfo) => {
      patchFlow(campaignId, { customer });
    },
    [campaignId],
  );

  const setProductFeedback = useCallback(
    (productFeedback: ProductFeedback) => {
      patchFlow(campaignId, { productFeedback: withDefaultBranch(productFeedback, campaignId) });
    },
    [campaignId],
  );

  const saveYouPage = useCallback(async () => {
    ensureSubmissionId(campaignId);
  }, [campaignId]);

  const saveFeelExpense = useCallback(async () => {
    const submissionId = ensureSubmissionId(campaignId);
    const current = getFlowSnapshot(campaignId);
    const origin = current.customer.location.trim();
    try {
      await saveSubmissionToServer({
        submissionId,
        campaignId,
        customer: {
          ageRange: current.customer.ageRange,
          gender: current.customer.gender,
          location: origin,
          countryIso2: current.customer.countryIso2,
          countryCode: current.customer.countryCode,
        },
        customerType: current.productFeedback.customerType,
        visitFrequency: current.productFeedback.visitFrequency,
        mealExpenseThb: current.productFeedback.totalMealExpense,
        discoverySource: current.productFeedback.discoverySource ?? "",
        discoverySourceOther:
          current.productFeedback.discoverySource === "Others"
            ? current.productFeedback.discoverySourceOther?.trim() ?? ""
            : "",
        servedBy: current.productFeedback.servedBy?.trim() ?? "",
        origin,
        diningExperienceNote: current.productFeedback.diningExperienceNote,
      });
    } catch (error) {
      console.error("[submissions] origin save failed", error);
    }
  }, [campaignId]);

  const addPhotos = useCallback(
    (files: File[]) => {
      const acceptedTypes = ["image/jpeg", "image/png", "image/webp"];
      const current = photosRef.current;
      const next = [...current];
      let added = 0;
      let rejected = 0;

      for (const file of files) {
        const okType =
          acceptedTypes.includes(file.type) || /\.(jpe?g|png|webp)$/i.test(file.name);
        if (!okType || next.length >= MAX_PHOTOS) {
          rejected += 1;
          continue;
        }
        const id = createId();
        next.push({
          id,
          name: file.name,
          previewUrl: URL.createObjectURL(file),
          file,
        });
        added += 1;
        preloadCoverFile(file, `photo-${id}.jpg`);
        const prep = Promise.all([compressPhotoForGenerate(file), makePhotoThumbUrl(file)]).then(
          ([compressed, thumbUrl]) => {
            const currentPhoto = photosRef.current.find((photo) => photo.id === id);
            if (!currentPhoto) {
              revokeBlobUrl(thumbUrl);
              return;
            }
            const updated = photosRef.current.map((photo) =>
              photo.id === id
                ? {
                    ...photo,
                    uploadFile: compressed,
                    thumbUrl: thumbUrl || photo.thumbUrl,
                  }
                : photo,
            );
            photosRef.current = updated;
            setPhotos(updated);
          },
        );
        photoPrepRef.current.set(id, prep);
      }

      if (added > 0) {
        photosRef.current = next;
        setPhotos(next);
        patchFlow(campaignId, { photoCount: next.length });
      }

      return { added, rejected };
    },
    [campaignId],
  );

  const removePhoto = useCallback(
    (id: string) => {
      const current = photosRef.current;
      const target = current.find((photo) => photo.id === id);
      if (target) {
        revokeBlobUrl(target.previewUrl);
        revokeBlobUrl(target.thumbUrl);
        photoPrepRef.current.delete(id);
      }
      const next = current.filter((photo) => photo.id !== id);
      photosRef.current = next;
      setPhotos(next);
      patchFlow(campaignId, { photoCount: next.length });
    },
    [campaignId],
  );

  const [answersRestored, setAnswersRestored] = useState(false);

  const reloadKeepingAnswers = useCallback(async () => {
    const { submissionId, customer, productFeedback } = getFlowSnapshot(campaignId);
    const kept: KeptAnswers = {
      submissionId,
      customer,
      productFeedback,
      files: photosRef.current.map((photo) => photo.file),
    };
    await keepForReload(campaignId, kept);
    window.location.reload();
  }, [campaignId]);

  useEffect(() => {
    if (!hasKeptAnswers(campaignId)) return;
    void takeKeptAnswers<KeptAnswers>(campaignId)
      .then((kept) => {
        if (!kept) return;
        const { files, ...answers } = kept;
        patchFlow(campaignId, answers);
        if (files.length > 0) addPhotos(files);
        setAnswersRestored(true);
      })
      .catch((error) => console.error("[voice] answers not restored after reload", error));
  }, [addPhotos, campaignId]);

  const composeCurrentCover = useCallback(async (next: Partial<CoverState> = {}) => {
    const cover = getFlowSnapshot(campaignId).cover;
    if (!cover) return;
    const merged: CoverState = { ...cover, ...next, error: null };
    patchFlow(campaignId, { cover: merged });
    if (composeInFlightRef.current) await composeInFlightRef.current;

    const latest = getFlowSnapshot(campaignId).cover ?? merged;
    const title = latest.coverTitle;
    const photoIndex = latest.selectedPhotoIndex;
    const templateId = latest.selectedCoverTemplateId;
    const fontId = latest.selectedFontId;

    const run = (async () => {
      await Promise.all([...photoPrepRef.current.values()]);
      const files = photosRef.current.map((photo) => photo.file).filter(Boolean);
      const photo = files[photoIndex] ?? files[0];
      if (!photo || !title) {
        patchFlow(campaignId, {
          cover: { ...latest, error: "Cover generation failed" },
        });
        setCoverComposing(false);
        return;
      }
      try {
        setCoverComposing(true);
        const imageUrl = await composeCoverFromState(
          latest,
          files,
          getFlowSnapshot(campaignId).productFeedback.diningExperienceNote,
        );
        const after = getFlowSnapshot(campaignId).cover;
        if (
          after &&
          after.selectedPhotoIndex === photoIndex &&
          after.coverTitle === title &&
          after.selectedCoverTemplateId === templateId &&
          after.selectedFontId === fontId
        ) {
          patchFlow(campaignId, {
            cover: {
              ...after,
              generatedCoverImageUrl: imageUrl,
              error: null,
            },
          });
        }
      } catch (error) {
        const message = error instanceof Error ? error.message : "Cover generation failed";
        const after = getFlowSnapshot(campaignId).cover;
        if (
          after &&
          after.selectedPhotoIndex === photoIndex &&
          after.coverTitle === title &&
          after.selectedCoverTemplateId === templateId &&
          after.selectedFontId === fontId
        ) {
          patchFlow(campaignId, {
            cover: {
              ...after,
              generatedCoverImageUrl: null,
              error: message,
            },
          });
        }
      } finally {
        setCoverComposing(false);
      }
    })();

    composeInFlightRef.current = run;
    void run.finally(() => {
      if (composeInFlightRef.current === run) composeInFlightRef.current = null;
    });
    return run;
  }, [campaignId]);

  /** Arms the click. `generate` is written only when generatePost really starts a request for it. */
  const startGenerateAction = useCallback((actionType: GenerateActionType) => {
    pendingActionRef.current = { actionId: createId(), actionType };
  }, []);

  const generatePost = useCallback(async () => {
    if (generateInFlightRef.current) {
      return generateInFlightRef.current;
    }
    const action = pendingActionRef.current;
    pendingActionRef.current = null;
    if (action) {
      const metadata = {
        campaignId,
        reviewId: currentReviewId(campaignId),
        actionId: action.actionId,
        actionType: action.actionType,
        previousGenerationId: getFlowSnapshot(campaignId).generationId,
      };
      void (async () => {
        for (let attempt = 0; attempt < 2; attempt += 1) {
          if (await sendFunnelEvent({ eventType: "generate", metadata })) return;
        }
        console.error(`[analytics] generate ${action.actionType} was not recorded (${action.actionId})`);
      })();
    }

    const run = (async () => {
    await Promise.all([...photoPrepRef.current.values()]);
    const current = getFlowSnapshot(campaignId);
    const campaign = getCampaign(campaignId);
    const files = photosRef.current.map((photo) => photo.file).filter(Boolean);
    const previousTitles = current.generated?.titles?.filter(Boolean) ?? [];
    const previousSelectedTitle =
      current.draft && current.generated
        ? current.generated.titles[current.draft.selectedTitleIndex] || previousTitles[0] || ""
        : previousTitles[0] || "";
    const previousCaption = current.draft?.caption?.trim() || current.generated?.caption?.trim() || "";
    const history = current.locationFormatHistory ?? [];
    const placementHistory = current.locationPlacementHistory ?? [];
    const detectedPrevious = previousCaption ? detectLocationTimeFormat(previousCaption) : "";
    const previousLocationFormat =
      history[history.length - 1] || (isLocationTimeFormatId(detectedPrevious) ? detectedPrevious : "");
    const previousLocationFormats = history.length > 0 ? history : previousLocationFormat ? [previousLocationFormat] : [];
    const diningBranch = resolveDiningBranch(current.productFeedback.branch);
    const previousLocationPlacement =
      placementHistory[placementHistory.length - 1] ||
      (previousCaption ? detectLocationPlacement(previousCaption, diningBranch) : "");
    const locationPlan = planLocationTime({
      branch: diningBranch,
      previousPlacement: previousLocationPlacement,
      previousFormat: previousLocationFormat,
      recentFormats: previousLocationFormats,
    });
    const requiredLocationFormat = locationPlan.format;
    const recommendTo = [
      ...current.productFeedback.recommendTo,
      current.productFeedback.recommendToOther?.trim() ?? "",
    ].filter(Boolean);
    const angleInput = {
      branch: diningBranch,
      customerType: current.productFeedback.customerType,
      visitFrequency: current.productFeedback.visitFrequency,
      enjoyMost: current.productFeedback.enjoyMost,
      recommendedDishes: current.productFeedback.recommendedDishes,
      variantIndex: current.variantIndex,
    };
    const strategyLibrary = campaign.contentStrategy ?? BAAN_YING_CONTENT_STRATEGY;
    const previousContentAngle = (current.contentAngleHistory ?? []).at(-1) || "";
    const previousKspId = (current.kspHistory ?? []).at(-1) || "";
    const previousStorylineId = (current.storylineHistory ?? []).at(-1) || "";
    const previousSearchKeyword = (current.searchKeywordHistory ?? []).at(-1) || "";
    const suggestedStrategy = pickSuggestedStrategy(
      strategyLibrary,
      {
        ...angleInput,
        recommendedDishOther: current.productFeedback.recommendedDishOther,
        recommendTo,
        diningExperienceNote: current.productFeedback.diningExperienceNote ?? "",
        dinerOrigin: current.customer.location.trim(),
        dinerAgeRange: current.customer.ageRange,
        dinerGender: current.customer.gender,
        photoCount: files.length || current.photoCount,
      },
      {
        previousKspId,
        previousStorylineId,
        previousContentAngleId: previousContentAngle,
        previousSearchKeyword,
        previousTitleKeywords: previousTitles.length > 0 ? keywordsFromTitles(previousTitles) : [],
      },
    );
    const payload = {
      ...buildGenerateRequest(campaign, {
      ...angleInput,
      recommendedDishOther: current.productFeedback.recommendedDishOther,
      enjoyMostOther: current.productFeedback.enjoyMostOther,
      recommendTo,
      recommendToOther: current.productFeedback.recommendToOther,
      diningExperienceNote: current.productFeedback.diningExperienceNote ?? "",
      totalMealExpense: current.productFeedback.totalMealExpense,
      mealExpenseRange: current.productFeedback.mealExpenseRange,
      photoCount: files.length || current.photoCount,
      contentType: campaign.contentStyle.contentType,
      productName: campaign.productName,
      contentLanguage: CONTENT_LANGUAGE,
      dinerOrigin: current.customer.location.trim(),
      dinerAgeRange: current.customer.ageRange || "",
      dinerGender: current.customer.gender || "",
      dinerCountryIso2: current.customer.countryIso2 || "",
      dinerCountryCode: current.customer.countryCode || "",
      previousTitle: previousSelectedTitle,
      previousCaption: stripAllHashtagsFromCaption(previousCaption),
      previousTitles: previousTitles.length > 0 ? previousTitles : undefined,
      previousTitleKeywords: previousTitles.length > 0 ? keywordsFromTitles(previousTitles) : undefined,
      previousLocationFormat,
      previousLocationFormats,
      requiredLocationFormat,
      previousLocationPlacement,
      requiredLocationPlacement: locationPlan.placement,
      requiredInlineLocationStyle: locationPlan.inlineStyle,
      requiredInlineLocationSlot: locationPlan.inlineSlot,
      previousHashtags: current.draft?.hashtags ?? current.generated?.hashtags,
      previousContentAngle,
      suggestedContentAngle: suggestedStrategy.contentAngleId,
      suggestedKspId: suggestedStrategy.kspId,
      suggestedStorylineId: suggestedStrategy.storylineId,
      suggestedSearchKeyword: suggestedStrategy.searchKeyword,
      previousKspId,
      previousStorylineId,
      previousSearchKeyword,
      previousCoverTemplateId: current.cover?.selectedCoverTemplateId || "",
      previousCoverTitle: [current.cover?.coverTitle || current.generated?.coverTitle, current.cover?.coverSubtitle || current.generated?.coverSubtitle]
        .filter((part) => Boolean(part?.trim()))
        .join(" / "),
      previousGenerationMemories:
        current.generationMemoryHistory?.length > 0 ? current.generationMemoryHistory : undefined,
      campaignId,
      submissionId: ensureSubmissionId(campaignId),
    }),
      analyticsSessionId: clientAnalyticsSessionId(),
      reviewId: currentReviewId(campaignId),
      discoverySource: current.productFeedback.discoverySource,
      generationActionId: action?.actionId ?? "",
      generationActionType: action?.actionType ?? "",
    };

    const form = new FormData();
    form.append("payload", JSON.stringify(payload));
    const uploadPhotos = await compressPhotosForGenerate(
      photosRef.current.map((photo) => photo.uploadFile ?? photo.file).filter(Boolean),
    );
    uploadPhotos.forEach((file) => form.append("photos", file));

    const response = await fetchWithBackup("/api/generate", {
      method: "POST",
      body: form,
    }, { backupAfterMs: 30_000, giveUpAfterMs: 70_000 });
    let data: GeneratedContent & {
      error?: string;
      locationFormat?: string;
      locationPlacement?: string;
      cost?: GenerationCostReport;
      generationId?: string;
      generationMemory?: GenerationMemory;
    };
    try {
      data = (await response.json()) as GeneratedContent & {
        error?: string;
        locationFormat?: string;
        locationPlacement?: string;
        cost?: GenerationCostReport;
        generationId?: string;
        generationMemory?: GenerationMemory;
      };
    } catch {
      if (response.status === 413) {
        throw new Error("Photos are too large to upload. Try 1–2 smaller photos.");
      }
      if (response.status === 504 || response.status === 502) {
        throw new Error("Generation timed out on the server. Retry with fewer photos.");
      }
      throw new Error("Generation failed");
    }
    if (!response.ok) {
      if (response.status === 413) {
        throw new Error("Photos are too large to upload. Try 1–2 smaller photos.");
      }
      throw new Error(data.error || "Generation failed");
    }
    if (!data.titles?.[0] || !data.titles?.[1] || !data.titles?.[2] || !data.caption) {
      throw new Error("Incomplete model output");
    }
    if (data.cost) {
      console.log(formatGenerationCostLog(data.cost));
    }

    const finalized = finalizeGeneratedHashtags(
      data.caption,
      data.hashtags,
      current.draft?.hashtags ?? current.generated?.hashtags,
    );
    const located = finalizeOfficialLocationTime({
      caption: finalized.caption,
      branch: diningBranch,
      placement: isLocationPlacement(data.locationPlacement)
        ? data.locationPlacement
        : locationPlan.placement,
      format: isLocationTimeFormatId(data.locationFormat) ? data.locationFormat : requiredLocationFormat,
      previousPlacement: previousLocationPlacement,
      previousFormat: previousLocationFormat,
      recentFormats: previousLocationFormats,
      inlineStyle: locationPlan.inlineStyle,
      inlineSlot: locationPlan.inlineSlot,
    });
    const maxPhotoIndex = Math.max(files.length - 1, 0);
    const aiSelectedPhotoIndex = Math.min(
      Math.max(data.selectedPhotoIndex ?? 0, 0),
      maxPhotoIndex,
    );
    const selectedPhotoIndexes = normalizePhotoIndexes(
      data.selectedPhotoIndexes ?? [aiSelectedPhotoIndex],
      aiSelectedPhotoIndex,
      files.length || 1,
    );
    const coverContext = {
      branch: diningBranch,
      dishes: [
        ...current.productFeedback.recommendedDishes.filter((dish) => dish !== "Others"),
        current.productFeedback.recommendedDishOther?.trim() ?? "",
      ].filter(Boolean),
      previousCoverTitle: current.cover?.coverTitle || current.generated?.coverTitle,
      variantIndex: current.variantIndex,
      kspId: data.selectedKspId || suggestedStrategy.kspId,
      contentAngleId: data.selectedContentAngleId || suggestedStrategy.contentAngleId,
      diningNote: current.productFeedback.diningExperienceNote,
      mealAmount: current.productFeedback.totalMealExpense,
      enjoyMost: current.productFeedback.enjoyMost,
      recommendTo: current.productFeedback.recommendTo,
      visitFrequency: current.productFeedback.visitFrequency,
      customerType: current.productFeedback.customerType,
    };
    const overlay = ensureCoverPlaceKeyword(layoutCoverOverlay(data.coverTitle ?? "", data.coverSubtitle ?? "", [
      data.titles[0],
      data.titles[1],
      data.titles[2],
    ], {
      ...coverContext,
      sourceTexts: [data.titles[0], data.titles[1], data.titles[2], data.caption],
    }), diningBranch);
    const coverTitle = overlay.title;
    const coverSubtitle = overlay.subtitle;
    const previousTemplateId = current.cover?.selectedCoverTemplateId || "";
    const selectedTemplateId = autoMatchTemplate({
      selected: data.selectedTemplateId,
      suitable: data.suitableTemplateIds,
      previousTemplateId,
      recentTemplateIds: current.coverTemplateHistory ?? [],
      photoCount: files.length || 1,
    });
    const remainingPhotoIndexes = parseRemainingPhotoIndexes(
      data.remainingPhotoIndexes,
      aiSelectedPhotoIndex,
      files.length || 1,
      selectedTemplateId,
      selectedPhotoIndexes,
    );
    const templateFontIds = generateRandomFontAssignments();
    const selectedFontId = fontForTemplate(selectedTemplateId, templateFontIds);
    const coverSourcePhoto = photosRef.current[aiSelectedPhotoIndex] ?? photosRef.current[0] ?? null;
    const remainingPhotos = photosInIndexOrder(photosRef.current, remainingPhotoIndexes);
    const nextGenerated: GeneratedContent = {
      titles: [data.titles[0], data.titles[1], data.titles[2]],
      caption: located.caption,
      hashtags: finalized.hashtags,
      coverTitle,
      coverSubtitle,
      selectedPhotoIndex: aiSelectedPhotoIndex,
      selectedPhotoIndexes,
      photoSelectionReason: data.photoSelectionReason?.trim() || "",
      selectedTemplateId,
      suitableTemplateIds: data.suitableTemplateIds ?? [],
      remainingPhotoIndexes,
      remainingOrderPattern: data.remainingOrderPattern?.trim() || "",
    };
    const nextDraft = draftFromGenerated(nextGenerated);
    const nextCover: CoverState = {
      coverTitle,
      coverSubtitle,
      selectedPhotoIndex: nextGenerated.selectedPhotoIndex,
      selectedPhotoIndexes,
      generatedCoverImageUrl: null,
      selectedCoverTemplateId: selectedTemplateId,
      selectedFontId,
      templateFontIds,
      coverSourcePhotoId: coverSourcePhoto?.id ?? null,
      remainingPhotoIds: remainingPhotos.map((photo) => photo.id),
      error: null,
    };
    const usedFormat = located.format;
    const locationFormatHistory = usedFormat
      ? [...previousLocationFormats, usedFormat].slice(-6)
      : previousLocationFormats;
    const locationPlacementHistory = [...placementHistory, located.placement].slice(-6);
    const selectedStrategy = resolveStrategySelection(strategyLibrary, suggestedStrategy, {
      kspId: data.selectedKspId,
      storylineId: data.selectedStorylineId,
      contentAngleId: data.selectedContentAngleId,
      searchKeyword: data.selectedSearchKeyword,
    });
    const contentAngleHistory = [...(current.contentAngleHistory ?? []), selectedStrategy.contentAngleId].slice(-8);
    const kspHistory = [...(current.kspHistory ?? []), selectedStrategy.kspId].slice(-8);
    const storylineHistory = [...(current.storylineHistory ?? []), selectedStrategy.storylineId].slice(-8);
    const searchKeywordHistory = [...(current.searchKeywordHistory ?? []), selectedStrategy.searchKeyword].slice(-8);
    const coverTemplateHistory = [...(current.coverTemplateHistory ?? []), selectedTemplateId].slice(-9);
    const generationMemoryHistory = [
      ...(current.generationMemoryHistory ?? []),
      data.generationMemory,
    ].filter((item): item is GenerationMemory => Boolean(item?.contentFocus)).slice(-3);
    const generationId = data.generationId?.trim() || "";
    patchFlow(campaignId, {
      generationId,
      generated: {
        ...nextGenerated,
        selectedKspId: selectedStrategy.kspId,
        selectedStorylineId: selectedStrategy.storylineId,
        selectedContentAngleId: selectedStrategy.contentAngleId,
        selectedSearchKeyword: selectedStrategy.searchKeyword,
      },
      draft: nextDraft,
      cover: nextCover,
      variantIndex: current.variantIndex + 1,
      locationFormatHistory,
      locationPlacementHistory,
      contentAngleHistory,
      kspHistory,
      storylineHistory,
      searchKeywordHistory,
      coverTemplateHistory,
      generationMemoryHistory,
      selectedCoverTemplateId: selectedTemplateId,
    });

    // The text is ready, so the result page opens now. The cover finishes there, behind its own loading state.
    setCoverComposing(true);
    void composeCurrentCover();

    return nextDraft;
    })();

    generateInFlightRef.current = run;
    void run.finally(() => {
      if (generateInFlightRef.current === run) {
        generateInFlightRef.current = null;
      }
    }).catch(() => {});
    return run;
  }, [campaignId, composeCurrentCover]);

  const retryCover = useCallback(async () => {
    await composeCurrentCover();
  }, [composeCurrentCover]);

  const selectCoverTemplate = useCallback(
    async (templateId: string) => {
      if (!isCoverTemplateId(templateId)) return;
      const cover = getFlowSnapshot(campaignId).cover;
      if (!cover || cover.selectedCoverTemplateId === templateId) return;
      const snapshot = getFlowSnapshot(campaignId);
      const remaining = remainingPostPhotos(photosRef.current, templateId, {
        id: cover.coverSourcePhotoId,
        index: cover.selectedPhotoIndex,
        remainingOrder: snapshot.generated?.remainingPhotoIndexes,
        coverPhotoIndexes: cover.selectedPhotoIndexes,
      });
      patchFlow(campaignId, { selectedCoverTemplateId: templateId });
      await composeCurrentCover({
        selectedCoverTemplateId: templateId,
        selectedFontId: fontForTemplate(templateId, cover.templateFontIds, cover.selectedFontId),
        remainingPhotoIds: remaining.map((photo) => photo.id),
      });
    },
    [campaignId, composeCurrentCover],
  );

  const updateDraft = useCallback(
    (draft: ResultDraft) => {
      patchFlow(campaignId, { draft });
    },
    [campaignId],
  );

  const updateGeneratedTitles = useCallback(
    (titles: [string, string, string]) => {
      const generated = getFlowSnapshot(campaignId).generated;
      if (!generated) return;
      patchFlow(campaignId, { generated: { ...generated, titles } });
    },
    [campaignId],
  );

  const photoReady = photos.length > 0 || persisted.photoCount > 0;

  const canAccess = useCallback(
    (step: FlowStep) => {
      switch (step) {
        case "landing":
        case "customer":
        case "experience":
        case "upload":
          return true;
        case "generating":
        case "result":
        case "publish":
          return isReviewFormComplete(persisted.customer, persisted.productFeedback) && photoReady;
        default:
          return false;
      }
    },
    [persisted.customer, persisted.productFeedback, photoReady],
  );

  const firstBlockedStep = useCallback(
    (step: FlowStep): FlowStep | null => {
      if (canAccess(step)) return null;
      if (!isReviewFormComplete(persisted.customer, persisted.productFeedback) || !photoReady) return "experience";
      return "experience";
    },
    [canAccess, persisted.customer, persisted.productFeedback, photoReady],
  );

  const value = useMemo(
    () => ({
      campaignId,
      hydrated,
      customer: persisted.customer,
      productFeedback: persisted.productFeedback,
      photos,
      generated: persisted.generated,
      draft: persisted.draft,
      cover: persisted.cover,
      coverComposing,
      selectedCoverTemplateId: isCoverTemplateId(persisted.selectedCoverTemplateId)
        ? persisted.selectedCoverTemplateId
        : DEFAULT_COVER_TEMPLATE_ID,
      generationId: persisted.generationId,
      setCustomer,
      setProductFeedback,
      saveYouPage,
      saveFeelExpense,
      addPhotos,
      removePhoto,
      reloadKeepingAnswers,
      answersRestored,
      generatePost,
      startGenerateAction,
      updateDraft,
      updateGeneratedTitles,
      retryCover,
      selectCoverTemplate,
      canAccess,
      firstBlockedStep,
    }),
    [
      campaignId,
      hydrated,
      persisted.customer,
      persisted.productFeedback,
      persisted.generated,
      persisted.draft,
      persisted.cover,
      persisted.selectedCoverTemplateId,
      persisted.generationId,
      coverComposing,
      photos,
      setCustomer,
      setProductFeedback,
      saveYouPage,
      saveFeelExpense,
      addPhotos,
      removePhoto,
      reloadKeepingAnswers,
      answersRestored,
      generatePost,
      startGenerateAction,
      updateDraft,
      updateGeneratedTitles,
      retryCover,
      selectCoverTemplate,
      canAccess,
      firstBlockedStep,
    ],
  );

  return (
    <CampaignFlowContext.Provider value={value}>{children}</CampaignFlowContext.Provider>
  );
}

export function useCampaignFlow() {
  const context = useContext(CampaignFlowContext);
  if (!context) {
    throw new Error("useCampaignFlow must be used within CampaignFlowProvider");
  }
  return context;
}

export { MAX_PHOTOS };
