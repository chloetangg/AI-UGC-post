import type { BrandAnswers } from "@/lib/brands/answers";
import { inArea, MAX_SENTENCES, type BrandPost, type PostPlan } from "@/lib/brands/post-rules";
import type { BrandConfig } from "@/lib/brands/types";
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

/** The alt covers also need to know whether the food is in the middle: only then are the curls drawn around it. */
const SCHEMA_WITH_CENTRED = {
  ...BRAND_POST_SCHEMA,
  schema: {
    ...BRAND_POST_SCHEMA.schema,
    required: [...BRAND_POST_SCHEMA.schema.required, "foodCentred"],
    properties: { ...BRAND_POST_SCHEMA.schema.properties, foodCentred: { type: "boolean" } },
  },
};

export const brandPostSchema = (brand: BrandConfig) => (brand.coverSet === "alt" ? SCHEMA_WITH_CENTRED : BRAND_POST_SCHEMA);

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
  const { name } = brand.postRules;
  const area = plan.titlePlace || brand.postRules.area;
  const exactly = brand.spellings ? " (write it exactly like this, once)" : "";
  const dishes = answers.q2
    .map((value) => {
      if (value === "Others") return answers.q2Other;
      const option = brand.q2.find((item) => item.en === value);
      const reason = reasons.find((item) => item.dish === value)?.reason;
      return `${option?.promptZh ?? value}${option?.coverZh ? ` (short: ${option.coverZh})` : ""}${reason ? ` - why: ${reason}` : ""}`;
    })
    .join("; ");
  const liked = answers.q1.filter((value) => value !== "Others").map((value) => brand.q1.find((option) => option.en === value)?.zh ?? value).join("; ");
  const location =
    plan.placement === "inline"
      ? `Say where it is inside the story, in one natural clause in the middle or near the end: ${plan.addressText}${exactly}${plan.inlineHours ? `, and the opening hours: ${plan.hoursText}${exactly}` : ". Do not write the opening hours"}. No 📍 and no ⏰.`
      : "The website adds the address and opening hours under your text, so the story must not say it as well: no street, mall, floor, opening hours, 📍 or ⏰. If they liked how easy it is to get there, say that in one short clause, once.";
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
- Liked most: ${liked || "see their own words"}
- From: ${countryNameEn(answers.q5)}
${photoCount ? `- Their photos are attached (${photoCount}): Photo 1 = index 0, Photo 2 = index 1, and so on.` : "- No photos."}

WHAT TO WRITE FROM, in this order: their own words, then the dishes with the reason given, then what they liked most, then what the photos clearly show, then the restaurant facts.
- Their own words are the main line. If they say why they came, build the post on that. If a "why" disagrees with their own words, leave it out.
- Add nothing they did not say: who they came with, how many people, shopping or being tired first, finding the place by chance, staff refilling water, second helpings, a repeat visit, plans to come back. "Friendly staff" only means the staff were friendly.
- Never talk about the photos (照片, 图里, 拍了). They only show you what was served.
- The answers are not a checklist. Leave out what does not fit.

LENGTH - HARD RULE
- Usually 4 or 5 short sentences, about 60 to 120 Chinese characters in total. At least 3 sentences, never more than ${MAX_SENTENCES}.
- Every sentence has a clear subject and natural word order. 不吃白切鸡也可以选海南炸鸡饭 is right; 海南炸鸡饭不吃白切鸡也可以选它 is wrong. Work a given reason into your own sentence instead of pasting it after the dish name.
- One idea per sentence. No introduction, no summary at the end, no explaining. Stop when the point is made.
- Write about at most 2 or 3 dishes, one short reason each.
- SAY EVERYTHING ONCE. Each dish, main ingredient, the service, the room and the location come up in one place only. If their own words already praise something, put the dish name and its reason right there and do not come back to it later. Wrong: 蟹肉超好吃 in the first sentence, then 蟹肉滑蛋蟹肉放得很多 further down. Right: 蟹肉滑蛋的蟹肉很新鲜，放得也多, once.
${formatCaptionLayout(plan.layout)}${plan.layout === "dish-list" ? "\nEach dish sentence opens with one emoji that fits the dish, then the dish name, and is a whole sentence: 🍗海南鸡饭的鸡肉很嫩。 Never a label with a space after it." : ""}

