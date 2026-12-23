"use client";

import { useState, startTransition } from "react";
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
import { isKnownOriginCity } from "@/lib/world-cities";
import { midpointForMealExpenseRange, pickRecommendationReasons } from "@/lib/recommendation-reasons";
import {
  amountFromCents,
  centsFromCurrencyInput,
  formatMealExpense,
  isMealExpenseRangeComplete,
} from "@/lib/meal-expense";
import {
  DISCOVERY_SOURCES,
  ENJOY_MOST,
  ENJOY_MOST_OTHER,
  MEAL_EXPENSE_RANGES,
  RECOMMENDED_DISHES,
  emptyProductFeedback,
  isDiningExperienceNoteComplete,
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
  const originReady = isKnownOriginCity(customer.location);
  const expenseReady = isMealExpenseRangeComplete(feedback.mealExpenseRange, feedback.totalMealExpense);
  const noteReady = isDiningExperienceNoteComplete(feedback.diningExperienceNote);
  const photosReady = photos.length > 0;
  const ready = originReady && expenseReady && noteReady && photosReady;
  const noteCount = countDiningExperienceUnits(feedback.diningExperienceNote);
  const hasOthersDish = feedback.recommendedDishes.includes("Others");

  function continueNext() {
    setTouched(true);
    if (!ready || leaving) return;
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
      <div className="space-y-7 pb-28">
        <section className="space-y-3">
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
              onChange={(event) => setEnjoyMostOther(event.target.value)}
            />
          ) : null}
        </section>

        <section className="space-y-3">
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
              onChange={(event) => setRecommendedDishOther(event.target.value)}
            />
          ) : null}
        </section>

        <section className="space-y-3">
          <h2 className="text-base font-semibold">{t.experience.q7Title}</h2>
          <ExperienceNoteField
            value={feedback.diningExperienceNote}
            placeholder={t.experience.q7Placeholder}
            invalid={touched && !noteReady}
            onChange={(diningExperienceNote) => patchFeedback({ diningExperienceNote })}
            onRestoreMic={reloadKeepingAnswers}
            micRestored={answersRestored}
          />
          <p className="text-sm text-muted-foreground">
            {interpolate(t.experience.q7Hint, { count: noteCount })}
          </p>
          {touched && !noteReady ? (
            <p className="text-sm text-destructive">{t.experience.q7Error}</p>
          ) : null}
        </section>

        <section className="space-y-3">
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
              onChange={(event) => patchFeedback({ discoverySourceOther: event.target.value })}
            />
          ) : null}
        </section>

        <section className="space-y-3">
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
          {touched && !expenseReady ? (
            <p className="text-xs text-destructive">
              {feedback.mealExpenseRange === "฿2,000+"
                ? t.experience.qExpenseOverPlaceholder
                : t.experience.qExpenseError}
            </p>
          ) : null}
        </section>

        <section className="space-y-3">
          <h2 className="text-base font-semibold">{t.experience.qOriginTitle}</h2>
          <OriginCityField
            value={customer.location}
            invalid={touched && !originReady}
            placeholder={t.customer.locationPlaceholder}
            searchPlaceholder={t.customer.locationSearchPlaceholder}
            noMatches={t.customer.locationNoMatches}
            onChange={(location) => setCustomer({ ...customer, location })}
          />
          {touched && !originReady ? (
            <p className="text-sm text-destructive">{t.customer.errors.location}</p>
          ) : null}
        </section>

        <section className="space-y-3">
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
