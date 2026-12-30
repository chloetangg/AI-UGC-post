"use client";

import { useRef, useState, type ReactNode } from "react";
import { Star } from "lucide-react";
import { PageTitle } from "@/components/campaign/PageTitle";
import { useLanguage } from "@/components/providers/language-provider";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { RATING_FEEDBACK_MAX_LENGTH } from "@/lib/analytics/types";
import type { BrandConfig } from "@/lib/brands/types";
import { interpolate } from "@/lib/i18n";
import { cn } from "@/lib/utils";

/**
 * The rating pages of app/c/[campaignId]/rating/rating-page-client.tsx, with the same classes and texts. That file
 * saves to the Baan Ying deployment and moves between its routes, so it cannot be used here.
 */
const STARS = [1, 2, 3, 4, 5] as const;
const HEADING_SIZE_CLASS = {
  en: "text-[clamp(2rem,9.2vw,2.375rem)] leading-[1.05]",
  zh: "text-[clamp(1.5625rem,7.4vw,1.875rem)] leading-tight",
  th: "text-[clamp(1.5625rem,7.4vw,1.875rem)] leading-tight",
} as const;

export const isLowRating = (rating: number) => rating <= 2;

/** Saves once per tap. After a second failure in a row the guest goes on without it, as on the Baan Ying pages. */
function useSave(save: () => Promise<boolean>, next: () => void) {
  const [submitting, setSubmitting] = useState(false);
  const [failed, setFailed] = useState(false);
  const inFlight = useRef(false);
  async function run() {
    if (inFlight.current) return;
    inFlight.current = true;
    setSubmitting(true);
    const saved = await save();
    inFlight.current = false;
    setSubmitting(false);
    if (!saved && !failed) return setFailed(true);
    if (!saved) console.warn("[rating] save failed twice; continuing without it");
    next();
  }
  return { submitting, failed, setFailed, run };
}

function RatingLayout({ children, footer }: { children: ReactNode; footer: ReactNode }) {
  return (
    <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-6">
      {children}
      <div className="mt-10">{footer}</div>
    </div>
  );
}

function StoreLine({ brand, className = "mt-1.5 text-sm" }: { brand: BrandConfig; className?: string }) {
  const { t } = useLanguage();
  return (
    <p className={cn("text-center text-muted-foreground", className)}>
      {interpolate(t.rating.storeLine, { brand: brand.displayName, store: brand.storeName })}
    </p>
  );
}

export function RatingStep({
  brand,
  rating,
  onRate,
  onLow,
  onSave,
  onPassed,
}: {
  brand: BrandConfig;
  rating: number | null;
  onRate: (rating: number) => void;
  /** 1–2 stars: to the feedback page, nothing saved yet. */
  onLow: () => void;
  /** 3–5 stars. */
  onSave: () => Promise<boolean>;
  onPassed: () => void;
}) {
  const { language, t } = useLanguage();
  const { submitting, failed, setFailed, run } = useSave(onSave, onPassed);

  return (
    <RatingLayout
      footer={
        <>
          <Button
            type="button"
            className="mx-auto flex h-11 w-full max-w-[17.5rem]"
            disabled={rating == null || submitting}
            onClick={() => (rating != null && isLowRating(rating) ? onLow() : void run())}
          >
            {t.rating.continueToReview}
          </Button>
          <p
            className={cn("mt-2.5 min-h-4 text-center text-xs", failed ? "text-destructive" : "text-muted-foreground")}
            aria-live="polite"
          >
            {failed ? t.rating.saveFailed : rating == null ? t.rating.selectFirst : null}
          </p>
        </>
      }
    >
      <h1
        className={cn("text-balance text-center font-display tracking-tight text-primary", HEADING_SIZE_CLASS[language])}
      >
        {t.rating.heading}
      </h1>
      <StoreLine brand={brand} className="mt-2.5 text-[clamp(1.0625rem,4.8vw,1.25rem)] leading-snug" />
      <div role="radiogroup" aria-label={t.rating.groupLabel} className="mt-9 flex items-center justify-center gap-2.5">
        {STARS.map((value) => {
          const selected = rating != null && value <= rating;
          return (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={rating === value}
              aria-label={interpolate(t.rating.starLabel, { count: value })}
              onClick={() => {
                setFailed(false);
                onRate(value);
              }}
              className={cn(
                "flex size-11 items-center justify-center rounded-full transition-colors",
                selected ? "bg-primary text-primary-foreground" : "bg-card text-muted-foreground ring-1 ring-border/70",
              )}
            >
              <Star className={cn("size-5", selected && "fill-current")} strokeWidth={1.75} />
            </button>
          );
        })}
      </div>
      <p className="mt-3 h-5 text-center text-sm font-medium text-primary" aria-live="polite">
        {rating != null ? t.rating.levels[rating - 1] : null}
      </p>
      <p className="mt-1 text-center text-[13px] text-muted-foreground">{t.rating.scaleHint}</p>
    </RatingLayout>
  );
}

