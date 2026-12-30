import {
  evidenceFactsForCopy,
  type ExperienceFact,
} from "@/lib/content-evidence";
import { selectedCoverLocation, type CoverTitleContext } from "@/lib/cover/cover-rules";
import { chineseFullDishName, collectFullDishNames } from "@/lib/cover/dish-names";
import { positiveNoteText } from "@/lib/evidence-priority";
import { stripGeneratedLocationTime } from "@/lib/locations";
import { withSentenceEnd } from "@/lib/caption-emoji";
import { collapseRepeatedSkeletons, keepParagraphBreaks } from "@/lib/caption-story";
import { neutralizeInventedPartyCopy } from "@/lib/party-size";
import { buildEvidenceMap } from "@/lib/content-lock";
import { mallText } from "@/lib/branches/mall-text";
import type { RecommendedDish } from "@/types/content";

export const CAPTION_STRUCTURES = ["A", "B", "C", "D", "E", "F"] as const;
export type CaptionStructureId = (typeof CAPTION_STRUCTURES)[number];

export const CAPTION_LENGTH_BANDS = ["short", "medium", "long", "extended"] as const;
export type CaptionLengthBand = (typeof CAPTION_LENGTH_BANDS)[number];

export const CONTENT_FOCUSES = [
  "FOOD",
  "CONVENIENCE",
  "EXPERIENCE",
  "FIRST_VISIT",
  "SHOPPING",
  "SIGNATURE_DISH",
] as const;
export type ContentFocusId = (typeof CONTENT_FOCUSES)[number];
export type CaptionFocusId = ContentFocusId;

export const OPENING_STYLES = [
  "dish-first",
  "shopping-first",
  "experience-first",
  "convenience-first",
  "first-visit-first",
  "owner-first",
] as const;
export type OpeningStyleId = (typeof OPENING_STYLES)[number];

export const NARRATIVE_PATHS = [
  "favorite-dish",
  "concrete-detail",
  "dining-feel",
  "scene",
  "result-then-reason",
  "dish-to-dish",
  "atmosphere-to-food",
  "convenience-to-food",
  "customer-note",
  "fact-end-no-summary",
] as const;
export type NarrativePathId = (typeof NARRATIVE_PATHS)[number];

export const DISH_ENTRY_PATTERNS = [
  "direct-describe",
  "among-dishes",
  "if-only-one",
  "memory-point",
  "would-reorder",
  "specific-trait",
] as const;
export type DishEntryPatternId = (typeof DISH_ENTRY_PATTERNS)[number];

export const ENDING_PATTERNS = ["dish", "feeling", "scene", "personal-judgment", "no-summary"] as const;
export type EndingPatternId = (typeof ENDING_PATTERNS)[number];

export const SENTENCE_RHYTHMS = ["short-heavy", "mixed", "long-then-short"] as const;
export type SentenceRhythmId = (typeof SENTENCE_RHYTHMS)[number];

export const INFORMATION_DENSITIES = ["sparse", "medium", "dense"] as const;
export type InformationDensityId = (typeof INFORMATION_DENSITIES)[number];

export type GenerationMemory = {
  contentFocus: ContentFocusId;
  openingStyle: OpeningStyleId | string;
  openingPattern: string;
  firstSentencePattern: string;
  informationPriority: string[];
  informationOrder: string[];
  dishOrder: string[];
  dishEntryPattern: string;
  sentenceRhythm: string;
  endingPattern: string;
  informationDensity: string;
  structureType: string;
  lengthLevel: CaptionLengthBand;
  humanStyle?: string;
  emojiMode?: string;
};

export const LENGTH_BAND_RANGE: Record<CaptionLengthBand, { min: number; max: number }> = {
  short: { min: 80, max: 120 },
  medium: { min: 120, max: 180 },
  long: { min: 180, max: 260 },
  extended: { min: 180, max: 240 },
};

export type GenerationVariationPlan = {
  contentFocus: ContentFocusId;
  openingStyle: OpeningStyleId;
  openingPattern: NarrativePathId;
  firstSentencePattern: string;
  informationPriority: string[];
  selectedFactIds: string[];
  dishOrder: string[];
  dishEntryPattern: DishEntryPatternId;
  sentenceRhythm: SentenceRhythmId;
  endingPattern: EndingPatternId;
  informationDensity: InformationDensityId;
  structureType: string;
  structureId: CaptionStructureId;
  lengthBand: CaptionLengthBand;
  lengthMin: number;
  lengthMax: number;
  focusId: ContentFocusId;
  coverFocusId: ContentFocusId;
  titleFocuses: [ContentFocusId, ContentFocusId, ContentFocusId];
  memory: GenerationMemory;
};

const STRUCTURE_COPY: Record<ContentFocusId, string> = {
  FOOD: "FOOD — 这家吃什么？ Intention only, not a template. Prefer dishes/taste, but write it in THIS ROUND narrative path.",
  CONVENIENCE: "CONVENIENCE — 去这里吃饭方便吗？ Intention only. Pay/menu/mall may lead, food can come later.",
  EXPERIENCE: "EXPERIENCE — 这家有什么特别？ Intention only. Owner/space/service/feel, not a fixed 环境→服务→总结.",
  FIRST_VISIT: "FIRST_VISIT — first time at Baan Ying only, and only if the note itself says 第一次来. Not a first Thai meal. Not the default opening when another hook exists.",
  SHOPPING: "SHOPPING — 逛街顺便吃。 Intention only. Do not invent 逛街 unless evidenced.",
  SIGNATURE_DISH: "SIGNATURE_DISH — 一道菜讲透。 Intention only. Describe the dish; do not announce 推荐 every time.",
};

const FOCUS_COPY: Record<ContentFocusId, string> = {
  FOOD: "food / dishes / taste",
  CONVENIENCE: "tourist convenience: pay / Chinese menu / mall dining",
  EXPERIENCE: "restaurant experience: owner / space / service / feel",
  FIRST_VISIT: "first visit at Baan Ying",
  SHOPPING: "a mall stop only when they wrote 逛街 or the mall. Otherwise keep their own reason",
  SIGNATURE_DISH: "one signature dish in depth",
};

const FOCUS_TO_STRUCTURE: Record<ContentFocusId, CaptionStructureId> = {
  FOOD: "A",
  CONVENIENCE: "C",
  EXPERIENCE: "B",
  FIRST_VISIT: "E",
  SHOPPING: "B",
  SIGNATURE_DISH: "D",
};

const FACT_DESCRIPTIONS: Record<string, string[]> = {
  "handsome-owner": [
    "老板很帅这一点真的很难不注意到，整体用餐氛围也很轻松。",
    "还有一个很容易让人记住的小细节，就是老板很帅。",
    "这顿还有个记忆点，老板本人真的很有印象。",
  ],
  "friendly-owner": ["老板本人很亲切，吃饭时感觉很自然。", "老板很好说话，整个人会放松下来。"],
  "good-service": [
    "店员服务很热情，整个用餐过程都让人觉得很舒服。",
    "服务很到位，吃饭的时候不用自己操心太多。",
  ],
  "mall-stop": ["逛完街之后刚好过来吃，行程上刚刚好。", "逛街后来吃这顿，时间上刚刚好。"],
  comfortable: ["店里坐着很舒服，整个人都放松下来了。", "店里氛围比较放松，适合慢慢吃。"],
  "first-visit": ["第一次来，原本只是想试试看。", "第一次来尝试Baan Ying，没有想太多。"],
  "for-two": ["两个人吃下来很满足。", "两个人来吃，份量刚刚好。"],
  "featured-dish": [],
  "chinese-menu": [
    "店里有中文菜单，点菜不会有太大压力。",
    "有中文菜单，点餐方便很多。",
  ],
  spacious: [
    "店里的空间比想象中大很多，坐下来吃饭不会觉得挤。",
    "餐厅面积很大，坐下来吃饭不会觉得挤。",
  ],
  "mall-chain": ["在购物商场里吃饭，行程上很方便。", "商场里就能吃到泰餐，不用再另找地方。"],
  renovated: ["店里刚刚翻新，环境看着很舒服。", "刚刚翻新过，店里看起来比较新。"],
  variety: ["店里菜品选择很多，点餐不纠结。", "想吃的泰餐基本都点得到。"],
  alipay: ["结账可以用支付宝，付款方便很多。", "对中国游客来说，支付宝也可以使用，付款的时候会方便很多。"],
  "family-friendly": ["很适合带家人一起吃饭，氛围也比较温馨。", "带家人来吃，整体感觉很轻松。"],
  "family-suitable": ["很适合家庭用餐，氛围也比较放松。", "这家吃饭氛围很温馨。"],
  "authentic-taste": [
    "这顿味道很正宗，吃着很满足。",
    "味道很正宗，吃起来就是很熟悉的泰式风味。",
  ],
  "freshness-room": ["感觉食材的新鲜度还有一点提升空间。", "食材的新鲜度如果再好一点，整体会更完整。"],
};

