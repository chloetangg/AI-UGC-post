"use client";

import { useRef, useState, startTransition } from "react";
import { useParams, useRouter } from "next/navigation";
import { PageTitle } from "@/components/campaign/PageTitle";
import { StickyAction } from "@/components/campaign/StickyAction";
import { FlowGuard } from "@/components/flow/FlowGuard";
import { ChoiceChip } from "@/components/preferences/ChoiceChip";
import { OriginCityField } from "@/components/customer/OriginCityField";
import { useCampaignFlow } from "@/components/providers/campaign-flow-provider";
import { Input } from "@/components/ui/input";
import { ExperienceNoteField } from "@/components/experience/ExperienceNoteField";
import { PhotoUploader } from "@/components/upload/PhotoUploader";
import { campaignPath } from "@/lib/flow";
import { interpolate } from "@/lib/i18n";
import { useT } from "@/components/providers/language-provider";
import { unansweredQuestions, type ReviewQuestion } from "@/lib/review-form";
import { midpointForMealExpenseRange, pickRecommendationReasons } from "@/lib/recommendation-reasons";
import {
  amountFromCents,
  centsFromCurrencyInput,
  formatMealExpense,
} from "@/lib/meal-expense";
import {
  DISCOVERY_SOURCES,
  ENJOY_MOST,
  ENJOY_MOST_OTHER,
  MEAL_EXPENSE_RANGES,
  RECOMMENDED_DISHES,
  SERVED_BY_MAX_LENGTH,
  emptyProductFeedback,
  countDiningExperienceUnits,
  withDefaultBranch,
  type DiscoverySource,
  type EnjoyMost,
  type MealExpenseRange,
  type RecommendedDish,
} from "@/types/content";

