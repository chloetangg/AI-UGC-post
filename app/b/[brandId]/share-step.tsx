"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import { Check, X } from "lucide-react";
import { useT } from "@/components/providers/language-provider";
import { PostSlideshow } from "@/components/result/PostSlideshow";
import { Button } from "@/components/ui/button";
import { currentDeviceType } from "@/lib/analytics/device";
import type { AnalyticsEventType } from "@/lib/analytics/types";
import { dianpingShopUrl, openDianpingApp } from "@/lib/brands/dianping";
import type { BrandConfig, BrandUiText } from "@/lib/brands/types";
import { interpolate } from "@/lib/i18n";
import type { FinalSlide } from "@/lib/cover/post-layout";
import { sharePost } from "@/lib/publish/share";
import type { PublishPlatform } from "@/lib/publish/types";
import {
  collectRednoteDownloads,
  copyPublishText,
  formatDianpingPasteText,
  formatXiaohongshuPasteText,
  isMobileDevice,
  openRednotePublish,
  saveRednoteImages,
  type RednotePublishPackage,
} from "@/lib/rednote-publish";
import { cn } from "@/lib/utils";

const noopSubscribe = () => () => undefined;

/** Same page as components/publish/PublishAssistant.tsx, plus the steps to get the reward. */
export function ShareStep({
  brand,
  text,
  pkg,
  slides,
  track,
}: {
  brand: BrandConfig;
  text: BrandUiText;
  pkg: RednotePublishPackage;
  slides: FinalSlide[];
  track: (eventType: AnalyticsEventType, metadata: Record<string, string>) => Promise<unknown>;
}) {
  const t = useT();
  const mobile = useSyncExternalStore(noopSubscribe, isMobileDevice, () => false);
  const [platform, setPlatform] = useState<PublishPlatform | null>(null);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [showShopLink, setShowShopLink] = useState(false);
  const [message, setMessage] = useState("");
  const downloads = useMemo(() => collectRednoteDownloads(pkg), [pkg]);

  const trackShare = (eventType: AnalyticsEventType, metadata: Record<string, string>) =>
    void track(eventType, { ...metadata, source: "share_page" });

  function choose(next: PublishPlatform) {
    setPlatform(next);
    trackShare("publish_platform_selected", { platform: next });
    setMessage("");
    setOpen(true);
  }

  async function publishRednote() {
    trackShare("xhs_publish_click", { platform: "xiaohongshu" });
    setBusy(true);
    setOpen(false);
    const result = await sharePost(pkg);
    if (result.outcome === "shared") {
      trackShare("publish_click", { platform: "unknown", method: "web_share" });
      setMessage(t.publish.statusShared);
    }
    else if (result.outcome === "cancelled") setMessage(t.publish.statusCancelled);
    else if (result.outcome === "fallback") {
      const opened = await openRednotePublish();
      if (opened === "opened") trackShare("publish_click", { platform: "xiaohongshu", method: "deep_link" });
      setMessage(opened === "opened" ? t.publish.statusOpened : t.publish.fallbackReady);
    }
    setBusy(false);
  }

  function publishDianping() {
    setShowShopLink(true);
    const metadata = { platform: "dianping", deviceType: currentDeviceType(), shopId: brand.dianpingShopId };
    void track("publish_dianping_click", metadata);
    void track("dianping_open_attempt", metadata);
    if (mobile) openDianpingApp(brand.dianpingShopId);
    else window.open(dianpingShopUrl(brand.dianpingShopId), "_blank", "noopener,noreferrer");
  }

  async function saveImages() {
    setBusy(true);
    const result = await saveRednoteImages(pkg);
    setMessage(result === "long-press" || result === "failed" ? t.publish.longPressHint : "");
    setBusy(false);
  }

  return (
    <div className="flex flex-1 flex-col">
      <div className="flex-1 space-y-4 pb-4">
        <div className="space-y-2">
          <h1 className="font-display text-[1.85rem] leading-tight tracking-tight text-foreground">
            {t.publish.choosePlatform}
          </h1>
          <p role="status" className="whitespace-pre-wrap text-[15px] leading-relaxed text-muted-foreground">
            {message || t.publish.subtitle}
          </p>
        </div>

        <section className="grid grid-cols-2 gap-3">
          <PlatformCard
            name="小红书"
            englishName="Rednote"
            logoSrc="/publish/xiaohongshu.png"
            selected={platform === "xiaohongshu"}
            disabled={busy}
            onClick={() => choose("xiaohongshu")}
          />
          <PlatformCard
            name="大众点评"
            englishName="Dianping"
            logoSrc="/publish/dianping.png"
            selected={platform === "dianping"}
            disabled={busy}
            onClick={() => choose("dianping")}
          />
        </section>

        <section className="rounded-3xl border border-border bg-card p-4 shadow-sm">
          <h2 className="mb-3 text-base font-semibold">{text.howTitle}</h2>
          <ol className="list-decimal space-y-1 pl-5 text-sm leading-relaxed text-foreground">
            <li>{text.redeem1}</li>
            <li>{text.redeem2}</li>
            <li>{text.redeem3}</li>
          </ol>
        </section>

        {!mobile ? (
          <div className="whitespace-pre-wrap rounded-3xl bg-accent/70 p-4 text-sm leading-relaxed text-accent-foreground">
            {t.publish.desktopHint}
          </div>
        ) : null}

        <section className="rounded-3xl border border-border bg-card p-4 shadow-sm">
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-[0.16em] text-muted-foreground">
            {t.publish.coverLabel}
          </h2>
          <PostSlideshow slides={slides} resetKey={slides.map((slide) => slide.src).join("|")} />
          <Button className="mt-4 w-full" variant="outline" disabled={busy} onClick={() => void saveImages()}>
            {t.publish.dianpingGuide.saveAll}
          </Button>
        </section>

        <section className="rounded-3xl border border-border bg-card p-4 shadow-sm">
          <ul className="space-y-2.5">
            <CheckRow done={Boolean(pkg.coverImageUrl)} label={t.publish.checkCover} />
            <CheckRow
              done={downloads.length > 0}
              label={interpolate(t.publish.checkImageCount, { count: downloads.length })}
            />
          </ul>
        </section>
      </div>

      {open && platform === "xiaohongshu" ? (
        <CopyModal
          title={t.publish.xhsGuide.title}
          description={t.publish.xhsGuide.copyFirst}
          pasteText={formatXiaohongshuPasteText(pkg)}
          onCopied={() => trackShare("xhs_copy_content", { platform: "xiaohongshu" })}
          copyLabel={t.publish.xhsGuide.copyAll}
          copiedLabel={t.publish.xhsGuide.copied}
          publishLabel={t.publish.publishAction.xiaohongshu}
          pendingLabel={t.publish.xhsGuide.copyNeedFirst}
          busy={busy}
          onClose={() => setOpen(false)}
          onPublish={() => void publishRednote()}
        />
      ) : null}
      {open && platform === "dianping" ? (
        <CopyModal
          title={t.publish.dianpingGuide.title}
          description={t.publish.dianpingGuide.copyFirst}
          pasteText={formatDianpingPasteText(pkg)}
          onCopied={() => trackShare("dianping_copy_content", { platform: "dianping" })}
          copyLabel={t.publish.dianpingGuide.copyAll}
          copiedLabel={t.publish.dianpingGuide.copied}
          publishLabel={t.publish.publishAction.dianping}
          pendingLabel={t.publish.dianpingGuide.copyNeedFirst}
          onClose={() => setOpen(false)}
          onPublish={publishDianping}
        >
          {showShopLink ? (
            <a
              href={dianpingShopUrl(brand.dianpingShopId)}
              target="_blank"
              rel="noreferrer"
              className="mt-3 block text-center text-sm font-semibold text-primary underline-offset-2 hover:underline"
            >
              {text.dianpingFallback}
            </a>
          ) : null}
        </CopyModal>
      ) : null}
    </div>
  );
}

