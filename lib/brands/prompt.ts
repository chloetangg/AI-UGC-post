import type { BrandAnswers } from "@/lib/brands/answers";
import type { BrandConfig, PostLanguage } from "@/lib/brands/types";

const POST_LANGUAGE_NAME: Record<PostLanguage, string> = {
  zh: "Simplified Chinese (written for Xiaohongshu / RedNote)",
  en: "English",
  th: "Thai",
};

export const BRAND_POST_SCHEMA = {
  name: "brand_post",
  strict: true,
  schema: {
    type: "object",
    additionalProperties: false,
    required: ["title", "bodyParagraphs", "cover"],
    properties: {
      title: { type: "string" },
      bodyParagraphs: { type: "array", minItems: 1, maxItems: 8, items: { type: "string" } },
      cover: { type: "array", minItems: 1, maxItems: 2, items: { type: "string" } },
    },
  },
} as const;

function countryNameEn(code: string) {
  try {
    return new Intl.DisplayNames(["en"], { type: "region" }).of(code) ?? code;
  } catch {
    return code;
  }
}

export type DishReason = { dish: string; reason: string };

/**
 * One approved reason per recommended dish, at random: the same rule as Baan Ying's pickRecommendationReasons().
 * The guest did not type these, so they are stored with the post (dishReasons).
 */
export function pickDishReasons(brand: BrandConfig, dishes: string[], random: () => number = Math.random): DishReason[] {
  return dishes.flatMap((dish) => {
    const reasons = brand.q2.find((option) => option.en === dish)?.reasonsZh ?? [];
    return reasons.length ? [{ dish, reason: reasons[Math.floor(random() * reasons.length)] ?? reasons[0] }] : [];
  });
}

/**
 * The same prompt the test page built in buildPrompt(), with the brand facts and DO NOT rules
 * from the brand config. Hashtags are not written by the model; the server adds them.
 */
export function buildBrandPrompt(brand: BrandConfig, answers: BrandAnswers, photoCount: number, reasons: DishReason[] = [], sourceMention: string | null = null) {
  const dishes = answers.q2
    .map((value) => {
      if (value === "Others") return "another dish (see their own words)";
      const option = brand.q2.find((item) => item.en === value);
      const names = [option?.promptZh, option?.coverZh && `short name for the cover: ${option.coverZh}`].filter(Boolean);
      const reason = reasons.find((item) => item.dish === value)?.reason;
      return `${value}${names.length ? ` (${names.join("; ")})` : ""}${reason ? ` - why they recommend it: ${reason}` : ""}`;
    })
    .join("; ");

  const photosLine = photoCount
    ? `- Their photos are attached (${photoCount}). Describe only what you can actually see in them, and only to support what the guest said.`
    : "- No photos are available to you.";

  return `You write a short RedNote (Xiaohongshu) review post for a guest who just ate at a restaurant. Write it as the guest, in first person, in ${POST_LANGUAGE_NAME[answers.postLanguage]}.

RESTAURANT FACTS (use only these; never add others)
${brand.promptFacts.map((line) => `- ${line}`).join("\n")}

DO NOT
${brand.promptDoNot.map((line) => `- ${line}`).join("\n")}

THE GUEST'S ANSWERS
${sourceMention ? `- Heard about us from: ${answers.q4}\n` : ""}- From: ${countryNameEn(answers.q5)}
- Spent today (whole bill, not per person): ${answers.q6}
- Liked most: ${answers.q1.join("; ")}
- Recommended dishes: ${dishes}
- In their own words: """${answers.q3}"""
${photosLine}

STYLE
- Tone of voice: ${brand.promptTone}
- Natural, warm, like a real guest sharing a find. Short paragraphs, easy to scan on a phone.
- Use 2 to 5 emoji, each one matching what its sentence is about (the dish, the place, the feeling). No random emoji.
- Body 120 to 220 Chinese characters (or 80 to 150 words in English or Thai).
- The guest's own words are the main content of the post: build it around what they wrote and how they felt. If a "why they recommend it" point disagrees with their own words, follow their own words and leave the point out.

EVERY POST MUST
- Title: contain ${brand.postRules.titleHint}.
- Cover line 1: also contain ${brand.postRules.titleHint}, and read as a finished phrase together with the guest's main point. Cover line 2 says a different thing.
- Body: name the restaurant (${brand.postRules.nameWords.join(" or ")}) and where it is (${brand.postRules.placeWords.slice(0, 2).join(" or ")}).
- Body: say how the food tastes, from the guest's own words or the "why they recommend it" points above.
- ${sourceMention ? `Body: say briefly how the guest found the restaurant, worded like this: ${sourceMention}.` : "Do not say where the guest heard about the restaurant."}

Reply with only this JSON. Put each paragraph of the body in its own string; do not put a line break inside a string:
{"title":"post title, max 20 Chinese characters or 40 Latin characters, may include 1 emoji","bodyParagraphs":["paragraph 1","paragraph 2"],"cover":["cover line 1, max 10 characters","cover line 2, max 12 characters"]}`;
}

export type BrandPost = {
  title: string;
  body: string;
  cover: string[];
};

/** Reads the model's JSON (bodyParagraphs, or body as one string). Throws when the body is missing. */
export function parseBrandPost(value: unknown): BrandPost {
  if (!value || typeof value !== "object") throw new Error("Post is not an object");
  const raw = value as Record<string, unknown>;
  const paragraphs = Array.isArray(raw.bodyParagraphs)
    ? raw.bodyParagraphs.map((item) => String(item ?? "").trim()).filter(Boolean)
    : [];
  const body = paragraphs.length ? paragraphs.join("\n\n") : typeof raw.body === "string" ? raw.body.trim() : "";
  if (!body) throw new Error("Post body is missing");
  return {
    title: String(raw.title ?? "").trim().slice(0, 60),
    body,
    cover: (Array.isArray(raw.cover) ? raw.cover : []).map((line) => String(line ?? "").trim()).filter(Boolean).slice(0, 2),
  };
}

/** Fixed hashtags first, then a random pick from the pool. */
export function pickBrandHashtags(brand: BrandConfig, random: () => number = Math.random) {
  const pool = [...brand.hashtags.pool];
  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return [...brand.hashtags.fixed, ...pool.slice(0, brand.hashtags.pickFromPool)];
}