export function ExperiencePageClient() {
  const router = useRouter();
  const { campaignId } = useParams<{ campaignId: string }>();
  const {
    customer,
    setCustomer,
    productFeedback,
    setProductFeedback,
    saveFeelExpense,
    photos,
    addPhotos,
    removePhoto,
    startGenerateAction,
    reloadKeepingAnswers,
    answersRestored,
  } = useCampaignFlow();
  const t = useT();
  const [touched, setTouched] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const feedback = withDefaultBranch({ ...emptyProductFeedback, ...productFeedback }, campaignId);
  const formRef = useRef<HTMLDivElement>(null);
  const unanswered = unansweredQuestions(customer, feedback);
  const photosReady = photos.length > 0;
  const ready = unanswered.length === 0 && photosReady;
  const showError = (question: ReviewQuestion) => touched && unanswered.includes(question);
  const noteCount = countDiningExperienceUnits(feedback.diningExperienceNote);
  const hasOthersDish = feedback.recommendedDishes.includes("Others");

  function continueNext() {
    setTouched(true);
    if (leaving) return;
    if (!ready) {
      // The button sits at the bottom, so bring the first question still missing an answer into view.
      formRef.current
        ?.querySelector(`[data-question="${unanswered[0] ?? "photos"}"]`)
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    setLeaving(true);
    // "Why do you recommend it?" is no longer asked: each recommended dish gets one of its reasons at random.
    const recommendTo = pickRecommendationReasons(feedback.recommendedDishes);
    setProductFeedback(withDefaultBranch({ ...feedback, recommendTo, recommendToOther: "" }, campaignId));
    void saveFeelExpense();
    startGenerateAction("initial");
    startTransition(() => {
      router.push(campaignPath(campaignId, "generating"));
    });
  }

  function patchFeedback(next: Partial<typeof feedback>) {
    setProductFeedback({ ...feedback, ...next });
  }

  function toggleEnjoyMost(option: EnjoyMost) {
    if (option === ENJOY_MOST_OTHER) {
      const selecting = !feedback.enjoyMost.includes(ENJOY_MOST_OTHER);
      patchFeedback({
        enjoyMost: selecting
          ? [...feedback.enjoyMost, ENJOY_MOST_OTHER]
          : feedback.enjoyMost.filter((item) => item !== ENJOY_MOST_OTHER),
        enjoyMostOther: selecting ? feedback.enjoyMostOther : "",
      });
      return;
    }
    const selected = feedback.enjoyMost.includes(option)
      ? feedback.enjoyMost.filter((item) => item !== option)
      : [...feedback.enjoyMost, option];
    patchFeedback({ enjoyMost: selected });
  }

  function setEnjoyMostOther(value: string) {
    const hasText = value.trim().length > 0;
    const without = feedback.enjoyMost.filter((item) => item !== ENJOY_MOST_OTHER);
    patchFeedback({
      enjoyMost: hasText ? [...without, ENJOY_MOST_OTHER] : without,
      enjoyMostOther: value,
    });
  }

  function toggleRecommendedDish(option: RecommendedDish) {
    if (option === "Others") {
      const selecting = !feedback.recommendedDishes.includes("Others");
      const recommendedDishes: RecommendedDish[] = selecting
        ? [...feedback.recommendedDishes, "Others"]
        : feedback.recommendedDishes.filter((item) => item !== "Others");
      patchFeedback({
        recommendedDishes,
        recommendedDishOther: selecting ? feedback.recommendedDishOther : "",
      });
      return;
    }
    const recommendedDishes: RecommendedDish[] = feedback.recommendedDishes.includes(option)
      ? feedback.recommendedDishes.filter((item) => item !== option)
      : [...feedback.recommendedDishes, option];
    patchFeedback({ recommendedDishes });
  }

  /** Single choice: tapping the selected chip clears it; leaving Others clears its text. */
  function selectDiscoverySource(option: DiscoverySource) {
    const next = feedback.discoverySource === option ? "" : option;
    patchFeedback({
      discoverySource: next,
      discoverySourceOther: next === "Others" ? feedback.discoverySourceOther : "",
    });
  }

  function setRecommendedDishOther(value: string) {
    const hasText = value.trim().length > 0;
    const withoutOthers = feedback.recommendedDishes.filter((item) => item !== "Others");
    const recommendedDishes: RecommendedDish[] = hasText ? [...withoutOthers, "Others"] : withoutOthers;
    patchFeedback({ recommendedDishes, recommendedDishOther: value });
  }

  function selectExpenseRange(range: MealExpenseRange) {
    if (range === "฿2,000+") {
      patchFeedback({
        mealExpenseRange: range,
        totalMealExpense: feedback.mealExpenseRange === "฿2,000+" ? feedback.totalMealExpense : null,
      });
      return;
    }
    patchFeedback({
      mealExpenseRange: range,
      totalMealExpense: midpointForMealExpenseRange(range),
    });
  }

  function setOver2000Amount(text: string) {
    const cents = centsFromCurrencyInput(text);
    patchFeedback({
      mealExpenseRange: "฿2,000+",
      totalMealExpense: cents == null || cents === 0 ? null : amountFromCents(cents),
    });
  }

  return (
    <>
      <FlowGuard step="experience" />
      <PageTitle
        title={t.campaign.title}
        subtitle={t.campaign.subtitle}
      />
      <div ref={formRef} className="space-y-7 pb-28">
        <section data-question="enjoyMost" className="scroll-mt-4 space-y-3">
          <div>
            <h2 className="text-base font-semibold">{t.experience.q4Title}</h2>
            <p className="text-sm text-muted-foreground">{t.experience.q4Description}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {ENJOY_MOST.map((option) => (
              <ChoiceChip
                key={option}
                label={t.options.enjoyMost[option]}
                selected={feedback.enjoyMost.includes(option)}
                onClick={() => toggleEnjoyMost(option)}
              />
            ))}
          </div>
          {feedback.enjoyMost.includes(ENJOY_MOST_OTHER) || feedback.enjoyMostOther ? (
            <Input
              value={feedback.enjoyMostOther}
              placeholder={t.experience.q4OthersPlaceholder}
              aria-invalid={showError("enjoyMost")}
              onChange={(event) => setEnjoyMostOther(event.target.value)}
            />
          ) : null}
          {showError("enjoyMost") ? (
            <p className="text-sm text-destructive">
              {feedback.enjoyMost.length > 0 ? t.experience.othersError : t.experience.chooseManyError}
            </p>
          ) : null}
        </section>

        <section data-question="dishes" className="scroll-mt-4 space-y-3">
          <div>
            <h2 className="text-base font-semibold">{t.experience.q5Title}</h2>
            <p className="text-sm text-muted-foreground">{t.experience.q5Description}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {RECOMMENDED_DISHES.map((option) => (
              <ChoiceChip
                key={option}
                label={t.options.recommendedDishes[option]}
                selected={feedback.recommendedDishes.includes(option)}
                onClick={() => toggleRecommendedDish(option)}
              />
            ))}
          </div>
          {hasOthersDish || feedback.recommendedDishOther ? (
            <Input
              value={feedback.recommendedDishOther}
              placeholder={t.experience.q5OthersPlaceholder}
              aria-invalid={showError("dishes")}
              onChange={(event) => setRecommendedDishOther(event.target.value)}
            />
          ) : null}
          {showError("dishes") ? (
            <p className="text-sm text-destructive">
              {feedback.recommendedDishes.length > 0 ? t.experience.othersError : t.experience.chooseManyError}
            </p>
          ) : null}
        </section>

        <section data-question="note" className="scroll-mt-4 space-y-3">
          <h2 className="text-base font-semibold">{t.experience.q7Title}</h2>
          <ExperienceNoteField
            value={feedback.diningExperienceNote}
            placeholder={t.experience.q7Placeholder}
            invalid={showError("note")}
            onChange={(diningExperienceNote) => patchFeedback({ diningExperienceNote })}
            onRestoreMic={reloadKeepingAnswers}
            micRestored={answersRestored}
          />
          <p className="text-sm text-muted-foreground">
            {interpolate(t.experience.q7Hint, { count: noteCount })}
          </p>
          {showError("note") ? (
            <p className="text-sm text-destructive">{t.experience.q7Error}</p>
          ) : null}
        </section>

        <section data-question="source" className="scroll-mt-4 space-y-3">
          <h2 className="text-base font-semibold">{t.experience.qSourceTitle}</h2>
          <div className="flex flex-wrap gap-2">
            {DISCOVERY_SOURCES.map((option) => (
              <ChoiceChip
                key={option}
                label={t.options.discoverySources[option]}
                selected={feedback.discoverySource === option}
                onClick={() => selectDiscoverySource(option)}
              />
            ))}
          </div>
          {feedback.discoverySource === "Others" ? (
            <Input
              value={feedback.discoverySourceOther}
              placeholder={t.experience.qSourceOthersPlaceholder}
              aria-invalid={showError("source")}
              onChange={(event) => patchFeedback({ discoverySourceOther: event.target.value })}
            />
          ) : null}
          {showError("source") ? (
            <p className="text-sm text-destructive">
              {feedback.discoverySource ? t.experience.othersError : t.experience.chooseOneError}
            </p>
          ) : null}
        </section>

        <section data-question="expense" className="scroll-mt-4 space-y-3">
          <div>
            <h2 className="text-base font-semibold">{t.experience.qExpenseTitle}</h2>
          </div>
          <div className="flex flex-wrap items-start gap-2">
            {MEAL_EXPENSE_RANGES.map((range) =>
              range === "฿2,000+" ? (
                <div key={range} className="space-y-2">
                  <ChoiceChip
                    label={range}
                    selected={feedback.mealExpenseRange === range}
                    onClick={() => selectExpenseRange(range)}
                  />
                  {feedback.mealExpenseRange === "฿2,000+" ? (
                    <Input
                      className="min-w-[16rem]"
                      inputMode="numeric"
                      autoComplete="off"
                      placeholder={t.experience.qExpenseOverPlaceholder}
                      value={formatMealExpense(feedback.totalMealExpense)}
                      onChange={(event) => setOver2000Amount(event.target.value)}
                      onKeyDown={(event) => {
                        if (
                          event.key === "." ||
                          event.key === "," ||
                          event.key === "e" ||
                          event.key === "E" ||
                          event.key === "+" ||
                          event.key === "-"
                        ) {
                          event.preventDefault();
                        }
                      }}
                    />
                  ) : null}
                </div>
              ) : (
                <ChoiceChip
                  key={range}
                  label={range}
                  selected={feedback.mealExpenseRange === range}
                  onClick={() => selectExpenseRange(range)}
                />
              ),
            )}
          </div>
          {showError("expense") ? (
            <p className="text-sm text-destructive">
              {feedback.mealExpenseRange === "฿2,000+"
                ? t.experience.qExpenseOverPlaceholder
                : t.experience.qExpenseError}
            </p>
          ) : null}
        </section>

        <section data-question="origin" className="scroll-mt-4 space-y-3">
          <h2 className="text-base font-semibold">{t.experience.qOriginTitle}</h2>
          <OriginCityField
            value={customer.location}
            invalid={showError("origin")}
            placeholder={t.customer.locationPlaceholder}
            searchPlaceholder={t.customer.locationSearchPlaceholder}
            noMatches={t.customer.locationNoMatches}
            onChange={(location) => setCustomer({ ...customer, location })}
          />
          {showError("origin") ? (
            <p className="text-sm text-destructive">{t.customer.errors.location}</p>
          ) : null}
        </section>

        <section data-question="staff" className="scroll-mt-4 space-y-3">
          <h2 className="text-base font-semibold">{t.experience.qStaffTitle}</h2>
          <Input
            value={feedback.servedBy}
            aria-label={t.experience.qStaffTitle}
            aria-invalid={showError("staff")}
            autoComplete="off"
            maxLength={SERVED_BY_MAX_LENGTH}
            placeholder={t.experience.qStaffPlaceholder}
            onChange={(event) => patchFeedback({ servedBy: event.target.value })}
          />
          {showError("staff") ? <p className="text-sm text-destructive">{t.experience.qStaffError}</p> : null}
        </section>

        <section data-question="photos" className="scroll-mt-4 space-y-3">
          <div>
            <h2 className="text-base font-semibold">{t.upload.title}</h2>
            <p className="whitespace-pre-wrap text-sm text-muted-foreground">{t.upload.subtitle}</p>
          </div>
          <PhotoUploader photos={photos} onAdd={addPhotos} onRemove={removePhoto} />
          {touched && !photosReady ? (
            <p className="text-sm text-destructive">{t.upload.requiredError}</p>
          ) : null}
        </section>
      </div>
      <StickyAction disabled={leaving} onClick={continueNext}>{t.upload.generate}</StickyAction>
    </>
  );
}