const MENTION_ONLY = [
  /^(而且)?服务(也)?很好。?$/,
  /^(餐厅|店里)很大。?$/,
  /^有中文菜单。?$/,
  /^食物很好吃。?$/,
  /^(可以)?用支付宝。?$/,
  /^味道正宗。?$/,
  /^环境很好。?$/,
];

const UNNATURAL_STACK =
  /就是.{0,16}感觉|感觉就是|整体就是|其实.{0,8}就是|很好吃体验|方便很多体验|服务热情周到感觉|面积很大环境|菜品选择丰富很好吃|中文菜单游客方便|食材新鲜度感觉/;

const AI_STOCK =
  /整体而言|值得一提的是|不得不说|给人一种|令人印象深刻|可以说是|作为一个|无论是.+还是|如果你也|强烈推荐大家/;

const HIGH_FREQ_TEMPLATE =
  /这次最想推荐的是|这次比较想推荐的是|这次最喜欢的是|这次来Baan Ying|吃下来整体|整体来说|整体体验下来|食物整体|喜欢泰餐的快来|想吃.{0,12}的朋友可以|这家店给我的感觉是/;

const GENERIC_OPENER = /来曼谷当然要安排|作为一个游客|值得一提的是|如果你也在找|这次第一次来到/;

const OPENING_WINDOW = 10;

export function storyCaptionText(caption: string) {
  return stripGeneratedLocationTime(caption).replace(/\s+/g, "").trim();
}

export function storyHanCount(caption: string) {
  return storyCaptionText(caption).match(/\p{Script=Han}/gu)?.length ?? 0;
}

export function detectLengthBand(caption: string): CaptionLengthBand {
  const han = storyHanCount(caption);
  if (han <= 120) return "short";
  if (han <= 180) return "medium";
  if (han <= 260) return "long";
  return "extended";
}

export function evidenceRichness(context: CoverTitleContext = {}) {
  const note = context.diningNote?.trim() ?? "";
  const enjoy = (context.enjoyMost ?? []).filter((item) => item && item !== "其他");
  const dishes = (context.dishes ?? []).filter((item) => item && item !== "Others");
  const reasons = (context.recommendTo ?? []).filter((item) => item && item !== "其他");
  let score = enjoy.length + dishes.length + Math.min(reasons.length, 3);
  if (note.length >= 24) score += 2;
  else if (note.length > 0) score += 1;
  if (typeof context.mealAmount === "number" && context.mealAmount > 0) score += 1;
  return score;
}

function selectedDishNames(context: CoverTitleContext) {
  return (context.dishes ?? [])
    .filter((item) => item && item !== "Others")
    .map((item) => chineseFullDishName(item as RecommendedDish) || item)
    .filter(Boolean);
}

function dishFactId(name: string) {
  return `dish:${name}`;
}

function dishFactsFromContext(context: CoverTitleContext): ExperienceFact[] {
  const reasons = (context.recommendTo ?? []).filter((item) => item && item !== "其他");
  return selectedDishNames(context).map((name) => {
    const matched = reasons.find((reason) => reason.includes(name) || name.includes(reason.replace(/[^\u4e00-\u9fffA-Za-z]/g, "").slice(0, 2)));
    const detail = matched
      ? matched.includes(name)
        ? matched.replace(name, "").replace(/^[，,、\s]+/, "")
        : matched
      : "";
    return {
      id: dishFactId(name),
      kind: "food",
      hookType: "food",
      markers: [name],
      coverMains: [name],
      coverSubs: [detail ? `${name}${detail}` : `这次点了${name}`],
      titleHooks: [detail ? `${name}${detail}` : `这次点了${name}`],
      captionLine: detail ? `${name}${detail}。`.replace(/。+$/g, "。") : "",
      source: "selection" as const,
    };
  });
}

/** Facts the plan and the rewrite may use: note facts first, then selected dishes, then tags. */
function workingFacts(context: CoverTitleContext) {
  const extracted = evidenceFactsForCopy(context);
  const dishes = dishFactsFromContext(context);
  if (dishes.length === 0) return extracted;
  const rest = extracted.filter((fact) => fact.id !== "featured-dish");
  return [...rest.filter((fact) => fact.source === "note"), ...dishes, ...rest.filter((fact) => fact.source !== "note")];
}

function resolveFactId(item: string, facts: ExperienceFact[]) {
  if (facts.some((fact) => fact.id === item)) return item;
  const dish = facts.find((fact) => fact.id === dishFactId(item) || fact.markers.includes(item));
  return dish?.id;
}

export function availableContentFocuses(context: CoverTitleContext = {}, facts: ExperienceFact[] = []) {
  const enjoy = (context.enjoyMost ?? []).join(" ");
  const note = context.diningNote?.trim() ?? "";
  const dishes = selectedDishNames(context);
  const focuses: ContentFocusId[] = [];
  if (dishes.length > 0 || facts.some((fact) => fact.kind === "food") || /正宗|好吃/.test(`${enjoy}${note}`)) {
    focuses.push("FOOD");
  }
  if (dishes.length > 0) focuses.push("SIGNATURE_DISH");
  if (
    facts.some((fact) => fact.id === "chinese-menu" || fact.id === "alipay") ||
    /中文菜单|支付宝/.test(`${enjoy}${note}`) ||
    context.customerType === "Tourist"
  ) {
    focuses.push("CONVENIENCE");
  }
  if (
    facts.some((fact) =>
      ["handsome-owner", "friendly-owner", "good-service", "comfortable", "spacious", "renovated"].includes(fact.id),
    ) ||
    /老板|环境|舒服|服务/.test(`${enjoy}${note}`)
  ) {
    focuses.push("EXPERIENCE");
  }
  if (facts.some((fact) => fact.id === "first-visit") || /第一次来|第一次到这家|第一次来这家/.test(note)) {
    focuses.push("FIRST_VISIT");
  }
  if (
    facts.some((fact) => fact.id === "mall-stop" || fact.id === "mall-chain") ||
    /商场|逛/.test(`${enjoy}${note}`)
  ) {
    focuses.push("SHOPPING");
  }
  return focuses.length > 0 ? focuses : (["EXPERIENCE"] as ContentFocusId[]);
}

function pickRotated<T>(items: readonly T[], seed: number, avoid?: T) {
  if (items.length === 0) return undefined;
  const pool = avoid && items.length > 1 ? items.filter((item) => item !== avoid) : items;
  return pool[Math.abs(seed) % pool.length];
}

function allowedLengthBands(richness: number): CaptionLengthBand[] {
  if (richness <= 2) return ["short", "medium"];
  if (richness <= 5) return ["short", "medium", "long"];
  return ["medium", "long", "extended"];
}

export function detectContentFocus(text: string, facts: ExperienceFact[] = []): ContentFocusId {
  const opening = storyCaptionText(text).replace(/[\p{Extended_Pictographic}]/gu, "").slice(0, 22);
  if (/^第一次来|^第一次来到|原本只是想试试看/.test(opening)) return "FIRST_VISIT";
  if (new RegExp(`^在${mallText().name}|^逛|逛街|商场里`).test(opening)) return "SHOPPING";
  if (/支付宝|中文菜单|对游客来说|吃饭方便|方便程度/.test(opening)) return "CONVENIENCE";
  if (/老板|环境|轻松的用餐|最喜欢的是那种|用餐时的感觉|很容易让人记住的小细节/.test(opening)) return "EXPERIENCE";
  if (/最想推荐的是|这道真的可以单独|还是/.test(opening) && /虾|咖喱|饭|菜/.test(opening)) return "SIGNATURE_DISH";
  if (facts.some((fact) => fact.kind === "food" && fact.markers.some((marker) => opening.includes(marker)))) {
    return "FOOD";
  }
  return "FOOD";
}

export function openingFamily(caption: string) {
  const opening = storyCaptionText(caption).replace(/[\p{Extended_Pictographic}]/gu, "").slice(0, 22);
  if (/第一次来|第一次来到|原本只是想/.test(opening)) return "first-visit-first";
  if (new RegExp(`逛|${mallText().name}逛|商场`).test(opening)) return "shopping-first";
  if (/支付宝|中文菜单|方便程度|对游客|吃饭方便/.test(opening)) return "convenience-first";
  if (/老板|环境|轻松|用餐感觉|用餐时的感觉|很容易让人记住的小细节/.test(opening)) return "experience-first";
  if (/最想推荐|蒜炒|咖喱|虾仁|这道|比较想说的还是吃|点的几道|如果只选一道|记住我/.test(opening)) return "dish-first";
  return "other";
}

