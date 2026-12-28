/**
 * Every question of the experience page except the staff one must be answered. All stores share this page.
 * Run: npx tsx scripts/validate-review-form.ts
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { REVIEW_QUESTIONS, unansweredQuestions } from "../lib/review-form";
import { originCountryValue, COUNTRY_CALLING_CODES } from "../lib/country-calling-codes";
import { emptyCustomerInfo } from "../types/customer";
import { emptyProductFeedback, type ProductFeedback } from "../types/content";

const customer = { ...emptyCustomerInfo, location: originCountryValue(COUNTRY_CALLING_CODES[0]) };
const full: ProductFeedback = {
  ...emptyProductFeedback,
  enjoyMost: ["食物味道正宗美味"],
  recommendedDishes: ["Mango Sticky Rice"],
  diningExperienceNote: "芒果糯米饭很香甜我很喜欢",
  discoverySource: "Rednote",
  mealExpenseRange: "฿400-600",
  totalMealExpense: 500,
  servedBy: "Nok",
};
const missing = (patch: Partial<ProductFeedback>) => unansweredQuestions(customer, { ...full, ...patch });

assert.deepEqual(unansweredQuestions(emptyCustomerInfo, emptyProductFeedback), [...REVIEW_QUESTIONS], "an empty form misses all");
assert.deepEqual(missing({}), [], "a full form misses nothing");
assert.deepEqual(unansweredQuestions(emptyCustomerInfo, full), ["origin"]);
assert.deepEqual(missing({ enjoyMost: [] }), ["enjoyMost"]);
assert.deepEqual(missing({ enjoyMost: ["其他"], enjoyMostOther: " " }), ["enjoyMost"], "Others needs its text");
assert.deepEqual(missing({ enjoyMost: ["其他"], enjoyMostOther: "音乐" }), []);
assert.deepEqual(missing({ recommendedDishes: [] }), ["dishes"]);
assert.deepEqual(missing({ recommendedDishes: ["Mango Sticky Rice", "Others"] }), ["dishes"], "Others needs its text");
assert.deepEqual(missing({ diningExperienceNote: "好吃" }), ["note"]);
assert.deepEqual(missing({ discoverySource: "" }), ["source"]);
assert.deepEqual(missing({ discoverySource: "Others" }), ["source"], "Others needs its text");
assert.deepEqual(missing({ mealExpenseRange: "", totalMealExpense: null }), ["expense"]);
assert.deepEqual(missing({ mealExpenseRange: "฿2,000+", totalMealExpense: null }), ["expense"]);
assert.deepEqual(missing({ servedBy: "" }), [], "the staff question is optional");

const page = readFileSync(new URL("../app/c/[campaignId]/experience/experience-page-client.tsx", import.meta.url), "utf8");
assert.deepEqual(
  [...page.matchAll(/data-question="([a-zA-Z]+)"/g)].map((match) => match[1]),
  [...REVIEW_QUESTIONS, "staff", "photos"],
  "the page shows the questions in the same order: the staff question last, then the photos",
);
console.log("review form ok");