VOICE
- Plain spoken Chinese, as the guest would tell a friend. Tone of the brand: ${brand.promptTone}
- No stock lines: 强烈推荐, 总的来说, 赶紧码住, 值得一试, 不得不说, 味蕾, 仿佛, 不仅……而且, 无论是……还是.
- Say 很有家的感觉, not 家庭感. Say 吃饭很方便, not 吃饭很顺手. Do not use 闷 for a taste.
- 2 to 4 emoji in the caption, each matching what its sentence says, at the end of a sentence with no punctuation after it.
- If the guest complains, say it once and mildly in the caption (有点贵 becomes 价格相对较高). Never turn it into praise, and keep it out of the titles and the cover.
${plan.discoveryMention ? formatDiscoveryMention(plan.discoveryMention) : "- Do not say how the guest heard about the restaurant, unless they wrote it in their own words."}

PLACE
- ${plan.nameIntro ? `Name the restaurant once. In this post ${plan.nameIntro}. Keep that shape, but use the guest's own points and natural words` : `Name the restaurant once, early, inside a sentence about the visit, such as 这次来${name}吃`}. Never as a statement on its own such as 店是${name}.
- ${location}

TITLES - exactly 3
- Each is about a different point and says what is good, in concrete words. A vague line such as 真的很好吃 is not enough.
- Each contains one of 泰餐 / 曼谷 / ${area}, and the 3 titles use 3 different ones.${plan.titlePlace ? ` Write ${area} exactly like that, in one title only.` : ""} Weave it in so it sounds spoken; no ｜ or colon.
- A place never sits directly in front of a dish name: ${inArea(area)}这家鸡饭很香, not ${area}鸡饭很香.
- One clear point each: what it is and what is good about it, in a sentence that makes sense alone, such as 曼谷这家肉骨茶的汤很香 or 这家泰餐的店员很贴心. Never 泰餐换口味, 泰餐吃腻了 or any "instead of Thai food" angle.
- At most 17 Chinese characters. The website puts 🇹🇭 in front of one title, so do not write a flag. One or two of the titles have one emoji; at least one has none.

COVER
${coverLines}
- coverPhotoOrder: all photo indexes, best cover photo first. The best one is sharp and bright, with the food large and the whole dish in the frame. Do not default to upload order.${brand.coverSet === "alt" ? "\n- foodCentred: look at the first photo in coverPhotoOrder. true only when it shows one main plate or bowl of food in the middle of the photo, with table or background visible around it. false for food at one side, several dishes spread over the photo, a close-up that fills the photo, or a photo of the room, people or a menu." : ""}

NEVER WRITE
- 最好吃, 第一, 顶级, 全网爆火, 绝对不踩雷, or any claim like them; 赶紧买, 不买后悔, 错过就没了; health effects such as 减肥, 排毒, 增强免疫力; 抖音, 微博, 加微信, 私信我. 必吃 only on the cover.
- 小红书: write 小红薯.
- Hashtags.
${brand.promptDoNot.map((line) => `- ${line}`).join("\n")}

RESTAURANT FACTS - background to keep you correct. Use at most one small fact beyond the name and place, and only if the guest's answers lead to it.
${brand.promptFacts.map((line) => `- ${line}`).join("\n")}
${again}
Before you reply, read the caption again. Cut every sentence that adds nothing, and every point, dish, ingredient or place that was already mentioned.
Reply with only this JSON. Put each paragraph in its own string, with no line break inside a string:
{"titles":["title 1","title 2","title 3"],"captionParagraphs":["paragraph 1","paragraph 2"],"mainTitle":"cover main line","subTitle":"cover second line","coverPhotoOrder":[0]${brand.coverSet === "alt" ? ',"foodCentred":false' : ""}}`;
}

/**
 * Reads the model's JSON. A reply without 3 titles, a caption or cover words is asked for once more, like bad JSON.
 * After that, `spares` (one per title slot) fill in for missing titles, so the guest still gets the post.
 */
export function parseBrandPost(value: unknown, photoCount: number, spares: readonly string[] = []): BrandPost {
  const raw = (value && typeof value === "object" ? value : {}) as Record<string, unknown>;
  const lines = (list: unknown) => (Array.isArray(list) ? list.map((item) => String(item ?? "").trim()).filter(Boolean) : []);
  const written = lines(raw.titles);
  const [first, second, third] = written.length > 0 ? [0, 1, 2].map((slot) => written[slot] ?? spares[slot]) : [];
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
    // It is about the photo the model put first, so without that photo it says nothing.
    foodCentred: raw.foodCentred === true && all.includes(chosen[0]) && chosen[0] === (raw.coverPhotoOrder as unknown[])[0],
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