export function firstSentencePattern(caption: string) {
  const first = storyCaptionText(splitSentences(caption)[0] ?? "").slice(0, 18);
  if (/这次最想推荐的是|这次比较想推荐的是/.test(first)) return "announce-recommend";
  if (/这次来Baan ?Ying/i.test(first)) return "baan-ying-frame";
  if (/第一次来/.test(first)) return "first-visit";
  if (new RegExp(`在${mallText().name}|逛`).test(first)) return "mall-scene";
  if (/支付宝|中文菜单|方便/.test(first)) return "convenience";
  if (/老板/.test(first)) return "owner-detail";
  if (/如果只选一道|点的几道里面/.test(first)) return "dish-choice";
  if (/记住我|记忆点/.test(first)) return "memory-point";
  if (/我觉得|其实|没想到/.test(first)) return "spoken-feel";
  return openingFamily(caption);
}

export function detectDishEntryPattern(caption: string): DishEntryPatternId | "announce-recommend" {
  if (/这次最想推荐的是|这次比较想推荐的是/.test(caption)) return "announce-recommend";
  if (/点的几道里面/.test(caption)) return "among-dishes";
  if (/如果只选一道/.test(caption)) return "if-only-one";
  if (/记住我|记忆点/.test(caption)) return "memory-point";
  if (/还会想再点|下次应该还会点/.test(caption)) return "would-reorder";
  if (/的.{1,10}比较明显/.test(caption)) return "specific-trait";
  return "direct-describe";
}

export function detectEndingPattern(caption: string): EndingPatternId | "summary" {
  const last = splitSentences(caption).at(-1) ?? "";
  if (/吃下来整体|整体来说|整体体验|值得推荐|可以来试试|大家可以去/.test(last)) return "summary";
  if (/还会点|还会想再点/.test(last)) return "personal-judgment";
  if (new RegExp(`${mallText().name}|商场|逛街`).test(last)) return "scene";
  if (/舒服|放松|轻松/.test(last)) return "feeling";
  if (/虾|咖喱|饭|菜/.test(last)) return "dish";
  return "no-summary";
}

function detectSentenceRhythm(caption: string): SentenceRhythmId {
  const lengths = splitSentences(caption).map((item) => item.replace(/\s+/g, "").length);
  if (lengths.length <= 1) return "mixed";
  const shortCount = lengths.filter((item) => item <= 16).length;
  if (shortCount >= Math.ceil(lengths.length / 2)) return "short-heavy";
  if ((lengths[0] ?? 0) >= 22 && (lengths.at(-1) ?? 0) <= 16) return "long-then-short";
  return "mixed";
}

function detectInformationDensity(caption: string, facts: ExperienceFact[]): InformationDensityId {
  const mentioned = facts.filter((fact) => fact.markers.some((marker) => marker && caption.includes(marker))).length;
  if (mentioned <= 2) return "sparse";
  if (mentioned >= 5) return "dense";
  return "medium";
}

function narrativePathsFor(
  focus: ContentFocusId,
  facts: ExperienceFact[],
  context: CoverTitleContext,
): NarrativePathId[] {
  const hasDish = selectedDishNames(context).length > 0 || facts.some((fact) => fact.kind === "food");
  const hasMall = facts.some((fact) => fact.id === "mall-stop" || fact.id === "mall-chain");
  const hasExperience = facts.some((fact) =>
    ["handsome-owner", "friendly-owner", "comfortable", "good-service", "spacious", "renovated"].includes(fact.id),
  );
  const hasConvenience = facts.some((fact) => ["alipay", "chinese-menu", "mall-chain"].includes(fact.id));
  const hasNote = Boolean(context.diningNote?.trim());
  const paths: NarrativePathId[] = [];
  if (hasDish) paths.push("favorite-dish", "concrete-detail", "result-then-reason", "dish-to-dish");
  if (hasExperience) paths.push("dining-feel", "atmosphere-to-food");
  if (hasMall) paths.push("scene");
  if (hasConvenience || hasMall) paths.push("convenience-to-food");
  if (hasNote) paths.push("customer-note");
  paths.push("fact-end-no-summary");
  const preferred: NarrativePathId[] =
    focus === "FOOD" || focus === "SIGNATURE_DISH"
      ? ["favorite-dish", "concrete-detail", "result-then-reason", "dish-to-dish"]
      : focus === "EXPERIENCE"
        ? ["dining-feel", "atmosphere-to-food", "concrete-detail", "customer-note"]
        : focus === "CONVENIENCE"
          ? ["convenience-to-food", "scene", "result-then-reason"]
          : focus === "SHOPPING"
            ? ["scene", "convenience-to-food", "favorite-dish"]
            : ["customer-note", "dining-feel", "favorite-dish", "fact-end-no-summary"];
  return [...new Set([...preferred.filter((item) => paths.includes(item)), ...paths])];
}

function openingStyleForPath(path: NarrativePathId): OpeningStyleId {
  if (path === "scene") return "shopping-first";
  if (path === "dining-feel" || path === "atmosphere-to-food") return "experience-first";
  if (path === "convenience-to-food") return "convenience-first";
  if (path === "customer-note") return "experience-first";
  return "dish-first";
}

function detectOpening(caption: string) {
  const story = storyCaptionText(caption).replace(/[\p{Extended_Pictographic}]/gu, "");
  return story.slice(0, OPENING_WINDOW);
}

function factOrder(caption: string, facts: ExperienceFact[]) {
  const hits: string[] = [];
  for (const fact of facts) {
    const at = fact.markers.reduce((min, marker) => {
      const index = marker ? caption.indexOf(marker) : -1;
      return index >= 0 && (min < 0 || index < min) ? index : min;
    }, -1);
    if (at >= 0) hits.push(`${at}:${fact.id}`);
  }
  return hits.sort().map((item) => item.split(":")[1]);
}

function factPriorityForFocus(
  focus: ContentFocusId,
  facts: ExperienceFact[],
  dishes: string[],
  seed: number,
): string[] {
  const has = (id: string) => facts.some((fact) => fact.id === id);
  void seed;
  switch (focus) {
    case "FOOD":
      return [...dishes, ...["featured-dish", "authentic-taste", "variety", "comfortable"].filter(has)];
    case "SIGNATURE_DISH":
      return [...dishes.slice(0, 1), "featured-dish", ...["authentic-taste", "good-service"].filter(has)];
    case "CONVENIENCE":
      return [...["chinese-menu", "alipay", "mall-chain"].filter(has), ...dishes.slice(0, 1)];
    case "EXPERIENCE":
      return [
        ...["handsome-owner", "friendly-owner", "comfortable", "spacious", "good-service", "renovated"].filter(has),
        ...dishes.slice(0, 1),
      ];
    case "FIRST_VISIT":
      return ["first-visit", ...["handsome-owner", "good-service", "comfortable"].filter(has), ...dishes.slice(0, 2)];
    case "SHOPPING":
      return [...["mall-stop", "mall-chain", "alipay", "chinese-menu"].filter(has), ...dishes.slice(0, 1)];
    default:
      return facts.map((fact) => fact.id);
  }
}

