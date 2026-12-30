import type { BrandAnswers } from "@/lib/brands/answers";
import { inArea, MAX_SENTENCES, type BrandPost, type PostPlan } from "@/lib/brands/post-rules";
import type { BrandConfig, BrandOption, UnlistedDish } from "@/lib/brands/types";
import { formatVariety } from "@/lib/brands/variety";
import { formatCaptionLayout } from "@/lib/caption-layout";
import { formatDiscoveryMention } from "@/lib/discovery-mention";
import { ModelArkError } from "@/lib/modelark/responses";

export const BRAND_POST_SCHEMA = {
  name: "brand_post",
  strict: true,
  schema: {
    type: "object",
    additionalProperties: false,
    required: ["titles", "captionParagraphs", "mainTitle", "subTitle", "coverPhotoOrder"],
    properties: {
      titles: { type: "array", minItems: 3, maxItems: 3, items: { type: "string" } },
      captionParagraphs: { type: "array", minItems: 1, maxItems: 5, items: { type: "string" } },
      mainTitle: { type: "string" },
      subTitle: { type: "string" },
      coverPhotoOrder: { type: "array", minItems: 1, maxItems: 5, items: { type: "integer", minimum: 0, maximum: 4 } },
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

/** The brand's unlisted dishes that the guest typed under Others. Each dish in a list is looked at on its own. */
export function unlistedDishes(brand: BrandConfig, other: string): UnlistedDish[] {
  const plain = (text: string) => text.toLowerCase().replace(/[\s-]+/g, "");
  const typed = other.split(/[,，、;；/\n和跟与&+]|\band\b/i).map(plain).filter(Boolean);
  const has = (part: string, words: string[] = []) => words.some((word) => part.includes(plain(word)));
  return (brand.q2Unlisted ?? []).filter((dish) => typed.some((part) => has(part, dish.match) && !has(part, dish.except)));
}

/**
 * One approved reason per recommended dish, at random: the same rule as Baan Ying's pickRecommendationReasons().
 * The guest did not type these, so they are stored with the post (dishReasons).
 */
export function pickDishReasons(
  brand: BrandConfig,
  dishes: string[],
  other = "",
  note = "",
  random: () => number = Math.random,
): DishReason[] {
  // A guest who found something not fresh gets no reason that praises freshness (蟹肉鲜甜), or the post contradicts itself.
  const notFresh = (brand.softenComplaints ?? []).some(({ from }) => new RegExp(from, "u").test(note));
  const options = [...brand.q2.filter((option) => dishes.includes(option.en)), ...unlistedDishes(brand, other)];
  return options.flatMap(({ en: dish, reasonsZh = [] }) => {
    const reasons = notFresh ? reasonsZh.filter((reason) => !reason.includes("鲜")) : reasonsZh;
    return reasons.length ? [{ dish, reason: reasons[Math.floor(random() * reasons.length)] ?? reasons[0] }] : [];
  });
}

/** What the guest already has when they tap "regenerate". Empty on the first post. */
export type PreviousPost = { titles: string[]; caption: string; cover: string; voice?: string };

const COVER_FOCUS: Record<PostPlan["coverFocus"], string> = {
  feeling: "how this meal felt to the guest, taken from their own words. No dish name in mainTitle.",
  liked: "one thing from \"Liked most\" that is not a dish, such as the room, the staff, the menu, or how easy it is to get there. If they only liked food, say how the food made them feel. No dish name in mainTitle.",
  dish: "what is good about one dish they recommend: the dish together with the reason, such as 这碗鸡饭真的很香. Never the dish name alone.",
};

/** The Baan Ying writing rules (rule sheet of 29 Dec 2026) with this brand's facts. The server adds hashtags and the 📍 block. */
export function buildBrandPrompt(input: {
  brand: BrandConfig;
  answers: BrandAnswers;
  plan: PostPlan;
  photoCount: number;
  reasons?: DishReason[];
  previous?: PreviousPost;
}) {
  const { brand, answers, plan, photoCount, reasons = [], previous } = input;
  const { name, hours } = brand.postRules;
  const area = plan.titlePlace || brand.postRules.area;
  const describe = (value: string, option?: BrandOption) => {
    const reason = reasons.find((item) => item.dish === value)?.reason;
    return `${option?.promptZh ?? value}${option?.coverZh ? ` (short: ${option.coverZh})` : ""}${reason ? ` - why: ${reason}` : ""}`;
  };
  const dishes = answers.q2
    .map((value) => {
      if (value !== "Others") return describe(value, brand.q2.find((item) => item.en === value));
      const known = unlistedDishes(brand, answers.q2Other).map((dish) => describe(dish.en, dish));
      return known.length ? `${answers.q2Other} (on the menu: ${known.join("; ")})` : answers.q2Other;
    })
    .join("; ");
  const liked = answers.q1.map((value) => (value === "Others" ? answers.q1Other : brand.q1.find((option) => option.en === value)?.zh ?? value)).join("; ");
  const location =
    plan.placement === "inline"
      ? `Say where it is inside the story, in one natural clause in the middle or near the end: ${plan.addressText}${brand.spellings ? " (write the place exactly like this, once, and no other address). If the story already says it is near the BTS, that is enough: leave this address out" : ""}${plan.inlineHours ? `, open ${hours}` : ". Do not write the opening hours"}. No 📍 and no ⏰.`
      : "The website adds the address and opening hours under your text. Do not write an address, a floor, opening hours, 📍 or ⏰ yourself.";
  const again = previous?.caption
    ? `
THE GUEST ASKED FOR ANOTHER VERSION. Open differently and use other sentences, titles and cover words than this one:
- Titles: ${previous.titles.join(" / ")}
- Cover: ${previous.cover}
- Caption: """${previous.caption}"""
`
    : "";

  const coverLines = plan.coverSearchTitle
    ? `- mainTitle: write exactly ${plan.coverSearchTitle}
- subTitle: 6 to 15 Chinese characters. The only cover line about this visit, so give it the strongest thing this guest liked, in concrete words. It may name a dish. No place name, no emoji. One point, in a finished phrase people would say aloud. Not one of the titles again.${plan.coverSearchTitle.includes("好吃") ? " mainTitle already says 好吃, so use another word here." : ""}`
    : `- mainTitle: 4 to 10 Chinese characters. It is about ${COVER_FOCUS[plan.coverFocus]}
- subTitle: 6 to 15 Chinese characters, a different fact. It may name a dish.
- One of the two lines contains 泰餐, 曼谷 or ${area}. No emoji. Each line makes one point and is a finished phrase people would say aloud, never a label such as 曼谷泰餐推荐. Not one of the titles again.`;

  return `You write a short 小红薯 post for one guest who just ate at a restaurant, in first person, in Simplified Chinese. It is a quick note typed on a phone, not an essay, a review, or an advertisement.

THE GUEST'S ANSWERS
- In their own words: """${answers.q3}"""
- Recommended dishes: ${dishes}
- Liked most: ${liked}
- From: ${countryNameEn(answers.q5)}
${photoCount ? `- Their photos are attached (${photoCount}): Photo 1 = index 0, Photo 2 = index 1, and so on.` : "- No photos."}

WHAT TO WRITE FROM, in this order: their own words, then the dishes with the reason given, then what they liked most, then what the photos clearly show, then the restaurant facts.
- Their own words are the main line. If they say why they came, build the post on that. If a "why" disagrees with their own words, leave it out.
- Add nothing they did not say: who they came with, how many people, shopping or being tired first, finding the place by chance, staff refilling water, second helpings, a repeat visit, plans to come back. "Friendly staff" only means the staff were friendly.
- Never talk about the photos (照片, 图里, 拍了). They only show you what was served.
${
    brand.variety
      ? `- Every point in their own words has to be in the caption itself. A title or the cover does not count. If something has to go, leave out a "why" or a "Liked most" item, never what they wrote.`
      : "- The answers are not a checklist. Leave out what does not fit."
  }

LENGTH - HARD RULE
- Usually 4 or 5 short sentences, about 60 to 120 Chinese characters in total. At least 3 sentences, never more than ${MAX_SENTENCES}.
- One idea per sentence. No introduction, no summary at the end, no explaining. Stop when the point is made.
- Write about at most 2 or 3 dishes, one short reason each.
${formatCaptionLayout(plan.layout)}${plan.layout === "dish-list" ? "\nEach dish sentence opens with one emoji that fits the dish, then the dish name, and is a whole sentence: 🍗海南鸡饭的鸡肉很嫩。 Never a label with a space after it." : ""}

${plan.variety ? `${formatVariety(brand, plan.variety)}\n\n` : ""}VOICE
- Plain spoken Chinese, as the guest would tell a friend. Tone of the brand: ${brand.promptTone}
- No stock lines: 强烈推荐, 总的来说, 赶紧码住, 值得一试, 不得不说, 味蕾, 仿佛, 不仅……而且, 无论是……还是.
- Say 很有家的感觉, not 家庭感. Say 吃饭很方便, not 吃饭很顺手. Do not use 闷 for a taste.
- 2 to 4 emoji in the caption, each matching what its sentence says, at the end of a sentence with no punctuation after it.
${brand.emojis ? `- Use only these emoji, in the titles and the caption, also where a rule here shows another one: ${brand.emojis.list.join(" ")}\n` : ""}- If the guest complains, say it once and mildly in the caption (有点贵 becomes 价格相对较高). Never turn it into praise, and keep it out of the titles and the cover.
${plan.discoveryMention ? formatDiscoveryMention(plan.discoveryMention) : "- Do not say how the guest heard about the restaurant, unless they wrote it in their own words."}

PLACE
- Name the restaurant once, ${plan.variety ? "inside a sentence about the visit or the food" : `early, inside a sentence about the visit, such as 这次来${name}吃`}. Never as a statement on its own such as 店是${name}.
- ${location}

TITLES - exactly 3
- Each is about a different point and says what is good, in concrete words. A vague line such as 真的很好吃 is not enough.
- Each contains one of 泰餐 / 曼谷 / ${area}, and the 3 titles use 3 different ones.${plan.titlePlace ? ` Write ${area} exactly like that, in one title only.` : ""} Weave it in so it sounds spoken; no ｜ or colon.
- A place never sits directly in front of a dish name: ${inArea(area)}这家鸡饭很香, not ${area}鸡饭很香.
- At most 20 Chinese characters. One or two of the titles have one emoji; at least one has none.

COVER
${coverLines}
- coverPhotoOrder: all photo indexes, best cover photo first. The best one is sharp and bright, with the food large and the whole dish in the frame. Do not default to upload order.

NEVER WRITE
- 最好吃, 第一, 顶级, 全网爆火, 绝对不踩雷, or any claim like them; 赶紧买, 不买后悔, 错过就没了; health effects such as 减肥, 排毒, 增强免疫力; 抖音, 微博, 加微信, 私信我. 必吃 only on the cover.
- 小红书: write 小红薯.
- Hashtags.
${brand.promptDoNot.map((line) => `- ${line}`).join("\n")}

RESTAURANT FACTS - background to keep you correct. Use at most one small fact beyond the name and place, and only if the guest's answers lead to it.
${brand.promptFacts.map((line) => `- ${line}`).join("\n")}
${again}
Before you reply, read the caption again and cut every sentence that adds nothing.
Reply with only this JSON. Put each paragraph in its own string, with no line break inside a string:
{"titles":["title 1","title 2","title 3"],"captionParagraphs":["paragraph 1","paragraph 2"],"mainTitle":"cover main line","subTitle":"cover second line","coverPhotoOrder":[0]}`;
}

/** Reads the model's JSON. A reply without 3 titles, a caption or cover words is asked for once more, like bad JSON. */
export function parseBrandPost(value: unknown, photoCount: number): BrandPost {
  const raw = (value && typeof value === "object" ? value : {}) as Record<string, unknown>;
  const lines = (list: unknown) => (Array.isArray(list) ? list.map((item) => String(item ?? "").trim()).filter(Boolean) : []);
  const [first, second, third] = lines(raw.titles);
  const caption = lines(raw.captionParagraphs).join("\n\n");
  const coverTitle = String(raw.mainTitle ?? "").trim();
  if (!third || !caption || !coverTitle) throw new ModelArkError(502, "The post is incomplete", "json_parse", "incomplete");
  const all = Array.from({ length: photoCount }, (_, index) => index);
  const chosen = (Array.isArray(raw.coverPhotoOrder) ? raw.coverPhotoOrder : []).filter((index) => all.includes(index));
  return {
    titles: [first, second, third],
    caption,
    coverTitle,
    coverSubtitle: String(raw.subTitle ?? "").trim(),
    coverPhotoIndexes: [...new Set([...chosen, ...all])],
  };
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