export function FeedbackStep({
  brand,
  rating,
  onSave,
  onSaved,
  onBack,
}: {
  brand: BrandConfig;
  rating: number;
  onSave: (feedback: string) => Promise<boolean>;
  onSaved: () => void;
  onBack: () => void;
}) {
  const { t } = useLanguage();
  const [feedback, setFeedback] = useState("");
  const { submitting, failed, run } = useSave(() => onSave(feedback.trim()), onSaved);

  return (
    <RatingLayout
      footer={
        <div className="space-y-2">
          <Button type="button" className="w-full" disabled={submitting || !feedback.trim()} onClick={() => void run()}>
            {submitting ? t.rating.submitting : t.rating.submitReview}
          </Button>
          {failed ? (
            <p className="text-center text-xs text-destructive" aria-live="polite">
              {t.rating.saveFailed}
            </p>
          ) : null}
          <Button type="button" variant="ghost" className="w-full" disabled={submitting} onClick={onBack}>
            {t.rating.back}
          </Button>
        </div>
      }
    >
      <div
        className="flex items-center justify-center gap-1.5"
        aria-label={interpolate(t.rating.starLabel, { count: rating })}
      >
        {STARS.map((value) => (
          <Star
            key={value}
            aria-hidden
            className={cn("size-5", value <= rating ? "fill-current text-primary" : "text-muted-foreground/50")}
            strokeWidth={1.75}
          />
        ))}
      </div>
      <p className="mt-2 text-center text-sm font-medium text-primary">{t.rating.levels[rating - 1]}</p>
      <h1 className="mt-6 text-center font-display text-2xl leading-tight tracking-tight text-foreground">
        {t.rating.feedbackLabel}
      </h1>
      <StoreLine brand={brand} />
      <div className="mt-6">
        <Label htmlFor="rating-feedback" className="sr-only">
          {t.rating.feedbackLabel}
        </Label>
        <Textarea
          id="rating-feedback"
          rows={3}
          required
          value={feedback}
          maxLength={RATING_FEEDBACK_MAX_LENGTH}
          placeholder={t.rating.feedbackPlaceholder}
          onChange={(event) => setFeedback(event.target.value)}
          className="min-h-0 resize-none rounded-[10px] px-3 py-2.5 text-sm shadow-none"
        />
      </div>
    </RatingLayout>
  );
}

export function ThanksStep({ onRateAgain }: { onRateAgain: () => void }) {
  const { t } = useLanguage();
  return (
    <div className="flex flex-1 flex-col items-center justify-center text-center">
      <PageTitle title={t.rating.lowThanks} subtitle={t.rating.showToStaff} centered />
      <Button type="button" className="mt-2 w-full max-w-xs" onClick={onRateAgain}>
        {t.rating.rateAgain}
      </Button>
    </div>
  );
}
