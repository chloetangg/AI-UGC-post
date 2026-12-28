import type { BrandAnswers } from "@/lib/brands/answers";
import { getBrandDb, isDuplicateKey } from "@/lib/brands/db";
import type { BrandPost } from "@/lib/brands/post-rules";
import type { DishReason } from "@/lib/brands/prompt";
import type { BrandConfig } from "@/lib/brands/types";
import { persistGeneration } from "@/lib/analytics/persist";
import { GENERATIONS_COLLECTION } from "@/lib/generations";
import { midpointForMealExpenseRange } from "@/lib/recommendation-reasons";
import type { GenerationCostReport } from "@/lib/openai-usage";
import { SUBMISSIONS_COLLECTION } from "@/lib/submissions";
import { MEAL_EXPENSE_RANGES, type MealExpenseRange } from "@/types/content";

function mealExpenseThb(answers: BrandAnswers) {
  if (answers.q6 === "฿2,000+") return answers.q6Amount;
  // The brand sheets write ฿1–200 with a dash that the Baan Ying list writes as a hyphen.
  const range = answers.q6.replace("–", "-") as MealExpenseRange;
  return MEAL_EXPENSE_RANGES.includes(range) ? midpointForMealExpenseRange(range) : null;
}

/** The guest's answers, one row per guest, with the field names of the Baan Ying `submissions`. */
export async function saveSubmission(brand: BrandConfig, submissionId: string, answers: BrandAnswers) {
  const db = await getBrandDb(brand.id);
  const now = new Date();
  await db.collection(SUBMISSIONS_COLLECTION).updateOne(
    { submissionId },
    {
      $set: {
        submissionId,
        campaignId: brand.id,
        brandId: brand.id,
        mealExpenseThb: mealExpenseThb(answers),
        mealExpenseCurrency: "THB",
        discoverySource: answers.q4,
        discoverySourceOther: answers.q4Other,
        servedBy: answers.q8,
        origin: answers.q5,
        diningExperienceNote: answers.q3,
        updatedAt: now,
      },
      $setOnInsert: { createdAt: now },
    },
    { upsert: true },
  );
}

/** One row per finished post, like insertGeneration() in lib/generations.ts. The backup copy of a request is skipped. */
export async function saveGeneration(input: {
  brand: BrandConfig;
  generationId: string;
  submissionId: string;
  sessionId: string;
  answers: BrandAnswers;
  post: BrandPost & { hashtags: string[] };
  dishReasons: DishReason[];
  cost: GenerationCostReport;
  durationMs: number;
}) {
  const { brand, answers, post, cost } = input;
  const db = await getBrandDb(brand.id);
  const document = {
    generationId: input.generationId,
    createdAt: new Date(),
    campaignId: brand.id,
    brandId: brand.id,
    branchId: brand.id,
    submissionId: input.submissionId,
    sessionId: input.sessionId,
    branch: brand.storeName,
    status: "success",
    durationMs: input.durationMs,
    mealExpenseThb: mealExpenseThb(answers),
    origin: answers.q5,
    titles: post.titles,
    caption: post.caption,
    hashtags: post.hashtags,
    coverTitle: post.coverTitle,
    coverSubtitle: post.coverSubtitle,
    enjoyMost: answers.q1,
    recommendedDishes: answers.q2,
    recommendedDishOther: answers.q2Other,
    recommendTo: input.dishReasons.map((item) => item.reason),
    diningExperienceNote: answers.q3,
    postLanguage: answers.postLanguage,
    aiUsage: {
      model: cost.model || "unknown",
      inputTokens: cost.inputTokens,
      outputTokens: cost.outputTokens,
      totalTokens: cost.totalTokens,
      cost: cost.costKnown ? cost.totalCost : null,
    },
  };
  try {
    await db.collection(GENERATIONS_COLLECTION).insertOne(document);
  } catch (error) {
    if (isDuplicateKey(error)) return;
    throw error;
  }
  await persistGeneration({ brandId: brand.id, createdAt: document.createdAt, document });
}
