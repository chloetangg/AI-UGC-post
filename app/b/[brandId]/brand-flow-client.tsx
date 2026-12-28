"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { LanguageSwitch } from "@/components/campaign/LanguageSwitch";
import { PageTitle } from "@/components/campaign/PageTitle";
import { StickyAction } from "@/components/campaign/StickyAction";
import { ExperienceNoteField } from "@/components/experience/ExperienceNoteField";
import { GeneratingState } from "@/components/generation/GeneratingState";
import { ChoiceChip } from "@/components/preferences/ChoiceChip";
import { LanguageProvider, useLanguage } from "@/components/providers/language-provider";
import { CaptionEditor } from "@/components/result/CaptionEditor";
import { PostSlideshow } from "@/components/result/PostSlideshow";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MenuSelect } from "@/components/ui/menu-select";
import { countWords, Q3_MAX_LENGTH, type BrandAnswers } from "@/lib/brands/answers";
import type { CoverGlyphs } from "@/lib/brands/cover-glyphs";
import { brandPrivacyText } from "@/lib/brands/privacy";
import type { BrandConfig, BrandOption, PostLanguage, UiLanguage } from "@/lib/brands/types";
import { compressPhotosForGenerate } from "@/lib/compress-photo";
import type { FinalSlide } from "@/lib/cover/post-layout";
import { fetchWithBackup } from "@/lib/fetch-with-backup";
import { cn } from "@/lib/utils";
import { BrandShell, StepProgress } from "./brand-shell";
import { CountryField } from "./country-field";
import { COVER_TEMPLATES, drawBrandCover, pickCoverTemplate, type CoverTemplateId } from "./cover";
import { notoSansSc, notoSansThai } from "./fonts";
import { MAX_PHOTOS, PhotoField, type Photo } from "./photo-field";
import { COVER_ASPECT, ShareStep, usePublishPackage } from "./share-step";

type Post = { title: string; body: string; cover: string[]; hashtags: string[] };
type View = "review" | "generating" | "post" | "share";

const PHOTO_TYPES = /^image\/(jpeg|png|webp)$/;
/** Same key as components/providers/language-provider.tsx, which starts in English when nothing is stored. */
const LANGUAGE_KEY = "xhs-ugc-ui-language";
const POST_LANGUAGE_OPTIONS = [
  { value: "zh", label: "中文" },
  { value: "en", label: "English" },
  { value: "th", label: "ไทย" },
];
const EMPTY_TAGS: string[] = [];
const COVER_NEEDS: Record<UiLanguage, string> = {
  zh: "封面 3、4 需要 2 张照片，封面 5、6 需要 4 张。封面 7 只有照片，没有文字。",
  en: "Covers 3 and 4 need 2 photos, covers 5 and 6 need 4. Cover 7 is the photo with no text.",
  th: "ปก 3 และ 4 ต้องใช้ 2 รูป ปก 5 และ 6 ต้องใช้ 4 รูป ปก 7 เป็นรูปอย่างเดียว ไม่มีข้อความ",
};

const noopSubscribe = () => () => {};

