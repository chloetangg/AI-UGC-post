import { isMealExpenseRangeComplete } from "@/lib/meal-expense";
import { isKnownOriginCity } from "@/lib/world-cities";
import type { CustomerInfo } from "@/types/customer";
import { ENJOY_MOST_OTHER, isDiningExperienceNoteComplete, type ProductFeedback } from "@/types/content";

/** The questions of the experience page, in the order the page shows them. Every one must be answered. */
export const REVIEW_QUESTIONS = ["enjoyMost", "dishes", "note", "source", "expense", "origin", "staff"] as const;
export type ReviewQuestion = (typeof REVIEW_QUESTIONS)[number];

/** At least one choice, and the text box filled in when Others is one of them. */
function isChoiceAnswered(choices: readonly string[], others: string, othersText: string | undefined) {
  return choices.length > 0 && (!choices.includes(others) || Boolean(othersText?.trim()));
}

/** Questions still without a full answer, in page order. */
export function unansweredQuestions(customer: CustomerInfo, feedback: ProductFeedback): ReviewQuestion[] {
  const answered: Record<ReviewQuestion, boolean> = {
    enjoyMost: isChoiceAnswered(feedback.enjoyMost, ENJOY_MOST_OTHER, feedback.enjoyMostOther),
    dishes: isChoiceAnswered(feedback.recommendedDishes, "Others", feedback.recommendedDishOther),
    note: isDiningExperienceNoteComplete(feedback.diningExperienceNote ?? ""),
    source: isChoiceAnswered(
      feedback.discoverySource ? [feedback.discoverySource] : [],
      "Others",
      feedback.discoverySourceOther,
    ),
    expense: isMealExpenseRangeComplete(feedback.mealExpenseRange, feedback.totalMealExpense),
    origin: isKnownOriginCity(customer.location),
    staff: Boolean(feedback.servedBy?.trim()),
  };
  return REVIEW_QUESTIONS.filter((question) => !answered[question]);
}
