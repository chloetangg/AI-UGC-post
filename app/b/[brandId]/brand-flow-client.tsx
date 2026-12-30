"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { LanguageSwitch } from "@/components/campaign/LanguageSwitch";
import { PageTitle } from "@/components/campaign/PageTitle";
import { StickyAction } from "@/components/campaign/StickyAction";
import { GeneratingState } from "@/components/generation/GeneratingState";
import { LanguageProvider, useLanguage } from "@/components/providers/language-provider";
import { CaptionEditor } from "@/components/result/CaptionEditor";
import { CoverEditor } from "@/components/result/CoverEditor";
import { TemplatePicker } from "@/components/result/TemplatePicker";
import { TitleSelector } from "@/components/result/TitleSelector";
import { Button } from "@/components/ui/button";
import type { AnalyticsEventType, GenerateActionType } from "@/lib/analytics/types";
import { clientAnalyticsSessionId } from "@/lib/analytics/track-client";
import type { BrandPost } from "@/lib/brands/post-rules";
import { withBrandName, type BrandConfig, type UiLanguage } from "@/lib/brands/types";
import { composeCoverImage, preloadCoverFile } from "@/lib/compose-cover-client";
import { compressPhotosForGenerate } from "@/lib/compress-photo";
import { memoCoverPoints } from "@/lib/cover/cover-caption-fit";
import { autoMatchTemplate, buildFinalSlides, coverPhotoSlots, parseRemainingPhotoIndexes } from "@/lib/cover/post-layout";
import { fetchWithBackup } from "@/lib/fetch-with-backup";
import { stripAllHashtagsFromCaption } from "@/lib/hashtags";
import { createId } from "@/lib/id";
import { hasKeptAnswers, keepForReload, takeKeptAnswers } from "@/lib/speech/reload-keep";
import type { CoverState } from "@/types/content";
import { BrandShell, StepProgress } from "./brand-shell";
import { HashtagField } from "./hashtag-field";
import { MAX_PHOTOS, type Photo } from "./photo-field";
import { FeedbackStep, isLowRating, RatingStep, ThanksStep } from "./rating-step";
import { emptyForm, ReviewForm, unanswered, type ReviewFormState } from "./review-form";
import { ShareStep, usePublishPackage } from "./share-step";

type Post = BrandPost & { hashtags: string[]; selected: 0 | 1 | 2 };
type View = "rating" | "feedback" | "thanks" | "review" | "generating" | "post" | "share";
const VIEWS: View[] = ["rating", "feedback", "thanks", "review", "generating", "post", "share"];
/** One star rating and everything after it. */
type Round = { reviewId: string; submissionId: string; savedRating: number | null };
type Kept = { form: ReviewFormState; files: File[]; round: Round };

const PHOTO_TYPES = /^image\/(jpeg|png|webp)$/;
/** Same key as components/providers/language-provider.tsx, which starts in English when nothing is stored. */
const LANGUAGE_KEY = "xhs-ugc-ui-language";
const NO_LINES: string[] = [];

const noopSubscribe = () => () => {};
const newRound = (): Round => ({ reviewId: createId(), submissionId: createId(), savedRating: null });
const toPhoto = (file: File): Photo => ({ id: createId(), file, previewUrl: URL.createObjectURL(file) });

function startInBrandLanguage(language: UiLanguage) {
  if (typeof window === "undefined") return;
  try {
    if (!window.localStorage.getItem(LANGUAGE_KEY)) window.localStorage.setItem(LANGUAGE_KEY, language);
  } catch {
    // Storage blocked: the page starts in English and the guest can switch.
  }
}

export function BrandFlowClient({ brand }: { brand: BrandConfig }) {
  useState(() => startInBrandLanguage(brand.defaultUiLanguage));
  return (
    <LanguageProvider>
      <BrandFlow brand={brand} />
    </LanguageProvider>
  );
}

/** Reports whether MongoDB has the row, like sendFunnelEvent() in lib/analytics/funnel-client.ts. */
async function sendEvent(brandId: string, eventType: AnalyticsEventType, metadata: Record<string, string>) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10_000);
  try {
    const response = await fetch(`/api/b/${brandId}/events`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ eventType, metadata, sessionId: clientAnalyticsSessionId() }),
      keepalive: true,
      signal: controller.signal,
    });
    return response.ok;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