export function planGenerationVariation(input: {
  context?: CoverTitleContext;
  variantIndex?: number;
  previousCaption?: string;
  previousCoverTitle?: string;
  previousTitles?: string[];
  previousMemories?: GenerationMemory[];
}): GenerationVariationPlan {
  const context = input.context ?? {};
  const facts = workingFacts(context);
  const focuses = availableContentFocuses(context, facts);
  const seed = input.variantIndex ?? 0;
  const memories = (input.previousMemories ?? []).slice(-3);
  const previousCaption = input.previousCaption ?? "";
  const usedFocuses = new Set(
    [
      ...memories.map((item) => item.contentFocus),
      previousCaption ? detectContentFocus(previousCaption, facts) : undefined,
    ].filter((item): item is ContentFocusId => Boolean(item)),
  );
  const usedOpenings = new Set(memories.map((item) => item.openingStyle));
  const usedPaths = new Set(memories.map((item) => item.openingPattern).filter(Boolean));
  const usedFirstSentences = new Set(memories.map((item) => item.firstSentencePattern).filter(Boolean));
  const usedDishEntries = new Set(memories.map((item) => item.dishEntryPattern).filter(Boolean));
  const usedEndings = new Set(memories.map((item) => item.endingPattern).filter(Boolean));
  const usedRhythms = new Set(memories.map((item) => item.sentenceRhythm).filter(Boolean));
  const usedDensities = new Set(memories.map((item) => item.informationDensity).filter(Boolean));
  const usedLengths = new Set(memories.map((item) => item.lengthLevel));
  const usedPriorities = new Set(memories.map((item) => item.informationPriority.join(">")));
  const usedDishOrders = new Set(memories.map((item) => item.dishOrder.join(">")));

  const freshFocuses = focuses.filter((item) => !usedFocuses.has(item));
  const focusPool = freshFocuses.length > 0 ? freshFocuses : focuses.filter((item) => item !== memories.at(-1)?.contentFocus);
  const contentFocus = pickRotated(focusPool.length ? focusPool : focuses, seed + 3) ?? focuses[0] ?? "EXPERIENCE";

  const dishes = selectedDishNames(context);
  const lockedPrimary = buildEvidenceMap(context).primaryContent;
  let dishOrder = dishes.slice();
  if (lockedPrimary && dishOrder.includes(lockedPrimary)) {
    dishOrder = [lockedPrimary, ...dishOrder.filter((item) => item !== lockedPrimary)];
  }
  if (dishOrder.length > 1) {
    const hero = lockedPrimary && dishOrder.includes(lockedPrimary) ? lockedPrimary : "";
    const rest = dishOrder.filter((item) => item !== hero);
    const rotatedRest = rest.length > 1
      ? [...rest.slice(seed % rest.length), ...rest.slice(0, seed % rest.length)]
      : rest;
    const nextRest = usedDishOrders.has([hero, ...rotatedRest].filter(Boolean).join(">")) ? [...rest].reverse() : rotatedRest;
    dishOrder = hero ? [hero, ...nextRest] : nextRest;
  }

  const noteDishes = collectFullDishNames({ sourceTexts: [positiveNoteText(context.diningNote ?? "")] });
  const noteLed = [
    ...dishOrder.filter((dish) => noteDishes.includes(dish)),
    ...facts.filter((fact) => fact.source === "note").map((fact) => fact.id),
  ];
  let informationPriority = [...new Set([...noteLed, ...factPriorityForFocus(contentFocus, facts, dishOrder, seed)])]
    .filter((item) => Boolean(resolveFactId(item, facts)));
  if (usedPriorities.has(informationPriority.join(">")) && informationPriority.length > 1) {
    informationPriority = [...informationPriority.slice(1), informationPriority[0]!];
  }
  const selectedFactIds = [...new Set(informationPriority.map((item) => resolveFactId(item, facts)).filter((id): id is string => Boolean(id)))]
    .slice(0, contentFocus === "SIGNATURE_DISH" ? 3 : 5);

  const pathPool = narrativePathsFor(contentFocus, facts, context).filter((item) => !usedPaths.has(item));
  const openingPattern =
    pickRotated(pathPool.length ? pathPool : narrativePathsFor(contentFocus, facts, context), seed + 7) ??
    "favorite-dish";
  const openingStyle =
    pickRotated(
      OPENING_STYLES.filter((item) => !usedOpenings.has(item) && item === openingStyleForPath(openingPattern)),
      seed,
    ) ?? openingStyleForPath(openingPattern);
  let dishEntryPattern =
    pickRotated(
      DISH_ENTRY_PATTERNS.filter((item) => !usedDishEntries.has(item)),
      seed + 19,
    ) ??
    pickRotated(DISH_ENTRY_PATTERNS, seed + 19) ??
    "direct-describe";
  if (dishEntryPattern === "among-dishes" && dishOrder.length < 2) {
    dishEntryPattern =
      pickRotated(
        DISH_ENTRY_PATTERNS.filter((item) => item !== "among-dishes" && !usedDishEntries.has(item)),
        seed + 20,
      ) ?? "direct-describe";
  }
  const endingPattern =
    pickRotated(
      ENDING_PATTERNS.filter((item) => !usedEndings.has(item)),
      seed + 23,
    ) ??
    pickRotated(ENDING_PATTERNS, seed + 23) ??
    "no-summary";
  const sentenceRhythm =
    pickRotated(
      SENTENCE_RHYTHMS.filter((item) => !usedRhythms.has(item)),
      seed + 29,
    ) ??
    pickRotated(SENTENCE_RHYTHMS, seed + 29) ??
    "mixed";
  const informationDensity =
    pickRotated(
      INFORMATION_DENSITIES.filter((item) => !usedDensities.has(item)),
      seed + 31,
    ) ??
    pickRotated(INFORMATION_DENSITIES, seed + 31) ??
    "medium";
  const firstSentencePatternId = `${openingPattern}:${openingStyle}`;
  void usedFirstSentences;

  const bands = allowedLengthBands(evidenceRichness(context));
  const previousBand = memories.at(-1)?.lengthLevel ?? (previousCaption ? detectLengthBand(previousCaption) : undefined);
  const lengthBand =
    pickRotated(bands.filter((item) => !usedLengths.has(item) && item !== previousBand), seed + 13) ??
    pickRotated(bands, seed + 13, previousBand) ??
    bands[0];
  const range = LENGTH_BAND_RANGE[lengthBand];
  const structureType = STRUCTURE_COPY[contentFocus].split("—")[1]?.trim().split(".")[0] ?? contentFocus;
  const coverPool = focuses.filter((item) => item !== contentFocus);
  const coverFocusId = pickRotated(coverPool.length ? coverPool : focuses, seed + 11) ?? contentFocus;
  const titleFocuses: [ContentFocusId, ContentFocusId, ContentFocusId] = [
    contentFocus,
    pickRotated(focuses.filter((item) => item !== contentFocus), seed + 5) ?? contentFocus,
    pickRotated(focuses.filter((item) => item !== contentFocus && item !== coverFocusId), seed + 9) ?? coverFocusId,
  ];
  const memory: GenerationMemory = {
    contentFocus,
    openingStyle,
    openingPattern,
    firstSentencePattern: firstSentencePatternId,
    informationPriority,
    informationOrder: informationPriority,
    dishOrder,
    dishEntryPattern,
    sentenceRhythm,
    endingPattern,
    informationDensity,
    structureType,
    lengthLevel: lengthBand,
  };

  return {
    contentFocus,
    openingStyle,
    openingPattern,
    firstSentencePattern: firstSentencePatternId,
    informationPriority,
    selectedFactIds,
    dishOrder,
    dishEntryPattern,
    sentenceRhythm,
    endingPattern,
    informationDensity,
    structureType,
    structureId: FOCUS_TO_STRUCTURE[contentFocus],
    lengthBand,
    lengthMin: range.min,
    lengthMax: range.max,
    focusId: contentFocus,
    coverFocusId,
    titleFocuses,
    memory,
  };
}

export function formatGenerationVariationStaticRules() {
  return `THIS ROUND is a new draft, not a synonym swap. Follow NATURAL TELLING and SAFETY.
Do not glue keywords: BAD 就是食材新鲜度感觉提升空间. GOOD 感觉食材的新鲜度还有一点提升空间.
Do not add 提升空间 unless they wrote it. If they did not name companions, use 这次来吃 / 这顿吃下来.`;
}

export function formatGenerationVariationInstance(plan: GenerationVariationPlan, memories: GenerationMemory[] = []) {
  const memoryBlock = memories.length
    ? `RECENT GENERATION MEMORY (do not reuse these contentFocus / openingPattern / firstSentencePattern / informationOrder / dishEntryPattern / endingPattern / sentenceRhythm / informationDensity / lengthLevel):
${memories
  .map(
    (item, index) =>
      `Generation ${index + 1}: contentFocus=${item.contentFocus}; openingPattern=${item.openingPattern || item.openingStyle}; firstSentencePattern=${item.firstSentencePattern || "none"}; informationOrder=${(item.informationOrder ?? item.informationPriority).join(" → ") || "none"}; dishEntryPattern=${item.dishEntryPattern || "none"}; endingPattern=${item.endingPattern || "none"}; sentenceRhythm=${item.sentenceRhythm || "none"}; informationDensity=${item.informationDensity || "none"}; lengthLevel=${item.lengthLevel}`,
  )
  .join("\n")}

`
    : "";
  return `${memoryBlock}Apply THIS ROUND INDEPENDENT DRAFT from the system prompt.

THIS ROUND CONTENT FOCUS: ${plan.contentFocus} — ${FOCUS_COPY[plan.contentFocus]}
Content focus chooses what else to include. It does not replace the customer's reason for coming.
${STRUCTURE_COPY[plan.contentFocus]}
THIS ROUND NARRATIVE PATH: ${plan.openingPattern}. Change the path from the last 3. Do not force odd syntax.
THIS ROUND OPENING: ${plan.openingStyle}. First sentence must not reuse 这次最想推荐的是 / 这次来Baan Ying / 第一次来到 ${mallText().name} if those appeared recently.
THIS ROUND DISH ENTRY: ${plan.dishEntryPattern} may shape ONE dish. Other dishes, if real, share one different sentence. Never repeat 是我这次还会想再点的一道, 很好吃, or 吃起来 once per dish.
THIS ROUND ENDING: ${plan.endingPattern}. Do not add a summary just to finish.
THIS ROUND RHYTHM / DENSITY: ${plan.sentenceRhythm} / ${plan.informationDensity}
THIS ROUND INFORMATION PRIORITY (describe these 2–5 only; skip the rest): ${plan.informationPriority.join(" → ") || "none"}
THIS ROUND DISH ORDER: ${plan.dishOrder.join(" → ") || "none"}
THIS ROUND LENGTH: do not exceed ${plan.lengthMax} Chinese characters. At least 3 sentences. Ordinary visits 3–6 sentences; rich visits at most 8. Prefer the shorter end of ${plan.lengthBand}. Do not invent a sentence to fill the band.
THIS ROUND TITLE ANGLES: Title 1 = ${plan.titleFocuses[0]}; Title 2 = ${plan.titleFocuses[1]}; Title 3 = ${plan.titleFocuses[2]}. Titles also need different openings and structures, not the same shell with new adjectives.
THIS ROUND COVER: mainTitle from ${plan.coverFocusId}; subTitle from a DIFFERENT real point.
If the customer gave little evidence, stay in a shorter allowed band — never invent to hit Long / Extended.`;
}

