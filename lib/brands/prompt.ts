import type { BrandAnswers } from "@/lib/brands/answers";
import type { BrandPost } from "@/lib/brands/post-rules";
import type { BrandConfig, PostLanguage } from "@/lib/brands/types";
import { formatDiscoveryMention } from "@/lib/discovery-mention";
import { ModelArkError } from "@/lib/modelark/responses";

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
    required: ["titles", "captionParagraphs", "mainTitle", "subTitle"],
    properties: {
      titles: { type: "array", minItems: 3, maxItems: 3, items: { type: "string" } },
      captionParagraphs: { type: "array", minItems: 1, maxItems: 8, items: { type: "string" } },
      mainTitle: { type: "string" },
      subTitle: { type: "string" },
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

/** What the guest already has when they tap "regenerate". Empty on the first post. */
export type PreviousPost = { titles: string[]; caption: string; cover: string };

/** Brand facts and DO NOT rules from the brand config, post rules from the Baan Ying README. The server adds hashtags. */
export function buildBrandPrompt(input: {
  brand: BrandConfig;
  answers: BrandAnswers;
  photoCount: number;
  reasons?: DishReason[];
  discoveryMention?: string;
  previous?: PreviousPost;
}) {
  const { brand, answers, photoCount, reasons = [], discoveryMention = "", previous } = input;
  const { area, titleWords, nameWords, placeWords } = brand.postRules;
  const chinese = answers.postLanguage === "zh";
  const dishes = answers.q2
    .map((value) => {
      if (value === "Others") return answers.q2Other;
      const option = brand.q2.find((item) => item.en === value);
      const names = [option?.promptZh, option?.coverZh && `short name for the cover: ${option.coverZh}`].filter(Boolean);
      const reason = reasons.find((item) => item.dish === value)?.reason;
      return `${value}${names.length ? ` (${names.join("; ")})` : ""}${reason ? ` - why they recommend it: ${reason}` : ""}`;
    })
    .join("; ");

  const placeRule = chinese
    ? `- Place words: 泰餐 / 曼谷 / ${area}. Each of the 3 titles contains one, and the 3 titles use 3 different ones, so one title always names ${area}. mainTitle or subTitle contains one too. Weave it into the guest's own point so it sounds spoken; do not bolt it on with ｜, a colon or a comma.`
    : `- Each of the 3 titles, and mainTitle or subTitle, names the place (${titleWords.filter((word) => /[a-z]/i.test(word)).join(", ")}).`;
  // The cover maker has no Thai letters.
  const coverRule = chinese
    ? "mainTitle is 4 to 10 characters and subTitle 6 to 15 characters."
    : "Write mainTitle (max 20 letters) and subTitle (max 30 letters) in English.";
  const again = previous?.caption
    ? `
THE GUEST ASKED FOR ANOTHER VERSION. Open differently, use other sentences, titles and cover words than this one:
- Titles: ${previous.titles.join(" / ")}
- Cover: ${previous.cover}
- Caption: """${previous.caption}"""
`
    : "";

  return `You write a short RedNote (Xiaohongshu) review post for a guest who just ate at a restaurant. Write it as the guest, in first person, in ${POST_LANGUAGE_NAME[answers.postLanguage]}.

RESTAURANT FACTS (use only these; never add others)
${brand.promptFacts.map((line) => `- ${line}`).join("\n")}

DO NOT
${brand.promptDoNot.map((line) => `- ${line}`).join("\n")}

THE GUEST'S ANSWERS
- From: ${countryNameEn(answers.q5)}
- Spent today (whole bill, not per person): ${answers.q6}
- Liked most: ${answers.q1.join("; ")}
- Recommended dishes: ${dishes}
- In their own words: """${answers.q3}"""
${photoCount ? `- Their photos are attached (${photoCount}). Describe only what you can actually see in them, and only to support what the guest said.` : "- No photos are available to you."}

${discoveryMention ? formatDiscoveryMention(discoveryMention) : "Do not say how the guest heard about the restaurant, unless they wrote it in their own words."}
${again}
STYLE
- Tone of voice: ${brand.promptTone}
- It reads like a real person who just finished the meal and wrote it down. Not an advertisement, not a formal review, not the answers glued together.
- The guest's own words come first: build the post around what they wrote and how they felt. If a "why they recommend it" point disagrees with their own words, follow their own words and leave the point out.
- At least 3 sentences, normally 3 to 6, in short paragraphs. Do not write out every answer. If they picked many dishes, write about 2 or 3 of them.
- Use 2 to 5 emoji, each one matching what its sentence is about (the dish, the place, the feeling). No random emoji.

EVERY POST MUST
${placeRule}
- Each title says a different point of the guest's, max 20 Chinese characters or 40 Latin characters.
- ${coverRule} They read as finished phrases about the guest's main point and say two different things.
- captionParagraphs names the restaurant (${nameWords.join(" or ")}) and where it is (${placeWords.slice(0, 2).join(" or ")}), and says how the food tastes.

Reply with only this JSON. Put each paragraph in its own string; do not put a line break inside a string:
{"titles":["title 1","title 2","title 3"],"captionParagraphs":["paragraph 1","paragraph 2"],"mainTitle":"cover main line","subTitle":"cover second line"}`;
}

/** Reads the model's JSON. A reply without 3 titles, a caption or cover words is asked for once more, like bad JSON. */
export function parseBrandPost(value: unknown): BrandPost {
  const raw = (value && typeof value === "object" ? value : {}) as Record<string, unknown>;
  const lines = (list: unknown) => (Array.isArray(list) ? list.map((item) => String(item ?? "").trim()).filter(Boolean) : []);
  const [first, second, third] = lines(raw.titles);
  const caption = lines(raw.captionParagraphs).join("\n\n");
  const coverTitle = String(raw.mainTitle ?? "").trim();
  if (!third || !caption || !coverTitle) throw new ModelArkError(502, "The post is incomplete", "json_parse", "incomplete");
  return { titles: [first, second, third], caption, coverTitle, coverSubtitle: String(raw.subTitle ?? "").trim() };
}

function shuffled<T>(items: readonly T[], random: () => number) {
  const next = [...items];
  for (let i = next.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [next[i], next[j]] = [next[j], next[i]];
  }
  return next;
}

/** The brand hashtag and a random pick from the pool, in random order, as in lib/hashtags.ts. */
export function pickBrandHashtags(brand: BrandConfig, random: () => number = Math.random) {
  const { fixed, pool, pickFromPool } = brand.hashtags;
  return shuffled([...fixed, ...shuffled(pool, random).slice(0, pickFromPool)], random);
}