function CheckRow({ done, label }: { done: boolean; label: string }) {
  return (
    <li className="flex items-center gap-2.5 text-sm">
      <span
        className={cn(
          "flex size-5 shrink-0 items-center justify-center rounded-full",
          done ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground",
        )}
      >
        <Check className="size-3" strokeWidth={3} />
      </span>
      <span className={done ? "text-foreground" : "text-muted-foreground"}>{label}</span>
    </li>
  );
}

function PlatformCard({
  name,
  englishName,
  logoSrc,
  selected,
  disabled,
  onClick,
}: {
  name: string;
  englishName: string;
  logoSrc: string;
  selected: boolean;
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "flex h-full min-h-[9.5rem] w-full flex-col items-center justify-center gap-2 rounded-3xl border bg-card px-3 py-5 text-center shadow-sm transition-all duration-200 disabled:opacity-40 active:scale-[0.98]",
        selected ? "border-primary bg-accent ring-2 ring-primary/20" : "border-border hover:border-primary/30",
      )}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={logoSrc} alt="" className="size-14 shrink-0 rounded-[14px]" />
      <span className="min-w-0">
        <span className="block text-base font-semibold text-foreground">{name}</span>
        <span className="mt-0.5 block text-sm text-muted-foreground">{englishName}</span>
      </span>
    </button>
  );
}