export function formatGenerationVariationRules(plan: GenerationVariationPlan, memories: GenerationMemory[] = []) {
  return `${formatGenerationVariationStaticRules()}

${formatGenerationVariationInstance(plan, memories)}`;
}

function factDescribed(text: string, fact: ExperienceFact) {
  if (MENTION_ONLY.some((pattern) => pattern.test(text.trim()))) return false;
  const hay = text.replace(/\s+/g, "");
  if (!fact.markers.some((marker) => marker && hay.includes(marker))) return false;
  return (
    hay.length >= 12 ||
    /很|比较|不会|方便|舒服|热情|压力|风味|正宗|轻松|挤|局促/.test(hay)
  );
}

function traitForDish(facts: ExperienceFact[], dish: string) {
  if (!dish) return "";
  const fact = facts.find((item) => item.markers.some((marker) => marker === dish));
  if (!fact?.captionLine.includes(dish)) return "";
  return fact.captionLine
    .replace(dish, "")
    .replace(/，吃起来很有记忆点。?|很好吃，吃完还想再点。?|[。！？!?]/g, "")
    .trim();
}

function dishLineFor(
  name: string,
  detail: string,
  pattern: DishEntryPatternId,
) {
  const trait = detail.replace(/^[，,、\s]+/, "");
  switch (pattern) {
    case "among-dishes":
      return trait ? `点的几道里面，我比较喜欢${name}，${trait}。` : `点的几道里面，我比较喜欢${name}。`;
    case "if-only-one":
      return `如果只选一道，我会选${name}。`;
    case "memory-point":
      return trait ? `${name}这次真的有记住我，${trait}。` : `${name}这次真的有记住我。`;
    case "would-reorder": {
      const clean = trait.replace(/[。！？!?]+$/g, "").trim();
      if (!clean) return `${name}这次还会想再点。`;
      if (/还会想再点|还会点/.test(clean)) return `${name}${clean}。`;
      return `${name}${clean}，这次还会想再点。`;
    }
    case "specific-trait":
      return trait ? `${name}的${trait}比较明显。` : `${name}吃起来比较有记忆点。`;
    default:
      return trait ? `${name}${trait}。` : `${name}这次还蛮喜欢的。`;
  }
}

function descriptionFor(
  fact: ExperienceFact,
  context: CoverTitleContext,
  seed: number,
  plan?: GenerationVariationPlan,
) {
  const variants = [...(FACT_DESCRIPTIONS[fact.id] ?? [])];
  if ((fact.id === "featured-dish" || fact.id.startsWith("dish:")) && fact.markers[0]) {
    const name = fact.markers[0];
    const detail = fact.captionLine.includes(name)
      ? fact.captionLine.replace(name, "").replace(/，吃起来很有记忆点。?|很好吃，吃完还想再点。?|。$/g, "").trim()
      : "";
    if (!detail) return "";
    return dishLineFor(name, detail, plan?.dishEntryPattern ?? "direct-describe");
  }
  if (fact.id === "authentic-taste") {
    const evidence = [context.diningNote ?? "", ...(context.enjoyMost ?? []), ...(context.recommendTo ?? [])].join("\n");
    const parts: string[] = [];
    if (/正宗/.test(evidence)) parts.push("味道很正宗");
    if (/熟悉的泰式风味/.test(evidence)) parts.push("吃起来就是很熟悉的泰式风味");
    return parts.length > 0 ? `${parts.join("，")}。` : "";
  }
  if (fact.id === "alipay" && context.customerType === "Tourist") {
    return variants[1] ?? variants[0] ?? fact.captionLine;
  }
  if (fact.id === "chinese-menu" && context.customerType === "Tourist") {
    return "有中文菜单，点菜方便很多。";
  }
  if (variants.length === 0) return fact.captionLine;
  return variants[Math.abs(seed) % variants.length] ?? fact.captionLine;
}

function splitSentences(caption: string) {
  const story = stripGeneratedLocationTime(caption).trim();
  if (!story) return [];
  return story
    .split(/(?<=[。！？!?])/)
    .map((part) => part.trim())
    .filter(Boolean);
}