/** crypto.randomUUID only exists on https and localhost; a phone testing over the local network has neither. */
function newId() {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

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

function toggle(list: string[], value: string) {
  return list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
}

/** Guest flow in the Baan Ying layout: one form page, then the post, then sharing. */
function BrandFlow({ brand }: { brand: BrandConfig }) {
  const { language: lang, t } = useLanguage();
  const text = brand.ui[lang];
  const privacy = brandPrivacyText(lang, brand.displayName);
  /** The server renders English; stay hidden until the stored language is known. */
  const ready = useSyncExternalStore(noopSubscribe, () => true, () => false);

  const [view, setView] = useState<View>("review");
  const [q1, setQ1] = useState<string[]>([]);
  const [q2, setQ2] = useState<string[]>([]);
  const [q3, setQ3] = useState("");
  const [q4, setQ4] = useState<string | null>(null);
  const [q5, setQ5] = useState<string | null>(null);
  const [q6, setQ6] = useState<string | null>(null);
  const [q8, setQ8] = useState("");
  const [postLanguage, setPostLanguage] = useState<PostLanguage>(brand.defaultPostLanguage);
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [photoError, setPhotoError] = useState("");
  const [touched, setTouched] = useState(false);

  const [post, setPost] = useState<Post | null>(null);
  const [coverUrl, setCoverUrl] = useState<string | null>(null);
  const [coverTemplate, setCoverTemplate] = useState<CoverTemplateId>("stickers");
  /** What the current post's covers are drawn from; kept so another template needs no new request. */
  const coverSource = useRef<{ lines: string[]; language: PostLanguage; font: CoverGlyphs } | null>(null);
  const latestCover = useRef(0);
  const [failure, setFailure] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  /** Where "back" goes when writing fails: a failed rewrite keeps the post the guest already had. */
  const [startedFrom, setStartedFrom] = useState<"review" | "post">("review");
  const [redeemCode, setRedeemCode] = useState<string | null>(null);
  /** One id per guest, kept for every regenerate so the guest keeps one redeem code. */
  const submissionId = useRef<string | null>(null);
  /** Only the reply to the latest tap is shown. */
  const latestRequest = useRef(0);
  const formRef = useRef<HTMLDivElement>(null);

  const words = countWords(q3, lang);
  const q3Ready = words >= brand.q3MinWords;

  // The phone's back button moves between the steps, as it does between the Baan Ying pages.
  useEffect(() => {
    const onPopState = (event: PopStateEvent) => {
      latestRequest.current += 1;
      const step = (event.state as { brandStep?: View } | null)?.brandStep;
      setFailure(null);
      setView(step === "post" || step === "share" ? step : "review");
      window.scrollTo({ top: 0 });
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  function show(next: View, history: "push" | "replace") {
    const state = { ...window.history.state, brandStep: next };
    if (history === "push") window.history.pushState(state, "");
    else window.history.replaceState(state, "");
    setView(next);
    window.scrollTo({ top: 0 });
  }

  function addPhotos(files: File[]) {
    const images = files.filter((file) => PHOTO_TYPES.test(file.type));
    const added = images.slice(0, MAX_PHOTOS - photos.length);
    setPhotoError(images.length > added.length ? text.maxPhotos : "");
    setPhotos([...photos, ...added.map((file) => ({ file, url: URL.createObjectURL(file) }))]);
  }

  function removePhoto(index: number) {
    URL.revokeObjectURL(photos[index].url);
    setPhotoError("");
    setPhotos(photos.filter((_, i) => i !== index));
  }

  function submitForm() {
    setTouched(true);
    if (!q1.length || !q2.length || !q3Ready || !q4 || !q5 || !q6 || !photos.length) {
      window.setTimeout(() => {
        formRef.current?.querySelector("[data-missing]")?.scrollIntoView({ behavior: "smooth", block: "center" });
      }, 0);
      return;
    }
    setStartedFrom("review");
    void generate("push");
  }

  async function makeCover(template: CoverTemplateId) {
    const source = coverSource.current;
    if (!source) return;
    const ticket = ++latestCover.current;
    setCoverTemplate(template);
    const blob = await drawBrandCover({
      template,
      photoUrls: photos.map((photo) => photo.url),
      lines: source.lines,
      place: brand.cover.place[source.language],
      name: brand.cover.name,
      font: source.font,
      fallbackFont: `${notoSansSc.style.fontFamily}, ${notoSansThai.style.fontFamily}, sans-serif`,
    }).catch(() => null);
    if (ticket !== latestCover.current) return;
    if (coverUrl) URL.revokeObjectURL(coverUrl);
    setCoverUrl(blob ? URL.createObjectURL(blob) : null);
  }

  async function generate(history: "push" | "replace") {
    const ticket = ++latestRequest.current;
    const current = () => ticket === latestRequest.current;
    submissionId.current ??= newId();
    setFailure(null);
    setAttempt((value) => value + 1);
    show("generating", history);
    const answers: BrandAnswers = { uiLanguage: lang, postLanguage, q4: q4!, q5: q5!, q6: q6!, q1, q2, q3, q8 };
    try {
      const form = new FormData();
      form.set("payload", JSON.stringify({ answers, submissionId: submissionId.current, requestId: newId() }));
      for (const file of await compressPhotosForGenerate(photos.map((photo) => photo.file))) {
        form.append("photos", file);
      }
      // Same timing as the Baan Ying generate request: a lost reply is sent again after 20 s, and given up after 60 s.
      const response = await fetchWithBackup(
        `/api/b/${brand.id}/generate`,
        { method: "POST", body: form },
        { backupAfterMs: 20_000, giveUpAfterMs: 60_000 },
      );
      const data = (await response.json().catch(() => ({}))) as {
        post?: Post;
        coverFont?: CoverGlyphs;
        redeemCode?: string | null;
      };
      if (!current()) return;
      if (!response.ok || !data.post) return setFailure(response.status === 429 ? text.limit : text.fail);
      coverSource.current = {
        lines: data.post.cover,
        language: postLanguage,
        font: data.coverFont ?? { unitsPerEm: 1000, glyphs: {} },
      };
      await makeCover(pickCoverTemplate(photos.length));
      if (!current()) return;
      setPost(data.post);
      setRedeemCode((code) => data.redeemCode ?? code);
      show("post", "replace");
    } catch {
      if (current()) setFailure(text.fail);
    }
  }

  /** Photos after the cover. As on the Baan Ying pages, a one-photo cover is not followed by the same photo. */
  const photoUrls = useMemo(() => {
    const urls = photos.map((photo) => photo.url);
    const single = COVER_TEMPLATES.find((item) => item.id === coverTemplate)?.photos === 1;
    return coverUrl && single ? urls.slice(1) : urls;
  }, [photos, coverTemplate, coverUrl]);
  const slides = useMemo<FinalSlide[]>(
    () => [
      ...(coverUrl ? [{ id: "cover", src: coverUrl, kind: "cover" as const }] : []),
      ...photoUrls.map((url) => ({ id: url, src: url, kind: "photo" as const })),
    ],
    [coverUrl, photoUrls],
  );
  const pkg = usePublishPackage({
    title: post?.title ?? "",
    body: post?.body ?? "",
    hashtags: post?.hashtags ?? EMPTY_TAGS,
    coverUrl,
    photoUrls,
  });

  const chips = (options: BrandOption[], selected: (value: string) => boolean, pick: (value: string) => void) => (
    <div className="flex flex-wrap gap-2">
      {options.map((option) => (
        <ChoiceChip key={option.en} label={option[lang]} selected={selected(option.en)} onClick={() => pick(option.en)} />
      ))}
    </div>
  );
  const missing = (show: boolean, message = text.needAnswer) =>
    touched && show ? (
      <p data-missing className="text-sm text-destructive" role="alert">
        {message}
      </p>
    ) : null;

  return (
    <div className={ready ? "flex flex-1 flex-col" : "invisible flex flex-1 flex-col"}>
      <BrandShell
        brand={brand}
        aside={<LanguageSwitch />}
        backLabel={t.common.goBack}
        onBack={view === "post" || view === "share" ? () => window.history.back() : undefined}
      >
        {view !== "generating" ? (
          <StepProgress
            labels={[t.nav.review, t.nav.post, t.nav.share]}
            current={view === "review" ? 0 : view === "post" ? 1 : 2}
          />
        ) : null}

        {view === "review" ? (
          <>
            <PageTitle title={text.h1} subtitle={text.sub} />
            <div ref={formRef} className="space-y-7 pb-28">
              <div className="flex items-center gap-4 rounded-3xl bg-accent/70 p-4 text-accent-foreground">
                <strong className="shrink-0 font-display text-[2rem] font-normal leading-none">{brand.rewardBadge}</strong>
                <span className="text-sm leading-relaxed">{text.rewardLine}</span>
              </div>

              <section className="space-y-3">
                <Question title={text.q1} hint={text.many} />
                {chips(brand.q1, (value) => q1.includes(value), (value) => setQ1(toggle(q1, value)))}
                {missing(!q1.length)}
              </section>

              <section className="space-y-3">
                <Question title={text.q2} hint={text.many} />
                {chips(brand.q2, (value) => q2.includes(value), (value) => setQ2(toggle(q2, value)))}
                {missing(!q2.length)}
              </section>

              <section className="space-y-3">
                <Question title={text.q3} hint={text.q3Hint} />
                <ExperienceNoteField
                  value={q3}
                  placeholder={text.q3Placeholder}
                  invalid={touched && !q3Ready}
                  onChange={(value) => setQ3(value.slice(0, Q3_MAX_LENGTH))}
                />
                <p className="text-sm text-muted-foreground">
                  {words} / {brand.q3MinWords} {text.words}
                </p>
                {missing(!q3Ready)}
              </section>

              <section className="space-y-3">
                <Question title={text.q4} />
                {chips(brand.q4, (value) => q4 === value, setQ4)}
                {missing(!q4)}
              </section>

              <section className="space-y-3">
                <Question title={text.q6} />
                <div className="flex flex-wrap items-start gap-2">
                  {brand.q6.map((range) => (
                    <ChoiceChip key={range} label={range} selected={q6 === range} onClick={() => setQ6(range)} />
                  ))}
                </div>
                {missing(!q6)}
              </section>

              <section className="space-y-3">
                <Question title={text.q5} />
                <CountryField
                  brand={brand}
                  lang={lang}
                  value={q5}
                  invalid={touched && !q5}
                  label={text.q5}
                  noMatches={t.customer.locationNoMatches}
                  onChange={setQ5}
                />
                {missing(!q5)}
              </section>

              <section className="space-y-3">
                <Question title={text.q7} hint={text.q7Hint} />
                <PhotoField photos={photos} text={text} onAdd={addPhotos} onRemove={removePhoto} />
                {photoError ? <p className="text-sm text-destructive">{photoError}</p> : null}
                {missing(!photos.length, text.needPhoto)}
              </section>

              <section className="space-y-3">
                <Question title={text.q8} hint={text.q8Hint} />
                <Input
                  value={q8}
                  aria-label={text.q8}
                  placeholder={text.q8Placeholder}
                  maxLength={brand.q8MaxLength}
                  onChange={(event) => setQ8(event.target.value)}
                />
              </section>

              <section className="space-y-3">
                <Question title={text.postLanguage} />
                <MenuSelect
                  value={postLanguage}
                  placeholder={text.postLanguage}
                  aria-label={text.postLanguage}
                  options={POST_LANGUAGE_OPTIONS}
                  onChange={(value) => setPostLanguage(value as PostLanguage)}
                />
              </section>

              <p className="text-sm leading-relaxed text-muted-foreground">
                {privacy.notice}
                {lang === "zh" ? "" : " "}
                <a
                  href={`/b/${brand.id}/privacy?lang=${lang}`}
                  target="_blank"
                  rel="noopener"
                  className="font-medium text-primary underline underline-offset-2"
                >
                  {privacy.noticeLink}
                </a>
                {privacy.noticeEnd}
              </p>
            </div>
            <StickyAction onClick={submitForm}>{text.generate}</StickyAction>
          </>
        ) : null}

        {view === "generating" ? (
          <>
            <GeneratingState
              key={attempt}
              error={failure != null}
              errorMessage={failure ?? undefined}
              onRetry={() => void generate("replace")}
            />
            {failure != null ? (
              <Button
                variant="ghost"
                className="mx-auto mb-6"
                onClick={() => (startedFrom === "post" ? show("post", "replace") : window.history.back())}
              >
                {t.common.goBack}
              </Button>
            ) : null}
          </>
        ) : null}

        {view === "post" && post ? (
          <>
            <PageTitle title={t.result.title} />
            <div className="space-y-7 pb-6">
              <section className="space-y-4">
                <h2 className="text-base font-semibold">{t.result.coverLabel}</h2>
                <div className={COVER_ASPECT}>
                  <PostSlideshow slides={slides} resetKey={coverUrl ?? ""} />
                </div>
              </section>
              <section className="space-y-3">
                <h2 className="text-base font-semibold">{t.result.templateLabel}</h2>
                <div className="flex flex-wrap gap-2">
                  {COVER_TEMPLATES.map((template, index) => (
                    <button
                      key={template.id}
                      type="button"
                      aria-pressed={template.id === coverTemplate}
                      disabled={template.photos > photos.length}
                      onClick={() => void makeCover(template.id)}
                      className={cn(
                        "shrink-0 rounded-full border px-3.5 py-2 text-sm font-medium transition-all disabled:opacity-40",
                        template.id === coverTemplate
                          ? "border-primary bg-accent text-foreground shadow-sm ring-2 ring-primary/20"
                          : "border-border bg-card text-muted-foreground hover:border-primary/30",
                      )}
                    >
                      {t.result.templateLabel} {index + 1}
                    </button>
                  ))}
                </div>
                <p className="text-sm text-muted-foreground">{COVER_NEEDS[lang]}</p>
              </section>
              <section className="space-y-3">
                <div className="flex items-end justify-between">
                  <h2 className="text-base font-semibold">{t.result.titleLabel}</h2>
                  <span className="text-xs text-muted-foreground">
                    {t.result.characters.replace("{count}", String(post.title.length))}
                  </span>
                </div>
                <Input
                  value={post.title}
                  aria-label={t.result.titleLabel}
                  className="text-[15px]"
                  onChange={(event) => setPost({ ...post, title: event.target.value })}
                />
              </section>
              <CaptionEditor value={post.body} onChange={(body) => setPost({ ...post, body })} />
              <section className="space-y-3">
                <h2 className="text-base font-semibold">{t.result.hashtags}</h2>
                <div className="flex flex-wrap gap-2">
                  {post.hashtags.map((tag) => (
                    <span
                      key={tag}
                      className="inline-flex items-center rounded-full bg-accent px-3 py-1.5 text-sm font-medium text-accent-foreground"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </section>
            </div>
            <div className="sticky bottom-0 z-10 -mx-5 space-y-2 bg-gradient-to-t from-background via-background/95 to-transparent px-5 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
              <Button
                variant="outline"
                className="w-full"
                onClick={() => {
                  setStartedFrom("post");
                  void generate("replace");
                }}
              >
                {t.result.regenerate}
              </Button>
              <Button className="w-full" onClick={() => show("share", "push")}>
                {t.result.goToXiaohongshu}
              </Button>
            </div>
          </>
        ) : null}

        {view === "share" && post ? (
          <ShareStep brand={brand} text={text} pkg={pkg} slides={slides} redeemCode={redeemCode} />
        ) : null}
      </BrandShell>
    </div>
  );
}

function Question({ title, hint }: { title: string; hint?: string }) {
  return (
    <div>
      <h2 className="text-base font-semibold">{title}</h2>
      {hint ? <p className="text-sm text-muted-foreground">{hint}</p> : null}
    </div>
  );
}