/** Same dialog as PublishCopyModal in components/publish/DianpingManualPublish.tsx: copy first, then publish. */
function CopyModal({
  title,
  description,
  pasteText,
  copyLabel,
  copiedLabel,
  publishLabel,
  pendingLabel,
  busy = false,
  onClose,
  onCopied,
  onPublish,
  children,
}: {
  title: string;
  description: string;
  pasteText: string;
  copyLabel: string;
  copiedLabel: string;
  publishLabel: string;
  pendingLabel: string;
  busy?: boolean;
  onClose: () => void;
  onCopied: () => void;
  onPublish: () => void;
  children?: React.ReactNode;
}) {
  const t = useT();
  const [copied, setCopied] = useState(false);
  const [failed, setFailed] = useState(false);

  async function copy() {
    const ok = await copyPublishText(pasteText);
    setFailed(!ok);
    if (!ok) return;
    setCopied(true);
    onCopied();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 sm:items-center">
      <button type="button" className="absolute inset-0" aria-label={t.publish.dianpingGuide.back} onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="brand-copy-title"
        className="relative z-10 w-full max-w-[400px] rounded-3xl border border-border bg-card p-5 shadow-lg"
      >
        <div className="mb-4 flex items-start justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <h2 id="brand-copy-title" className="text-lg font-semibold text-foreground">
              {title}
            </h2>
            <p className="text-sm leading-relaxed text-muted-foreground">{description}</p>
          </div>
          <button
            type="button"
            className="flex size-9 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-muted"
            aria-label={t.publish.closeSelector}
            onClick={onClose}
          >
            <X className="size-4" />
          </button>
        </div>
        <p className="mb-4 max-h-48 select-text overflow-y-auto whitespace-pre-wrap rounded-2xl bg-muted/60 p-3 text-[15px] leading-relaxed text-foreground">
          {pasteText}
        </p>
        {failed ? <p className="mb-3 text-sm text-destructive">{t.publish.statusCopyFailed}</p> : null}
        <div className="space-y-2.5">
          <Button className="w-full" size="lg" variant={copied ? "outline" : "default"} onClick={() => void copy()}>
            {copied ? copiedLabel : copyLabel}
          </Button>
          <Button className="w-full" size="lg" disabled={!copied || busy} onClick={onPublish}>
            {copied ? publishLabel : pendingLabel}
          </Button>
        </div>
        {children}
      </div>
    </div>
  );
}

/** The post as the guest left it. Built here because lib/rednote-publish.ts adds Baan Ying hashtags. */
export function usePublishPackage(input: {
  titles: string[];
  title: string;
  caption: string;
  hashtags: string[];
  slides: FinalSlide[];
}) {
  const { titles, title, caption, hashtags, slides } = input;
  return useMemo<RednotePublishPackage>(
    () => ({
      titles,
      title,
      caption,
      hashtags,
      fullText: formatXiaohongshuPasteText({ titles, title, caption, hashtags }),
      coverImageUrl: slides.find((slide) => slide.kind === "cover")?.src ?? "",
      selectedPhotoIndex: 0,
      photos: slides
        .filter((slide) => slide.kind === "photo")
        .map((slide, index) => ({ index, url: slide.src, fileName: `photo-${index + 1}.jpg`, isCover: false })),
    }),
    [titles, title, caption, hashtags, slides],
  );
}