function joinSentences(sentences: string[]) {
  const seen = new Set<string>();
  return sentences
    .map((sentence) => {
      const trimmed = sentence.trim();
      if (!trimmed) return "";
      return withSentenceEnd(trimmed);
    })
    .filter((sentence) => {
      if (!sentence) return false;
      if (MENTION_ONLY.some((pattern) => pattern.test(sentence))) return false;
      if (/来曼谷当然要安排/.test(sentence)) return false;
      const key = sentence.replace(/[\p{Extended_Pictographic}]/gu, "").slice(0, 10);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .join("");
}

function customerAllowsDowngrade(context: CoverTitleContext) {
  return /提升空间|一般|普通|不够|有点咸|不太/.test(context.diningNote ?? "");
}

export function hasUnnaturalChinese(text: string) {
  const story = stripGeneratedLocationTime(text);
  if (UNNATURAL_STACK.test(story) || AI_STOCK.test(story)) return true;
  return splitSentences(story).some((sentence) => {
    const clean = sentence.replace(/[\p{Extended_Pictographic}📍⏰#]/gu, "").trim();
    if (clean.length < 6) return false;
    if (/[。！？!?，、]/.test(clean) === false && /感觉$|体验$|空间$/.test(clean)) return true;
    return /就是.{2,14}感觉/.test(clean);
  });
}

function polishSentence(sentence: string, context: CoverTitleContext, facts: ExperienceFact[], seed: number) {
  let next = sentence.trim();
  const replacements: Array<[RegExp, string, boolean?]> = [
    [/就是食材新鲜度感觉提升空间/g, "感觉食材的新鲜度还有一点提升空间", true],
    [/食材新鲜度感觉提升空间/g, "感觉食材的新鲜度还有一点提升空间", true],
    [/整体就是服务感觉很好/g, "整体来说，服务还是很不错的"],
    [/其实环境就是很大体验不错/g, "餐厅空间很大，整体环境也比较舒服"],
    [/感觉就是菜品选择丰富/g, "店里菜品选择比较多，点餐不纠结"],
    [/服务热情周到感觉很好/g, "店员服务很热情，整个用餐过程都让人觉得很舒服"],
    [/餐厅面积很大环境很舒服感觉/g, "店里空间很大，坐下来吃饭也比较舒服"],
    [/菜品选择丰富很好吃体验/g, "菜品选择比较多，吃下来味道也不错"],
    [/中文菜单游客方便很多体验/g, "店里有中文菜单，点菜方便很多"],
    [/值得一提的是/g, ""],
    [/不得不说，?/g, ""],
    [/整体而言，?/g, ""],
    [/令人印象深刻的是/g, "比较让我满意的是"],
    [/强烈推荐大家来/g, "如果还没吃过可以来试试"],
  ];
  for (const [pattern, replacement, needsDowngrade] of replacements) {
    if (needsDowngrade && !customerAllowsDowngrade(context)) continue;
    next = next.replace(pattern, replacement);
  }
  if (MENTION_ONLY.some((pattern) => pattern.test(next.replace(/[。！？!?]/g, "。")))) {
    const fact = facts.find((item) => item.markers.some((marker) => marker && next.includes(marker)));
    if (fact) return descriptionFor(fact, context, seed);
  }
  return next.replace(/[^\S\n]{2,}/g, "").trim();
}

function preserveSentiment(caption: string, context: CoverTitleContext) {
  const enjoy = (context.enjoyMost ?? []).join(" ");
  if (/食物味道正宗美味|味道正宗/.test(enjoy) && /提升空间/.test(caption) && !customerAllowsDowngrade(context)) {
    return caption.replace(/[^。！？!?]*提升空间[^。！？!?]*/g, "这顿味道很正宗，吃着很满足");
  }
  if (customerAllowsDowngrade(context) && /食材/.test(context.diningNote ?? "") && /非常新鲜|很新鲜/.test(caption)) {
    return caption.replace(/[^。！？!?]*很(非常)?新鲜[^。！？!?]*/g, "感觉食材的新鲜度还有一点提升空间");
  }
  return caption;
}

function uniqueFacts(facts: ExperienceFact[]) {
  const next: ExperienceFact[] = [];
  for (const fact of facts) {
    if (!next.some((item) => item.id === fact.id)) next.push(fact);
  }
  return next;
}

function structureFactOrder(facts: ExperienceFact[], plan: GenerationVariationPlan) {
  const selected = plan.selectedFactIds
    .map((id) => facts.find((fact) => fact.id === id))
    .filter((fact): fact is ExperienceFact => Boolean(fact));
  if (selected.length > 0) return uniqueFacts(selected);
  return uniqueFacts(facts).slice(0, 3);
}

function targetFactCount(plan: GenerationVariationPlan, available: number) {
  const wanted =
    plan.lengthBand === "short" ? 3 : plan.lengthBand === "medium" ? 4 : plan.lengthBand === "long" ? 5 : 6;
  return Math.max(1, Math.min(available, wanted));
}

function pickUnusedLine(options: string[], seed: number, used: string[] = []) {
  const fresh = options.filter((item) => !used.includes(firstSentencePattern(item)));
  const pool = fresh.length > 0 ? fresh : options;
  return pool[Math.abs(seed) % pool.length] ?? options[0] ?? "";
}

function currentMall(context: CoverTitleContext) {
  return selectedCoverLocation(context.branch) || mallText().name;
}

function openingFor(
  plan: GenerationVariationPlan,
  context: CoverTitleContext,
  facts: ExperienceFact[],
  seed: number,
) {
  const firstVisit = facts.some((fact) => fact.id === "first-visit");
  const dish = plan.dishOrder[0] || facts.find((fact) => fact.id === "featured-dish")?.markers[0] || "";
  const hasOwner = facts.some((fact) => fact.id === "handsome-owner" || fact.id === "friendly-owner");
  const tourist = context.customerType === "Tourist";
  const used = [plan.firstSentencePattern];
  const mall = currentMall(context);
  switch (plan.openingPattern) {
    case "favorite-dish":
    case "concrete-detail":
    case "result-then-reason":
    case "dish-to-dish":
      return dish
        ? pickUnusedLine(
            [
              dishLineFor(dish, traitForDish(facts, dish), plan.dishEntryPattern),
              traitForDish(facts, dish)
                ? `${dish}${traitForDish(facts, dish)}。`
                : `${dish}这次还蛮有记忆点。`,
            ],
            seed,
            used,
          )
        : "这顿比较想说的还是吃的。";
    case "scene":
      return facts.some((fact) => fact.id === "mall-stop")
        ? pickUnusedLine(
            [
              `在${mall}逛了一圈，想找一家泰餐吃饭，最后选了Baan Ying。`,
              `刚好在${mall}，想吃泰餐的时候就来了Baan Ying。`,
            ],
            seed,
            used,
          )
        : `刚好在${mall}的Baan Ying，想找一家泰餐吃饭。`;
    case "dining-feel":
    case "atmosphere-to-food":
      if (!hasOwner && !facts.some((fact) => fact.id === "comfortable" && fact.source !== "tag")) {
        return dish ? dishLineFor(dish, traitForDish(facts, dish), plan.dishEntryPattern) : "这顿有几个点印象比较深。";
      }
      return pickUnusedLine(
        hasOwner
          ? ["老板很帅这一点很难不注意到。", "这顿比较让我记得住的，是用餐时的感觉。", "店里坐着比较放松。"]
          : ["店里坐着比较放松。", "这顿比较让我记得住的，是用餐时的感觉。"],
        seed,
        used,
      );
    case "convenience-to-food":
      if (facts.some((fact) => fact.id === "mall-stop" || fact.id === "mall-chain")) {
        return `刚好在${mall}的Baan Ying，想吃泰餐的时候也比较方便。`;
      }
      return tourist ? "来曼谷吃饭，方便程度对我来说还蛮重要的。" : "这顿比较让我省心的，是吃饭本身很方便。";
    case "customer-note":
      if (hasOwner) return "还有一个很容易让人记住的小细节，就是老板很帅。";
      if (dish) return dishLineFor(dish, traitForDish(facts, dish), plan.dishEntryPattern);
      if (firstVisit) return "第一次来尝试Baan Ying，没有想太多。";
      return "这顿有几个点印象比较深。";
    case "fact-end-no-summary":
    default:
      if (dish) return dishLineFor(dish, traitForDish(facts, dish), plan.dishEntryPattern);
      if (plan.openingStyle === "first-visit-first" && firstVisit) {
        return "第一次来尝试Baan Ying，没有想太多。";
      }
      if (plan.openingStyle === "owner-first" && hasOwner) {
        return "还有一个很容易让人记住的小细节，就是老板很帅。";
      }
      return "这顿有几个点印象比较深。";
  }
}

function rebuildCaption(
  context: CoverTitleContext,
  facts: ExperienceFact[],
  plan: GenerationVariationPlan,
  seed: number,
) {
  const ordered = structureFactOrder(facts, plan);
  const unique: ExperienceFact[] = [];
  for (const fact of ordered) {
    if (!unique.some((item) => item.id === fact.id)) unique.push(fact);
  }
  const chosen = unique.slice(0, targetFactCount(plan, unique.length));
  const sentences = [openingFor(plan, context, facts, seed)];
  for (const [index, fact] of chosen.entries()) {
    const opening = sentences[0] ?? "";
    const dishName = fact.markers[0] ?? "";
    const dishExtra = fact.captionLine.replace(dishName, "").replace(/[。，\s]/g, "");
    const dishAlreadyTold =
      (fact.id === "featured-dish" || fact.id.startsWith("dish:")) &&
      Boolean(dishName) &&
      opening.includes(dishName) &&
      (dishExtra.length < 2 || opening.includes(dishExtra.slice(0, 2)));
    const alreadyOpened =
      (fact.id === "first-visit" && /第一次/.test(opening)) ||
      (fact.id === "handsome-owner" && /老板/.test(opening)) ||
      dishAlreadyTold;
    if (alreadyOpened) continue;
    const line = descriptionFor(fact, context, seed + index, plan);
    if (line && !sentences.some((sentence) => sentence.includes(line.slice(0, 6)))) sentences.push(line);
  }
  const lastDish = plan.dishOrder[0] || "";
  if (plan.endingPattern === "scene" && facts.some((fact) => fact.id === "mall-chain" || fact.id === "mall-stop")) {
    const mall = currentMall(context);
    if (!sentences.some((sentence) => new RegExp(`${mall.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}|商场|baan\\s*ying`, "i").test(sentence))) {
      sentences.push(`刚好在${mall}的Baan Ying，想吃泰餐的时候也比较方便。`);
    }
  } else if (plan.endingPattern === "personal-judgment" && lastDish) {
    if (!sentences.some((sentence) => sentence.includes(lastDish))) {
      sentences.push(`${lastDish}这次还记得住。`);
    }
  } else if (plan.endingPattern === "feeling" && facts.some((fact) => fact.id === "comfortable" && fact.source !== "tag")) {
    if (!/放松|舒服/.test(sentences.at(-1) ?? "")) {
      sentences.push("店里坐着还挺放松的。");
    }
  }
  return joinSentences(sentences);
}

/**
 * 就在X上班 is already told by 上班就在附近: one comma clause holds every word of the note clause besides the
 * place name. Words split across clauses, or under three characters left (从X出来 → 出来), do not count.
 */
function placeClauseTold(caption: string, fact: ExperienceFact, context: CoverTitleContext) {
  if (fact.id !== "customer-words") return false;
  const mall = mallText(context.branch);
  const names = [mall.chinese, mall.chineseStem, mall.chineseShort]
    .filter(Boolean)
    .map((name) => name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  const place = new RegExp([mall.spaced, "baan\\s*ying", ...names].join("|"), "gi");
  const clause = fact.captionLine.replace(/[。！？!?]+$/, "");
  if (clause.replace(place, "") === clause) return false;
  const pieces = clause
    .split(place)
    .map((piece) => piece.trim())
    .filter((piece) => piece.length >= 2);
  if (pieces.join("").length < 3) return false;
  return splitSentences(caption)
    .flatMap((sentence) => sentence.split(/[，,；;]/))
    .some((part) => pieces.every((piece) => part.includes(piece)));
}

/** 吃了两碗米饭 adds nothing after 一不小心就吃了两碗: every clause already has most of its words, in one run, in the caption. */
function mostlyTold(caption: string, line: string) {
  const plain = (text: string) => text.replace(/[^\p{Script=Han}A-Za-z0-9]/gu, "");
  const told = plain(caption);
  const clauses = line.split(/[，,；;。！？!?]/u).map(plain).filter(Boolean);
  return (
    clauses.length > 0 &&
    clauses.every((clause) => {
      const run = Math.max(4, Math.ceil(clause.length * 0.6));
      if (clause.length < run) return told.includes(clause);
      return Array.from({ length: clause.length - run + 1 }, (_, at) => clause.slice(at, at + run)).some((part) => told.includes(part));
    })
  );
}

/** 太下饭了 and 很下饭 are the same point. A filler line that only changes the degree word is not added. */
function saidAlready(caption: string, line: string, context: CoverTitleContext) {
  const bare = (text: string) => text.replace(/真的|特别|非常|挺|很|太|超|了|[^\p{Script=Han}A-Za-z0-9]/gu, "");
  const dish = selectedDishNames(context).find((name) => line.includes(name)) ?? "";
  if (!dish) return mostlyTold(caption, line);
  if (!caption.includes(dish)) return false;
  const point = bare(line.replace(dish, ""));
  return point.length >= 2 && bare(caption).includes(point);
}

function dishesAlreadyTold(caption: string, context: CoverTitleContext) {
  const names = selectedDishNames(context);
  return names.length > 0 && names.every((name) => caption.includes(name));
}

/** One visit has one favourite. Once the caption names it, an added dish line gives its detail and does not claim to be the pick. */
function planForAddedLines(caption: string, plan: GenerationVariationPlan): GenerationVariationPlan {
  return /最(?:喜欢|中意|爱|想|开心|惊喜)|比较喜欢|只选一道/.test(caption) ? { ...plan, dishEntryPattern: "direct-describe" } : plan;
}

function expandMentionOnly(
  caption: string,
  context: CoverTitleContext,
  facts: ExperienceFact[],
  plan: GenerationVariationPlan,
  seed: number,
) {
  const sentences = splitSentences(caption).map((sentence, index) =>
    polishSentence(sentence, context, facts, seed + index),
  );
  if (dishesAlreadyTold(caption, context)) return joinSentences(sentences);
  const used = new Set(
    facts
      .filter(
        (fact) =>
          sentences.some((sentence) => factDescribed(sentence, fact)) || placeClauseTold(caption, fact, context),
      )
      .map((fact) => fact.id),
  );
  const needed = targetFactCount(plan, facts.length);
  const extras = structureFactOrder(facts, plan).filter((fact) => !used.has(fact.id));
  for (const fact of extras) {
    if (used.size >= needed) break;
    const line = descriptionFor(fact, context, seed + used.size, planForAddedLines(sentences.join(""), plan));
    if (!saidAlready(sentences.join(""), line, context)) sentences.push(line);
    used.add(fact.id);
  }
  return joinSentences(sentences);
}

function trimToBand(caption: string, plan: GenerationVariationPlan) {
  if (storyHanCount(caption) <= plan.lengthMax) return caption;
  const sentences = splitSentences(caption);
  while (sentences.length > 3 && storyHanCount(joinSentences(sentences)) > plan.lengthMax) {
    sentences.pop();
  }
  return joinSentences(sentences);
}

function expandToBand(
  caption: string,
  context: CoverTitleContext,
  facts: ExperienceFact[],
  plan: GenerationVariationPlan,
  seed: number,
) {
  if (dishesAlreadyTold(caption, context)) return caption;
  let next = caption;
  if (storyHanCount(next) >= plan.lengthMin) return next;
  for (const [index, fact] of structureFactOrder(facts, plan).entries()) {
    if (storyHanCount(next) >= plan.lengthMin) break;
    if (fact.markers.some((marker) => marker && next.includes(marker)) || placeClauseTold(next, fact, context)) continue;
    const line = descriptionFor(fact, context, seed + index, planForAddedLines(next, plan));
    if (!saidAlready(next, line, context)) next = joinSentences([...splitSentences(next), line]);
  }
  return joinSentences(splitSentences(next));
}

function jaccardBigrams(a: string, b: string) {
  const grams = (text: string) => {
    const clean = storyCaptionText(text).replace(/[\p{Extended_Pictographic}]/gu, "");
    const set = new Set<string>();
    for (let index = 0; index < clean.length - 1; index += 1) set.add(clean.slice(index, index + 2));
    return set;
  };
  const left = grams(a);
  const right = grams(b);
  if (left.size === 0 || right.size === 0) return 0;
  let overlap = 0;
  for (const item of left) if (right.has(item)) overlap += 1;
  return overlap / (left.size + right.size - overlap);
}

export function isCaptionTooSimilar(current: string, previous: string, facts: ExperienceFact[] = []) {
  if (!previous.trim() || !current.trim()) return false;
  const currentStory = stripGeneratedLocationTime(current);
  const previousStory = stripGeneratedLocationTime(previous);
  if (detectOpening(currentStory) === detectOpening(previousStory)) return true;
  if (Math.abs(storyHanCount(currentStory) - storyHanCount(previousStory)) < 12) {
    if (jaccardBigrams(currentStory, previousStory) >= 0.62) return true;
  }
  const currentOrder = factOrder(currentStory, facts).join(">");
  const previousOrder = factOrder(previousStory, facts).join(">");
  if (currentOrder && currentOrder === previousOrder && jaccardBigrams(currentStory, previousStory) >= 0.5) {
    return true;
  }
  return jaccardBigrams(currentStory, previousStory) >= 0.72;
}

function titleCore(title: string) {
  return title
    .replace(/[\p{Extended_Pictographic}]/gu, "")
    .replace(new RegExp(mallText().name, "g"), "")
    .replace(/曼谷(美食推荐|美食攻略|吃什么|探店|泰餐|泰菜|餐厅|吃饭|美食)/g, "")
    .replace(/[，。！？、：:｜|\s]/g, "");
}

function meaningCore(title: string) {
  return titleCore(title).replace(/店员|服务员|这家|真的|挺|很|超|特别|比较/g, "");
}

/** Same core, or the same words with only a short synonym trimmed. A shared topic is not a duplicate. */
function titlesAreNearDuplicates(titles: string[]) {
  const cores = titles.map(meaningCore);
  if (cores.some((core) => core.length < 2)) return false;
  const shortest = [...cores].sort((a, b) => a.length - b.length)[0] ?? "";
  if (shortest.length < 2) return false;
  return cores.every((core) => core === shortest || core.includes(shortest));
}

export function titlesLackVariation(titles: string[]) {
  if (titles.length < 3) return true;
  const cores = titles.map(titleCore);
  if (cores[0] && cores.every((core) => core === cores[0])) return true;
  return titlesAreNearDuplicates(titles);
}

function faithfulDishTitle(fact: ExperienceFact) {
  if (!fact.id.startsWith("dish:") && fact.id !== "featured-dish") return "";
  const name = fact.markers[0] ?? "";
  const line = fact.captionLine.replace(/，吃起来很有记忆点。?|很好吃，吃完还想再点。?|[。！？]/g, "").trim();
  if (!name || !line.includes(name)) return "";
  if (/很满足|很香|甜丝丝|甜而不腻/.test(line)) return "";
  return line;
}

export function coverTooSimilar(currentTitle: string, currentSub: string, previousCover = "") {
  if (!previousCover.trim()) return false;
  const previousMain = previousCover.split("/")[0]?.trim() ?? "";
  const previousSub = previousCover.split("/")[1]?.trim() ?? "";
  if (previousMain && currentTitle.replace(/\s+/g, "") === previousMain.replace(/\s+/g, "")) return true;
  if (previousSub && currentSub && jaccardBigrams(currentSub, previousSub) >= 0.8) return true;
  return false;
}

function rotateTitles(titles: [string, string, string], facts: ExperienceFact[]) {
  if (!titlesLackVariation(titles) || facts.length === 0) return titles;
  const options = facts.map(faithfulDishTitle).filter(Boolean);
  if (options.length === 0) return titles;
  const next: [string, string, string] = [titles[0], titles[1], titles[2]];
  const used = new Set<string>([titleCore(next[0])]);
  for (let index = 1; index < next.length; index += 1) {
    const hook = options.find((item) => item && !used.has(titleCore(item)) && !next.includes(item));
    if (!hook) continue;
    used.add(titleCore(hook));
    const keepFlag = next[index].trimStart().startsWith("🇹🇭");
    next[index] = `${keepFlag ? "🇹🇭" : ""}${hook}`;
  }
  return next;
}

function rotateCover(
  coverTitle: string,
  coverSubtitle: string,
  previousCover: string,
  facts: ExperienceFact[],
) {
  if (!coverTooSimilar(coverTitle, coverSubtitle, previousCover) || facts.length < 2) {
    return { coverTitle, coverSubtitle };
  }
  const alt = facts.find((fact) => !fact.markers.some((marker) => marker && coverTitle.includes(marker)));
  if (!alt) return { coverTitle, coverSubtitle };
  return {
    coverTitle: coverTitle,
    coverSubtitle: alt.coverSubs[0] ?? coverSubtitle,
  };
}

export function evaluateGenerationVariation(input: {
  titles: [string, string, string];
  caption: string;
  coverTitle: string;
  coverSubtitle: string;
  plan: GenerationVariationPlan;
  context?: CoverTitleContext;
  previousCaption?: string;
  previousCoverTitle?: string;
}) {
  const context = input.context ?? {};
  const facts = workingFacts(context);
  const caption = stripGeneratedLocationTime(input.caption);
  const reasons: string[] = [];
  if (input.previousCaption && isCaptionTooSimilar(caption, input.previousCaption, facts)) {
    reasons.push("caption-similar");
  }
  if (titlesLackVariation(input.titles)) reasons.push("title-similar");
  if (coverTooSimilar(input.coverTitle, input.coverSubtitle, input.previousCoverTitle)) {
    reasons.push("cover-similar");
  }
  if (hasUnnaturalChinese(caption)) reasons.push("unnatural");
  const planned = input.plan.selectedFactIds.length
    ? facts.filter((fact) => input.plan.selectedFactIds.includes(fact.id))
    : facts.slice(0, 3);
  const covered = planned.filter((fact) => splitSentences(caption).some((sentence) => factDescribed(sentence, fact)));
  if (planned.length >= 2 && covered.length < 1) reasons.push("thin-coverage");
  if (input.previousCaption) {
    if (openingFamily(caption) === openingFamily(input.previousCaption)) reasons.push("same-opening-family");
    if (firstSentencePattern(caption) === firstSentencePattern(input.previousCaption)) {
      reasons.push("same-first-sentence");
    }
    if (HIGH_FREQ_TEMPLATE.test(caption) && HIGH_FREQ_TEMPLATE.test(input.previousCaption)) {
      reasons.push("template-core");
    }
    if (detectContentFocus(caption, facts) === detectContentFocus(input.previousCaption, facts)) {
      reasons.push("same-focus");
    }
    const currentOrder = factOrder(caption, facts).join(">");
    const previousOrder = factOrder(input.previousCaption, facts).join(">");
    if (currentOrder && currentOrder === previousOrder) reasons.push("same-info-order");
    if (
      currentOrder &&
      currentOrder === previousOrder &&
      detectDishEntryPattern(caption) === detectDishEntryPattern(input.previousCaption) &&
      detectEndingPattern(caption) === detectEndingPattern(input.previousCaption)
    ) {
      reasons.push("same-structure-combo");
    }
  }
  const han = storyHanCount(caption);
  const richness = evidenceRichness(context);
  if (richness >= 3 && han + 18 < input.plan.lengthMin) reasons.push("too-short");
  if (han > input.plan.lengthMax + 24) reasons.push("too-long");
  return { ok: reasons.length === 0, reasons, facts };
}

export function ensureGenerationVariation(input: {
  titles: [string, string, string];
  caption: string;
  coverTitle: string;
  coverSubtitle: string;
  plan: GenerationVariationPlan;
  context?: CoverTitleContext;
  previousCaption?: string;
  previousCoverTitle?: string;
  previousTitles?: string[];
  previousMemories?: GenerationMemory[];
  variantIndex?: number;
}) {
  const context = input.context ?? {};
  const facts = workingFacts(context);
  const groundedFacts = facts.filter((fact) => fact.source !== "tag");
  const keepCustomerCaption = Boolean(context.diningNote?.trim());
  const seed = input.variantIndex ?? 0;
  let activePlan = input.plan;
  let titles = rotateTitles(input.titles, facts);
  let cover = rotateCover(input.coverTitle, input.coverSubtitle, input.previousCoverTitle ?? "", groundedFacts);
  let caption = stripGeneratedLocationTime(input.caption);
  const original = caption;
  let rebuilt = false;
  const previousCaption = input.previousCaption ?? "";
  const shouldRebuild =
    GENERIC_OPENER.test(caption) ||
    hasUnnaturalChinese(caption) ||
    (Boolean(previousCaption) &&
      (isCaptionTooSimilar(caption, previousCaption, facts) ||
        firstSentencePattern(caption) === firstSentencePattern(previousCaption) ||
        (HIGH_FREQ_TEMPLATE.test(caption) && HIGH_FREQ_TEMPLATE.test(previousCaption)) ||
        (Boolean(factOrder(caption, facts).join(">")) &&
          factOrder(caption, facts).join(">") === factOrder(previousCaption, facts).join(">"))));
  if (shouldRebuild && !keepCustomerCaption) {
    caption = rebuildCaption(context, groundedFacts, input.plan, seed);
    rebuilt = true;
  } else {
    caption = expandMentionOnly(caption, context, groundedFacts, input.plan, seed);
  }
  caption = joinSentences(
    splitSentences(caption).map((sentence, index) => polishSentence(sentence, context, groundedFacts, seed + index)),
  );
  caption = preserveSentiment(caption, context);
  caption = expandToBand(caption, context, groundedFacts, input.plan, seed);
  caption = joinSentences(splitSentences(trimToBand(caption, input.plan)));

  let verdict = evaluateGenerationVariation({
    ...input,
    titles,
    caption,
    coverTitle: cover.coverTitle,
    coverSubtitle: cover.coverSubtitle,
  });

  if (
    input.previousCaption &&
    !keepCustomerCaption &&
    (verdict.reasons.includes("caption-similar") ||
      verdict.reasons.includes("thin-coverage") ||
      verdict.reasons.includes("same-opening-family") ||
      verdict.reasons.includes("same-first-sentence") ||
      verdict.reasons.includes("template-core") ||
      verdict.reasons.includes("same-structure-combo") ||
      verdict.reasons.includes("same-focus") ||
      verdict.reasons.includes("same-info-order"))
  ) {
    caption = rebuildCaption(context, groundedFacts, input.plan, seed + 21);
    rebuilt = true;
    caption = preserveSentiment(caption, context);
    caption = expandToBand(caption, context, groundedFacts, input.plan, seed + 21);
    caption = joinSentences(splitSentences(trimToBand(caption, input.plan)));
    verdict = evaluateGenerationVariation({
      ...input,
      titles,
      caption,
      coverTitle: cover.coverTitle,
      coverSubtitle: cover.coverSubtitle,
    });
  }

  if (Boolean(input.previousCaption) && !keepCustomerCaption && verdict.reasons.includes("caption-similar")) {
    const retryPlan = planGenerationVariation({
      context,
      variantIndex: seed + 17,
      previousCaption: input.previousCaption,
      previousCoverTitle: input.previousCoverTitle,
      previousTitles: input.previousTitles,
      previousMemories: input.previousMemories,
    });
    activePlan = retryPlan;
    caption = rebuildCaption(context, groundedFacts, retryPlan, seed + 99);
    rebuilt = true;
    caption = preserveSentiment(caption, context);
    caption = expandToBand(caption, context, groundedFacts, retryPlan, seed + 99);
    caption = joinSentences(splitSentences(trimToBand(caption, retryPlan)));
    titles = rotateTitles(titles, facts);
    cover = rotateCover(cover.coverTitle, cover.coverSubtitle, input.previousCoverTitle ?? "", groundedFacts);
    verdict = evaluateGenerationVariation({
      ...input,
      plan: retryPlan,
      titles,
      caption,
      coverTitle: cover.coverTitle,
      coverSubtitle: cover.coverSubtitle,
    });
  }

  // The template version leaves out questionnaire tags and can end at 2 sentences. The model's own story is better than that.
  if (rebuilt && splitSentences(caption).length < 3 && splitSentences(original).length >= 3 && original.trim() !== stripGeneratedLocationTime(previousCaption).trim()) {
    caption = original;
    rebuilt = false;
  }

  return {
    titles: [
      neutralizeInventedPartyCopy(titles[0], context),
      neutralizeInventedPartyCopy(titles[1], context),
      neutralizeInventedPartyCopy(titles[2], context),
    ] as [string, string, string],
    caption: neutralizeInventedPartyCopy(
      collapseRepeatedSkeletons(rebuilt ? caption : keepParagraphBreaks(original, caption)),
      context,
    ),
    coverTitle: neutralizeInventedPartyCopy(cover.coverTitle, context),
    coverSubtitle: neutralizeInventedPartyCopy(cover.coverSubtitle, context),
    needsRetry: false,
    reasons: verdict.reasons,
    memory: {
      ...activePlan.memory,
      firstSentencePattern: firstSentencePattern(caption),
      informationOrder: factOrder(caption, facts),
      dishEntryPattern: detectDishEntryPattern(caption),
      sentenceRhythm: detectSentenceRhythm(caption),
      endingPattern: detectEndingPattern(caption),
      informationDensity: detectInformationDensity(caption, facts),
    },
  };
}