/** The Baan Ying guest flow on one page: rating → form → generating → post → share. */
function BrandFlow({ brand }: { brand: BrandConfig }) {
  const { language: lang, t } = useLanguage();
  const text = brand.ui[lang];
  const keepKey = `b-${brand.id}`;
  /** The server renders English; stay hidden until the stored language is known. */
  const ready = useSyncExternalStore(noopSubscribe, () => true, () => false);

  const [view, setView] = useState<View>("rating");
  const [rating, setRating] = useState<number | null>(null);
  /** 3–5 stars given. Like the Baan Ying pages, a refresh starts again at the stars. */
  const [passed, setPassed] = useState(false);
  const [form, setForm] = useState<ReviewFormState>(() => emptyForm());
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [touched, setTouched] = useState(false);
  const [micRestored, setMicRestored] = useState(false);

  const [post, setPost] = useState<Post | null>(null);
  const [cover, setCover] = useState<CoverState | null>(null);
  const [composing, setComposing] = useState(false);
  const [saved, setSaved] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [generationId, setGenerationId] = useState("");

  const round = useRef<Round | null>(null);
  /** Only the reply to the latest tap is shown. */
  const latestRequest = useRef(0);
  const latestCover = useRef(0);
  const formRef = useRef<HTMLDivElement>(null);

  // The phone's back button moves between the steps, as it does between the Baan Ying pages.
  useEffect(() => {
    const onPopState = (event: PopStateEvent) => {
      latestRequest.current += 1;
      const step = (event.state as { brandStep?: View } | null)?.brandStep ?? "rating";
      setFailure(null);
      setView(step === "generating" || !VIEWS.includes(step) ? "review" : step);
      window.scrollTo({ top: 0 });
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  // The page reloaded itself to restart the microphone: same visit, answers put back.
  useEffect(() => {
    if (!hasKeptAnswers(keepKey)) return;
    void takeKeptAnswers<Kept>(keepKey)
      .then((kept) => {
        if (!kept) return;
        round.current = kept.round;
        setForm(kept.form);
        setPhotos(kept.files.map(toPhoto));
        setRating(kept.round.savedRating);
        setPassed(true);
        setMicRestored(true);
        setView("review");
      })
      .catch((error) => console.error("[voice] answers not restored after reload", error));
  }, [keepKey]);

  /** Steps whose data is gone after a refresh fall back to the stars. */
  const shown: View =
    ((view === "post" || view === "share") && !post) || (view === "feedback" && rating == null)
      ? passed ? "review" : "rating"
      : view === "review" && !passed ? "rating" : view;

  function show(next: View, history: "push" | "replace") {
    const state = { ...window.history.state, brandStep: next };
    if (history === "push") window.history.pushState(state, "");
    else window.history.replaceState(state, "");
    setView(next);
    window.scrollTo({ top: 0 });
  }

  /** Saved stars that change afterwards start a new round, otherwise the second rating would count as "already sent". */
  async function saveRating(feedback: string) {
    if (rating == null) return false;
    if (!round.current || (round.current.savedRating != null && round.current.savedRating !== rating)) {
      round.current = newRound();
    }
    const current = round.current;
    if (current.savedRating === rating) return true;
    const ok = await sendEvent(brand.id, "rating_submitted", {
      rating: String(rating),
      reviewId: current.reviewId,
      ...(isLowRating(rating) ? { feedback } : { openForm: "1" }),
    });
    if (ok) current.savedRating = rating;
    return ok;
  }

  function rateAgain() {
    round.current = null;
    setRating(null);
    setPassed(false);
    show("rating", "replace");
  }

  function addPhotos(files: File[]) {
    const accepted = files.filter((file) => PHOTO_TYPES.test(file.type)).slice(0, MAX_PHOTOS - photos.length);
    for (const file of accepted) preloadCoverFile(file, "cover.jpg");
    setPhotos([...photos, ...accepted.map(toPhoto)]);
    return { added: accepted.length, rejected: files.length - accepted.length };
  }

  function removePhoto(id: string) {
    const removed = photos.find((photo) => photo.id === id);
    if (removed) URL.revokeObjectURL(removed.previewUrl);
    setPhotos(photos.filter((photo) => photo.id !== id));
  }

  async function restoreMic() {
    round.current ??= newRound();
    await keepForReload(keepKey, { form, files: photos.map((photo) => photo.file), round: round.current } satisfies Kept);
    window.location.reload();
  }

  function submitForm() {
    setTouched(true);
    const missing = unanswered(brand, form, photos.length, lang);
    if (missing.length) {
      formRef.current
        ?.querySelector(`[data-question="${missing[0]}"]`)
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    void generate("initial");
  }

  async function makeCover(next: CoverState) {
    const ticket = ++latestCover.current;
    setCover({ ...next, error: null });
    setComposing(true);
    try {
      const slots = coverPhotoSlots(next.selectedCoverTemplateId);
      const [image, ...images] = next.selectedPhotoIndexes
        .flatMap((index) => photos[index]?.file ?? [])
        .slice(0, Math.max(1, slots));
      const url = await composeCoverImage({
        image,
        images,
        title: next.coverTitle,
        subtitle: next.coverSubtitle,
        points: next.coverPoints,
        templateId: next.selectedCoverTemplateId,
      });
      if (ticket === latestCover.current) setCover({ ...next, generatedCoverImageUrl: url, error: null });
      else URL.revokeObjectURL(url);
    } catch (error) {
      if (ticket !== latestCover.current) return;
      const message = error instanceof Error ? error.message : "Cover generation failed";
      setCover({ ...next, generatedCoverImageUrl: null, error: message });
    } finally {
      if (ticket === latestCover.current) setComposing(false);
    }
  }

  /** The model picked the cover photo. The other photos follow in the order they were added. */
  function coverWithTemplate(base: CoverState, templateId: string): CoverState {
    return {
      ...base,
      selectedCoverTemplateId: templateId,
      remainingPhotoIds: parseRemainingPhotoIndexes([], base.selectedPhotoIndex, photos.length, templateId).map(
        (index) => photos[index].id,
      ),
    };
  }

  async function generate(actionType: GenerateActionType) {
    const ticket = ++latestRequest.current;
    const current = () => ticket === latestRequest.current;
    round.current ??= newRound();
    const { reviewId, submissionId } = round.current;
    const actionId = createId();
    setFailure(null);
    setAttempt((value) => value + 1);
    show("generating", actionType === "retry" ? "replace" : "push");
    void sendEvent(brand.id, "generate", {
      reviewId,
      actionId,
      actionType,
      ...(generationId ? { previousGenerationId: generationId } : {}),
    });
    try {
      const body = new FormData();
      const previous = post
        ? { titles: post.titles, caption: post.caption, cover: `${post.coverTitle} / ${post.coverSubtitle}` }
        : null;
      body.set(
        "payload",
        JSON.stringify({
          answers: { ...form, uiLanguage: lang },
          submissionId,
          actionId,
          actionType,
          reviewId,
          previous,
          analyticsSessionId: clientAnalyticsSessionId(),
        }),
      );
      for (const file of await compressPhotosForGenerate(photos.map((photo) => photo.file))) {
        body.append("photos", file);
      }
      const response = await fetchWithBackup(
        `/api/b/${brand.id}/generate`,
        { method: "POST", body },
        { backupAfterMs: 30_000, giveUpAfterMs: 70_000 },
      );
      const data = (await response.json().catch(() => ({}))) as { post?: Omit<Post, "selected"> };
      if (!current()) return;
      if (!response.ok || !data.post) return setFailure(response.status === 429 ? text.limit : text.fail);
      const next = data.post;
      const dishes = form.q2.map((value) => brand.q2.find((option) => option.en === value)?.promptZh ?? "").filter(Boolean);
      const words = [next.coverTitle, next.coverSubtitle];
      const base: CoverState = {
        coverTitle: next.coverTitle,
        coverSubtitle: next.coverSubtitle,
        coverPoints: memoCoverPoints(next.caption, { dishes, diningNote: form.q3 }, words),
        selectedPhotoIndex: next.coverPhotoIndexes[0],
        selectedPhotoIndexes: next.coverPhotoIndexes,
        generatedCoverImageUrl: null,
        selectedCoverTemplateId: "",
        coverSourcePhotoId: photos[next.coverPhotoIndexes[0]].id,
        remainingPhotoIds: [],
        error: null,
      };
      const templateId = autoMatchTemplate({
        previousTemplateId: cover?.selectedCoverTemplateId,
        photoCount: photos.length,
      });
      setGenerationId(actionId);
      setPost({ ...next, selected: 0 });
      // The text is ready, so the post opens now. The cover finishes there, behind its own loading state.
      void makeCover(coverWithTemplate(base, templateId));
      show("post", "replace");
    } catch {
      if (current()) setFailure(text.fail);
    }
  }

  function patchPost(next: Partial<Post>) {
    setSaved(false);
    if (post) setPost({ ...post, ...next });
  }

  function saveChanges() {
    if (post) setPost({ ...post, caption: stripAllHashtagsFromCaption(post.caption) });
    setSaved(true);
    window.setTimeout(() => setSaved(false), 1600);
  }

  const slides = useMemo(() => buildFinalSlides(photos, cover), [photos, cover]);
  const pkg = usePublishPackage({
    titles: post?.titles ?? NO_LINES,
    title: post?.titles[post.selected] ?? "",
    caption: post?.caption ?? "",
    hashtags: post?.hashtags ?? NO_LINES,
    slides,
  });
  const landing = shown === "rating" || shown === "feedback" || shown === "thanks";

  return (
    <div className={ready ? "flex flex-1 flex-col" : "invisible flex flex-1 flex-col"}>
      <BrandShell
        brand={brand}
        landing={landing}
        aside={<LanguageSwitch />}
        backLabel={t.common.goBack}
        onBack={shown === "post" ? () => show("review", "push") : shown === "share" ? () => show("post", "push") : undefined}
      >
        {!landing && shown !== "generating" ? (
          <StepProgress
            labels={[t.nav.review, t.nav.post, t.nav.share]}
            current={shown === "review" ? 0 : shown === "post" ? 1 : 2}
          />
        ) : null}

        {shown === "rating" ? (
          <RatingStep
            brand={brand}
            rating={rating}
            onRate={setRating}
            onLow={() => show("feedback", "push")}
            onSave={() => saveRating("")}
            onPassed={() => {
              setPassed(true);
              show("review", "push");
            }}
          />
        ) : null}

        {shown === "feedback" && rating != null ? (
          <FeedbackStep
            brand={brand}
            rating={rating}
            onSave={saveRating}
            onSaved={() => show("thanks", "push")}
            onBack={() => window.history.back()}
          />
        ) : null}

        {shown === "thanks" ? <ThanksStep onRateAgain={rateAgain} /> : null}

        {shown === "review" ? (
          <>
            <PageTitle title={withBrandName(t.campaign.title, text.name)} subtitle={t.campaign.subtitle} />
            <ReviewForm
              ref={formRef}
              brand={brand}
              form={form}
              photos={photos}
              touched={touched}
              onChange={(next) => setForm({ ...form, ...next })}
              onAddPhotos={addPhotos}
              onRemovePhoto={removePhoto}
              onRestoreMic={restoreMic}
              micRestored={micRestored}
            />
            <StickyAction onClick={submitForm}>{t.upload.generate}</StickyAction>
          </>
        ) : null}

        {shown === "generating" ? (
          <GeneratingState
            key={attempt}
            error={failure != null}
            errorMessage={failure ?? undefined}
            onRetry={() => void generate("retry")}
          />
        ) : null}

        {shown === "post" && post ? (
          <>
            <PageTitle title={t.result.title} />
            <div className="space-y-7 pb-6">
              {cover ? (
                <>
                  <CoverEditor cover={cover} slides={slides} composing={composing} onRetry={() => void makeCover(cover)} />
                  <TemplatePicker
                    selectedId={cover.selectedCoverTemplateId}
                    photoCount={photos.length}
                    disabled={composing}
                    onSelect={(id) => {
                      if (id !== cover.selectedCoverTemplateId) void makeCover(coverWithTemplate(cover, id));
                    }}
                  />
                </>
              ) : null}
              <TitleSelector
                titles={post.titles}
                selectedIndex={post.selected}
                onSelect={(selected) => patchPost({ selected })}
                onChangeTitle={(index, value) => {
                  const titles: Post["titles"] = [...post.titles];
                  titles[index] = value;
                  patchPost({ titles, selected: index });
                }}
              />
              <CaptionEditor value={post.caption} onChange={(caption) => patchPost({ caption })} />
              <HashtagField brand={brand} value={post.hashtags} onChange={(hashtags) => patchPost({ hashtags })} />
            </div>
            <div className="sticky bottom-0 -mx-5 space-y-2 bg-gradient-to-t from-background via-background/95 to-transparent px-5 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
              <div className="grid grid-cols-2 gap-2">
                <Button variant="outline" onClick={() => void generate("regenerate")}>
                  {t.result.regenerate}
                </Button>
                <Button variant="secondary" onClick={saveChanges}>
                  {saved ? t.result.saved : t.result.saveChanges}
                </Button>
              </div>
              <Button
                className="w-full"
                disabled={composing}
                onClick={() => {
                  saveChanges();
                  show("share", "push");
                }}
              >
                {t.result.goToXiaohongshu}
              </Button>
            </div>
          </>
        ) : null}

        {shown === "share" && post ? (
          <ShareStep
            brand={brand}
            text={text}
            pkg={pkg}
            slides={slides}
            track={(eventType, metadata) => sendEvent(brand.id, eventType, { ...metadata, generationId })}
          />
        ) : null}
      </BrandShell>
    </div>
  );
}
