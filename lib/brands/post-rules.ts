import type { BrandConfig } from "@/lib/brands/types";
import {
  closeEmojiEndings,
  countEmojis,
  ensureCaptionEmojis,
  fixFruitEmojisInTitles,
  spaceAfterEmoji,
  tidyEmojiPunctuation,
} from "@/lib/caption-emoji";
import { applyCaptionLayout, pickCaptionLayout, repairOpening, type CaptionLayoutId } from "@/lib/caption-layout";
import { sentenceSpans } from "@/lib/caption-story";
import { rewriteCompliantText } from "@/lib/compliance";
import { COVER_MAIN_LIMIT, COVER_SUB_LIMIT, fitCoverLength } from "@/lib/cover/cover-length";
import { countCoverUnits } from "@/lib/cover/cover-rules";
import { ensureDiscoveryMention, finishDiscoveryMention, pickDiscoveryMention } from "@/lib/discovery-mention";
import { isComplaintLine } from "@/lib/evidence-priority";
import { stripAllHashtagsFromCaption } from "@/lib/hashtags";
import { dropInventedChance, dropInventedDetails } from "@/lib/invented-details";
import { pickLocationStyle, shortFloor, twelveHourText, type LocationStyle } from "@/lib/location-style";
import {
  detectLocationTimeFormat,
  pickNextLocationPlacement,
  pickNextLocationTimeFormat,
  renderLocationTimeSection,
  type LocationPlacement,
  type LocationTimeFormatId,
} from "@/lib/locations";
import { dropRepeatedClauses, repairAwkwardPhrases } from "@/lib/natural-phrases";
import { ensurePlaceKeyword } from "@/lib/place-keyword";
import { pickTitleEmoji } from "@/lib/title-formats";

export type BrandPost = {
  titles: [string, string, string];
  caption: string;
  coverTitle: string;
  coverSubtitle: string;
  /** Every photo, the best cover photo first. */
  coverPhotoIndexes: number[];
};

/** What the cover's main line is about. Only "dish" may name a dish. */
export const COVER_FOCUSES = ["feeling", "liked", "dish"] as const;
export type CoverFocus = (typeof COVER_FOCUSES)[number];

/** Drawn once per post, before the model writes, so two posts from one restaurant do not look alike. */
export type PostPlan = {
  layout: CaptionLayoutId;
  placement: LocationPlacement;
  format: LocationTimeFormatId;
  inlineHours: boolean;
  style: LocationStyle;
  coverFocus: CoverFocus;
  /** For a brand with coverVariety, else "" and []: this post's place word, its line, and lines to fall back on. */
  coverPlace: string;
  coverShape: string;
  coverLines: string[];
  /** The main line of the version the guest already has. */
  coverBefore: string;
  discoveryMention: string;
  /** How this post writes each English name, e.g. { bts: "Bts", asok: "asok" }. */
  casing: Record<string, string>;
  /** The restaurant's name in this caption: 福鸡饭 or Fatt Chicken. */
  captionName: string;
  /** One of the brand's nameIntros, or "". */
  nameIntro: string;
  /** How this post writes the address, the opening hours and the station ("" when the brand has no station spellings). */
  addressText: string;
  hoursText: string;
  stationText: string;
};

export const MAX_SENTENCES = 8;
const MAX_TITLE_UNITS = 20;
const PLAIN_COVER = "这顿吃得很满足";
const PLAIN_SECOND = "这顿吃下来很舒服";

function pick<T>(items: readonly T[], random: () => number) {
  return items[Math.floor(random() * items.length)] ?? items[0];
}

/** Another one than in the last version, when there is one. */
function pickOther(items: readonly string[], previous: string, random: () => number) {
  const fresh = items.filter((item) => !previous.includes(item));
  return pick(fresh.length ? fresh : items, random);
}

/** The brand's own spellings, one of each for the whole post. */
function pickSpellings(brand: BrandConfig, previous: string, random: () => number) {
  const { spellings, postRules } = brand;
  if (!spellings) {
    return {
      casing: pickCasing(brand, random),
      captionName: pickCaptionName(brand, random),
      addressText: postRules.address,
      hoursText: postRules.hours,
      stationText: "",
    };
  }
  const address = pickOther(spellings.address, previous, random);
  // 素坤逸23巷（近asok bts） does not go with BTS Asok in the same post.
  const casing: Record<string, string> = {};
  const latin = (text: string) => text.match(/[a-z]+/gi) ?? [];
  const learn = (text: string) => latin(text).forEach((word) => (casing[word.toLowerCase()] ??= word));
  const isStation = new RegExp(`^(?:${spellings.station.words})$`, "iu").test(address);
  if (!isStation) learn(address);
  const agrees = (text: string) => latin(text).every((word) => (casing[word.toLowerCase()] ?? word) === word);
  const matching = spellings.station.list.filter(agrees);
  const stationText = pickOther(matching.length ? matching : spellings.station.list, previous, random);
  learn(stationText);
  return {
    casing: { ...pickCasing(brand, random), ...casing },
    captionName: pickOther(spellings.name.list, previous, random),
    addressText: isStation ? stationText : address,
    hoursText: pickOther(spellings.hours, previous, random),
    stationText,
  };
}

/** Chinese dish names of the brand, long ones first. */
export function brandDishNames(brand: BrandConfig) {
  const names = brand.q2
    .filter((option) => option.en !== "Others")
    .flatMap((option) => [option.zh, option.promptZh ?? "", ...(option.coverZh ?? "").split("/")]);
  return [...new Set(names.filter(Boolean))].sort((a, b) => b.length - a.length);
}

/** Guests type English names in all kinds of ways: bts asok, Bts asok, Bts Asok, BTS Asok. */
function pickCasing(brand: BrandConfig, random: () => number) {
  const { nameWords, placeWords } = brand.postRules;
  const casing: Record<string, string> = {};
  const add = (written: string) => written.split(" ").forEach((word) => (casing[word.toLowerCase()] ??= word));
  if (placeWords.includes("Asok")) add(pick(["bts asok", "Bts asok", "Bts Asok", "BTS Asok"], random));
  for (const name of [...nameWords, ...placeWords].filter((word) => /^[a-z ]+$/i.test(word))) {
    const lower = name.toLowerCase();
    add(pick([...new Set([lower, lower.charAt(0).toUpperCase() + lower.slice(1), name])], random));
  }
  return casing;
}

/** 福鸡饭, fatt chicken, Fatt chicken and Fatt Chicken come up equally often: the English one gets its letter case above. */
function pickCaptionName(brand: BrandConfig, random: () => number) {
  const { name, nameWords } = brand.postRules;
  const english = nameWords.find((word) => /^[a-z ]+$/i.test(word)) ?? name;
  return pick([name, english, english, english], random);
}

/** Only whole English words change, so the same name looks the same everywhere in one post. */
function applyCasing(text: string, casing: Record<string, string>) {
  return text.replace(/[a-z]+/gi, (word) => casing[word.toLowerCase()] ?? word);
}

/** What a cover line says without its place: 曼谷这家店员很贴心 and Asok店员真的贴心 are the same line. */
function coverCore(brand: BrandConfig, line: string) {
  return line.replace(new RegExp(coverPlaces(brand).join("|"), "giu"), "").replace(/这[家顿餐次份碗]|真的|[在来的很\s]/g, "");
}

/** Shapes for a cover about the guest's own words. */
const OWN_WORDS_SHAPES = ["{place}这家……", "在{place}……", "{place}的……"];
/** Fits any meal and says nothing about this one, so every cover ends up the same. */
const COVER_VAGUE = /吃得.{0,3}(?:舒服|满足|开心|满意|愉快|不错|过瘾|尽兴)|(?:这[家顿餐]|泰餐)(?:真的|很|超|特别)*(?:好吃|不错|舒服|满足|满意|值得)$/;

/** One of the guest's own answers is the cover's topic, each as likely as the others or as their own words. */
function pickCover(brand: BrandConfig, answers: readonly string[], cover: string, noDish: boolean, random: () => number) {
  const coverBefore = cover.split(" / ")[0].trim();
  const none = { coverPlace: "", coverShape: "", coverLines: [] as string[], coverBefore };
  if (!brand.coverVariety) return none;
  const { places, lines } = brand.coverVariety;
  const coverPlace = pickOther(places, coverBefore, random);
  // 招牌青木瓜沙拉 is an answer in Q1 and in Q2.
  const isDish = (answer: string) => brand.q2.some((option) => option.en === answer);
  const topics = [...new Set(answers)]
    .filter((answer) => lines[answer] && !(noDish && isDish(answer)))
    .map((answer) => ({
      focus: (isDish(answer) ? "dish" : "liked") as CoverFocus,
      lines: lines[answer]
        .map((line) => line.replace("{place}", coverPlace))
        .filter((line) => countCoverUnits(line) <= COVER_MAIN_LIMIT && coverCore(brand, line) !== coverCore(brand, coverBefore)),
    }))
    .filter((topic) => topic.lines.length > 0);
  const topic = pick([...topics, null], random);
  const coverShape = topic ? pick(topic.lines, random) : pick(OWN_WORDS_SHAPES, random).replace("{place}", coverPlace);
  const others = topics.flatMap((item) => item.lines).filter((line) => line !== coverShape);
  const rest = others.map((line) => ({ line, order: random() })).sort((a, b) => a.order - b.order).map(({ line }) => line);
  return {
    coverFocus: topic?.focus ?? ("feeling" as CoverFocus),
    coverPlace,
    coverShape,
    coverLines: topic ? [coverShape, ...rest] : rest,
    coverBefore,
  };
}

/** The Baan Ying draws: layout, 📍 at the end or in the story (the other one next time), and how the guest came. */
export function planPost(
  brand: BrandConfig,
  input: { source: string; note: string; answers?: readonly string[]; previous: { caption: string; cover: string } },
  random: () => number = Math.random,
): PostPlan {
  const { caption, cover } = input.previous;
  const { nameWords } = brand.postRules;
  const previousPlacement = !caption.trim() ? "" : caption.includes("📍") ? "standalone" : "inline";
  const previousDish = brandDishNames(brand).some((dish) => cover.includes(dish));
  return {
    layout: pickCaptionLayout(caption, random),
    placement: pickNextLocationPlacement(previousPlacement),
    format: pickNextLocationTimeFormat(detectLocationTimeFormat(caption.replace(new RegExp(`\\n(?:${nameWords.join("|")})\\n📍`, "i"), "\nBaan Ying\n📍"))),
    inlineHours: random() < 0.5,
    style: pickLocationStyle(random),
    coverFocus: pick(previousDish ? COVER_FOCUSES.filter((focus) => focus !== "dish") : COVER_FOCUSES, random),
    ...pickCover(brand, input.answers ?? [], cover, previousDish, random),
    discoveryMention: pickDiscoveryMention(
      { source: input.source, note: input.note, previousCaption: caption },
      random,
    ),
    nameIntro: brand.nameIntros ? pick(brand.nameIntros, random) : "",
    ...pickSpellings(brand, caption, random),
  };
}

function includesAny(text: string, words: readonly string[]) {
  const lower = text.toLowerCase();
  return words.some((word) => lower.includes(word.toLowerCase()));
}

/** 小红书 counts a Latin letter, digit or space as half a character. */
function titleUnits(text: string) {
  return [...text].reduce((sum, char) => sum + (char.charCodeAt(0) < 128 ? 0.5 : 1), 0);
}

/** 百丽宫鸡饭很香 → 百丽宫这家鸡饭很香: a place is not part of a dish name. */
function separatePlaceFromDish(brand: BrandConfig, line: string, fits: (text: string) => boolean) {
  const places = brand.postRules.placeWords.join("|");
  const next = line.replace(new RegExp(`(${places})\\s*(?=(?:${brandDishNames(brand).join("|")}))`, "i"), "$1这家");
  return fits(next) ? next : line;
}

function wording(text: string) {
  return repairAwkwardPhrases(text).replaceAll("小红书", "小红薯");
}

/** One title always names the area, all have a place word, and no title carries a complaint. */
/** 泰餐换口味可以喝正宗肉骨茶: tells the reader to eat something else and has no point of its own. */
const TITLE_MUDDLED = /换个?口味|换换口味|吃腻|泰餐之外|除了泰餐/;
const FLAG = "🇹🇭";

/** One title of every three opens with 🇹🇭, and one stays without any emoji. */
function addFlag(titles: string[], fits: (text: string) => boolean) {
  const plain = titles.filter((title) => countEmojis(title) === 0).length;
  const free = titles.map((_, index) => index).filter((index) => plain > 1 || countEmojis(titles[index]) > 0);
  const short = free.filter((index) => fits(FLAG + titles[index]));
  const chosen = pick(short.length > 0 ? short : free, Math.random);
  return titles.map((title, index) => (index !== chosen ? title : FLAG + (short.length > 0 ? title : "这家泰餐吃得很满足😋")));
}

/** Eating more than usual, and praise nobody would believe. */
const TITLE_INVENTED = /[两二三几]碗|再来一碗|连吃|舔盘|光盘/;

/** One per title slot, for a title that cannot be used or that the model did not write. */
export function spareTitles(brand: BrandConfig): BrandPost["titles"] {
  return [`在${brand.postRules.area}吃的这顿泰餐`, "在曼谷吃的一顿泰餐", "这家泰餐吃得很满足"];
}

function finishTitles(brand: BrandConfig, titles: BrandPost["titles"], note: string): BrandPost["titles"] {
  const { titleWords, placeWords } = brand.postRules;
  const spare = spareTitles(brand);
  const fits = (text: string) => titleUnits(text) <= MAX_TITLE_UNITS;
  let next = titles.map((raw, index) => {
    let title = wording(rewriteCompliantText(raw, "title")).replace(/[\u{1F1E6}-\u{1F1FF}]/gu, "").trim();
    if (isComplaintLine(title) || TITLE_MUDDLED.test(title) || (TITLE_INVENTED.test(title) && !TITLE_INVENTED.test(note))) return spare[index];
    if (!fits(title)) title = title.split(/[，,。！!？?｜|：:]/).find((part) => titleUnits(part) >= 5 && fits(part))?.trim() ?? title;
    if (!includesAny(title, titleWords)) title = ensurePlaceKeyword(title);
    return separatePlaceFromDish(brand, title, fits);
  });
  if (!next.some((title) => includesAny(title, placeWords))) next = [next[0], next[1], spare[0]];
  // At least one title with an emoji and one without.
  if (next.every((title) => countEmojis(title) === 0)) next[0] = `${next[0]}${pickTitleEmoji(next[0])}`;
  if (next.every((title) => countEmojis(title) > 0)) next[2] = next[2].replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, "").trim();
  return addFlag(fixFruitEmojisInTitles(next as BrandPost["titles"]), fits) as BrandPost["titles"];
}

/** 曼谷 and the brand's own place words. 泰餐 is not a place. */
function coverPlaces(brand: BrandConfig) {
  return ["曼谷", ...brand.postRules.titleWords.filter((word) => word !== "泰餐"), ...brand.postRules.placeWords].sort((a, b) => b.length - a.length);
}

/** The main line with 曼谷 woven in, or null when that does not fit. */
function withCity(title: string) {
  const weave = (line: string) => {
    if (/这一?[家间道杯碗份盘顿口里]/.test(line)) return [line.replace(/这(?=一?[家间道杯碗份盘顿口里])/, "曼谷这")];
    if (/^吃泰餐/.test(line)) return [`在曼谷${line}`];
    if (line.includes("泰餐")) return [line.replace("泰餐", "曼谷泰餐")];
    const opener = line.match(/^(?:这次|今天|没想到|居然)/)?.[0];
    if (opener) return [`${opener}${/这次|今天/.test(opener) ? "在曼谷" : "曼谷这家"}${line.slice(opener.length)}`];
    if (/^一[家顿]/.test(line)) return [`曼谷${line}`];
    if (/^吃/.test(line)) return [`曼谷这顿${line}`];
    return [`曼谷这家${line}`, ...(/^(?:店员|服务|环境|氛围|老板|菜单|中文菜单|位置|装修|上菜|点菜|分量)/.test(line) ? [`曼谷${line}`] : [])];
  };
  const options = [title, title.replace(/真的|特别|非常|十分|超级/g, "")].map(weave);
  // 曼谷这家店员很贴心 before 曼谷店员真的很贴心.
  return [...options.map(([first]) => first), ...options.flat()].find((line) => countCoverUnits(line) <= COVER_MAIN_LIMIT) ?? null;
}

/** The place is in the main line, so 曼谷这家店员很贴心 below it becomes 这家店员很贴心. */
function withoutPlace(line: string, places: string[]) {
  const place = `(?:${places.join("|")})`;
  return line
    .replace(new RegExp(`在?${place}\\s*(?=这一?[家间道杯碗份盘顿口])`, "iu"), "")
    .replace(new RegExp(`在${place}\\s*(?:吃的(?=这)|(?=吃))`, "iu"), "")
    .replace(new RegExp(`^${place}\\s*(?:的|(?=泰餐))`, "iu"), "");
}

/** A general or repeated main line gives way to a line about one of the guest's answers. Any other one takes the drawn place word. */
function varyCover(brand: BrandConfig, plan: PostPlan, cover: { title: string; subtitle: string }, places: string[]) {
  const repeated = coverCore(brand, cover.title) === coverCore(brand, plan.coverBefore);
  if (COVER_VAGUE.test(cover.title) || repeated) {
    // Not 店员很贴心 above 店员很热情.
    const says = (line: string) => {
      const core = coverCore(brand, line);
      return [...core].slice(1).some((char, index) => cover.subtitle.includes(core[index] + char));
    };
    const title = plan.coverLines.find((line) => !says(line)) ?? plan.coverLines[0];
    if (title) return { ...cover, title };
  }
  const named = cover.title.match(new RegExp(places.join("|"), "giu")) ?? [];
  if (named.length !== 1 || /BTS|站|\d/i.test(cover.title)) return cover;
  const title = cover.title.replace(named[0], plan.coverPlace);
  return countCoverUnits(title) <= COVER_MAIN_LIMIT ? { ...cover, title } : cover;
}

/** The cover says something about the visit. A main line that is only a dish name changes places with the second line. */
function finishCover(brand: BrandConfig, plan: PostPlan, raw: { title: string; subtitle: string }) {
  const { titleWords } = brand.postRules;
  const dishes = brandDishNames(brand);
  const clean = (text: string, field: "coverTitle" | "coverSubtitle") => {
    const line = wording(rewriteCompliantText(text, field)).replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, "").trim();
    return isComplaintLine(line) ? "" : line;
  };
  let title = clean(raw.title, "coverTitle");
  let subtitle = clean(raw.subtitle, "coverSubtitle");
  /** A label such as 海南鸡饭 or 曼谷泰餐推荐, which says nothing about the visit. */
  const onlyDish = (line: string) =>
    [...dishes, ...titleWords, "这家", "这道", "招牌", "必吃", "推荐", "美食", "餐厅", "的"].reduce((rest, word) => rest.replaceAll(word, ""), line).trim() === "";
  const wrong = (line: string) => !line || onlyDish(line) || (plan.coverFocus !== "dish" && includesAny(line, dishes));
  if (wrong(title)) {
    const swapped = !wrong(subtitle) && countCoverUnits(subtitle) <= COVER_MAIN_LIMIT;
    if (swapped) [title, subtitle] = [subtitle, title];
    else if (!title || onlyDish(title)) [title, subtitle] = [PLAIN_COVER, subtitle || title];
  }
  const cover = fitCoverLength({ title, subtitle: subtitle || PLAIN_SECOND });
  // A main line that was too long comes back as 曼谷泰餐推荐.
  if (onlyDish(cover.title)) cover.title = PLAIN_COVER;
  // The main line names the city or the area. The second line only says what is good.
  const places = coverPlaces(brand);
  let placed = cover;
  if (!includesAny(cover.title, places)) {
    const swap = includesAny(cover.subtitle, places) && !wrong(cover.subtitle) && countCoverUnits(cover.subtitle) <= COVER_MAIN_LIMIT;
    const title = swap ? cover.subtitle : withCity(cover.title);
    placed = title ? { title, subtitle: swap ? cover.title : cover.subtitle } : { title: `曼谷${PLAIN_COVER}`, subtitle: cover.title };
  }
  const second = withoutPlace(placed.subtitle, places);
  const says = countCoverUnits(second) >= 4 && !includesAny(second, places) && !/^这一?顿泰餐$/.test(second);
  // A dish label such as 海南鸡饭 may stand here, a place label may not.
  placed = { ...placed, subtitle: says ? second : PLAIN_SECOND };
  if (plan.coverPlace) placed = varyCover(brand, plan, placed, places);
  return {
    title: separatePlaceFromDish(brand, placed.title, (text) => countCoverUnits(text) <= COVER_MAIN_LIMIT),
    subtitle: separatePlaceFromDish(brand, placed.subtitle, (text) => countCoverUnits(text) <= COVER_SUB_LIMIT),
  };
}

/** Two or more sentences that each open with a dish go on lines of their own. Otherwise null. */
function dishLines(brand: BrandConfig, story: string) {
  const opensWithDish = new RegExp(`^[\\p{Extended_Pictographic}\\uFE0F\\u200D\\s]*(?:${brandDishNames(brand).join("|")})`, "u");
  const units = sentenceSpans(story).map((span) => story.slice(span.start, span.end).trim());
  const isDish = units.map((unit) => opensWithDish.test(unit));
  const start = isDish.indexOf(true);
  const end = isDish.findIndex((dish, index) => index > start && !dish);
  const stop = end < 0 ? units.length : end;
  if (start < 0 || stop - start < 2) return null;
  return [units.slice(0, start).join(""), units.slice(start, stop).join("\n"), units.slice(stop).join("")].filter(Boolean).join("\n\n");
}

/** The place and hours at the end of the post, in one of the 6 Baan Ying forms. */
export function locationBlock(
  brand: BrandConfig,
  format: LocationTimeFormatId,
  { addressText, hoursText }: Pick<PostPlan, "addressText" | "hoursText"> = {
    addressText: brand.postRules.address,
    hoursText: brand.postRules.hours,
  },
) {
  return renderLocationTimeSection(format, addressText, hoursText)
    .replace(/^Baan Ying/, brand.postRules.name)
    .replace("这家分店", "这家店")
    .replace("营业时间是 ⏰ 开到", "⏰ 开到");
}

const PHOTO_TALK = /照片|图里|图中|图片|随附|拍了/;

/** The model sometimes describes the attached photos, labels a dish (🍗 海南鸡饭 鸡肉很嫩), or writes 店是福鸡饭. */
function repairStory(brand: BrandConfig, text: string, note: string) {
  const { name } = brand.postRules;
  const spans = sentenceSpans(text);
  const kept = PHOTO_TALK.test(note)
    ? text
    : spans.reduceRight((story, { start, end }) => (PHOTO_TALK.test(story.slice(start, end)) ? story.slice(0, start) + story.slice(end) : story), text);
  return (kept.trim() || text)
    .replace(new RegExp(`(${brandDishNames(brand).join("|")})[ \\t]+(?=\\p{Script=Han})`, "gu"), "$1，")
    .replace(new RegExp(`(^|[。！？\\s])(?:这家)?(?:店|餐厅)?(?:就)?是${name}`, "gu"), `$1这家店叫${name}`);
}

/** 逛到福鸡饭 → 来福鸡饭, when the guest never said they were out shopping. */
function dropStroll(text: string, note: string) {
  return /逛|shop/i.test(note) ? text : text.replace(/(?:今天|刚好|正好)?逛(?:街)?(?:到|着)了?/g, "这次来");
}

/**
 * The place is told once. A later mention of a place word already written, or already in the 📍 block, is taken out:
 * 靠近BTS Asok吃饭很方便 → 吃饭很方便. A clause that only gives the place goes completely.
 */
function dropRepeatedPlace(brand: BrandConfig, story: string, address: string, block: string) {
  const { nameWords, placeWords } = brand.postRules;
  const HELD = "\uE001";
  const tokens = [...new Set([...placeWords, "BTS"])].sort((a, b) => b.length - a.length);
  const told = (text: string) => tokens.filter((word) => text.toLowerCase().includes(word.toLowerCase()));
  const seen = new Set(told(block));
  const place = `(?:${tokens.join("|")})`;
  const phrase = new RegExp(`(?:就)?(?:在|靠近|紧邻|临近|邻近|近|离)?${place}(?:\\s*${place})*(?:站|附近|旁边|旁|里面|里)?(?:的)?`, "giu");
  // The address has a comma of its own, so it is held together while the clauses are read.
  const text = story.replaceAll(address, HELD);
  const out = sentenceSpans(text).map(({ start, end }) => {
    const sentence = text.slice(start, end);
    const tail = sentence.match(/[。！？!?\s\p{Extended_Pictographic}\uFE0F\u200D]*$/u)?.[0] ?? "";
    const clauses = sentence.slice(0, sentence.length - tail.length).split(/[，,]/);
    const kept = clauses.flatMap((clause) => {
      const words = told(clause.replace(HELD, address));
      if (words.length === 0 || words.some((word) => !seen.has(word))) {
        words.forEach((word) => seen.add(word));
        return [clause];
      }
      const rest = clause.replace(HELD, placeWords[0]).replace(phrase, "").trim();
      const stands = includesAny(rest, nameWords) || ((rest.match(/\p{Script=Han}/gu)?.length ?? 0) >= 5 && !/^(?:很|不|走|出|位置|地点|餐厅|店)/.test(rest));
      return stands ? [rest] : [];
    });
    return kept.length > 0 ? kept.join("，") + tail : /\n/.test(tail) ? "\n\n" : "";
  });
  const next = out.join("").replaceAll(HELD, address).trim();
  return next || story;
}

/** 很正宗的肉骨茶🍲 肉骨茶汤有药材香气 → 很正宗的肉骨茶🍲 汤有药材香气. */
function dropRepeatedDish(brand: BrandConfig, story: string) {
  const dishes = brandDishNames(brand);
  let before = "";
  return sentenceSpans(story)
    .map(({ start, end }) => {
      const sentence = story.slice(start, end);
      const [, lead, body] = sentence.match(/^([\s\p{Extended_Pictographic}\uFE0F\u200D]*)([\s\S]*)$/u) ?? ["", "", sentence];
      const dish = dishes.find((name) => body.startsWith(name));
      const rest = dish ? body.slice(dish.length).replace(/^的/, "") : body;
      const told = Boolean(dish) && before.includes(dish!) && (rest.match(/\p{Script=Han}/gu)?.length ?? 0) >= 4 && !/^(?:和|配|也|都|是|，)/.test(rest);
      before = sentence;
      return told ? lead + rest : sentence;
    })
    .join("");
}

/** An address the model wrote in its own way becomes the drawn one, and one that is a sentence of its own gets 店在. */
function writeDrawnAddress(brand: BrandConfig, plan: PostPlan, story: string) {
  if (!brand.spellings) return story;
  const { addressText } = plan;
  const text = story.includes(addressText) ? story : story.replace(new RegExp(brand.spellings.addressWords, "iu"), () => addressText);
  return sentenceSpans(text).reduceRight((rest, { start }) => {
    const after = rest.slice(start);
    const bare = after.startsWith(addressText) && /^\s*(?:[，,。！!\p{Extended_Pictographic}]|$)/u.test(after.slice(addressText.length));
    return bare ? `${rest.slice(0, start)}店在${after}` : rest;
  }, text);
}

/** The name and the station as drawn for this post. The drawn address keeps its own spelling. */
function applySpellings(brand: BrandConfig, plan: PostPlan, text: string) {
  const { spellings } = brand;
  if (!spellings) return text;
  return text
    .split(plan.addressText)
    .map((part) =>
      part
        .replace(new RegExp(spellings.station.words, "giu"), plan.stationText)
        .replace(new RegExp(spellings.name.words, "giu"), plan.captionName),
    )
    .join(plan.addressText);
}

function hasStation(brand: BrandConfig, text: string) {
  return Boolean(brand.spellings) && new RegExp(brand.spellings!.station.words, "iu").test(text);
}

/** The station is told once: 素坤逸23巷（近asok bts） loses its brackets when the story already has the station. */
function withoutStation(brand: BrandConfig, address: string) {
  return address.replace(/\s*[（(]([^）)]*)[）)]/, (all, inside: string) => (hasStation(brand, inside) ? "" : all));
}

function finishCaption(brand: BrandConfig, plan: PostPlan, raw: string, note: string) {
  const { nameWords, placeWords, floor, hours } = brand.postRules;
  const facts = (text: string) => dropInventedDetails(dropInventedChance(text, note), note);
  let story = stripAllHashtagsFromCaption(raw).replace(/[📍⏰]\uFE0F?\s*/gu, "");
  story = repairStory(brand, dropRepeatedClauses(facts(dropStroll(wording(rewriteCompliantText(story, "caption")), note))), note);
  if (plan.placement === "inline") {
    story = writeDrawnAddress(brand, plan, story);
    if (hasStation(brand, story.replaceAll(plan.addressText, ""))) story = story.replaceAll(plan.addressText, withoutStation(brand, plan.addressText));
  }
  story = dropRepeatedPlace(brand, story, plan.addressText, plan.placement === "standalone" ? plan.addressText : "");
  story = dropRepeatedDish(brand, story);
  const sentences = sentenceSpans(story);
  // The line on how they came may still be added below.
  const room = plan.discoveryMention && !story.includes(plan.discoveryMention) ? MAX_SENTENCES - 1 : MAX_SENTENCES;
  if (sentences.length > room) story = story.slice(0, sentences[room - 1].end);
  story = ensureCaptionEmojis(ensureDiscoveryMention(story.trim(), plan.discoveryMention), undefined, note);
  story = repairOpening(story);
  story = (plan.layout === "dish-list" ? dishLines(brand, story) : null) ?? applyCaptionLayout(story, plan.layout);
  story = spaceAfterEmoji(tidyEmojiPunctuation(closeEmojiEndings(story), true));

  const named = includesAny(story, nameWords);
  let caption = story;
  const place = { ...plan, addressText: hasStation(brand, story) ? withoutStation(brand, plan.addressText) : plan.addressText };
  // Form F carries the restaurant's name, so it is for a story that does not.
  if (plan.placement === "standalone") caption = `${story}\n\n${locationBlock(brand, !named ? "F" : plan.format === "F" ? "A" : plan.format, place)}`;
  else if (!named || !includesAny(story, [...placeWords, plan.addressText])) caption = `${story}\n\n${locationBlock(brand, named ? "A" : "F", place)}`;

  if (floor && plan.style.floor === "f") caption = caption.replaceAll(floor, shortFloor(floor));
  if (plan.style.hours === "12h" && !brand.spellings) caption = caption.replaceAll(hours, twelveHourText(hours));
  caption = caption.replace(new RegExp(nameWords.join("|"), "gi"), plan.captionName);
  return finishDiscoveryMention(caption, plan.discoveryMention);
}

/** Last check after the model, with the Baan Ying functions. */
export function enforcePostRules(brand: BrandConfig, plan: PostPlan, written: BrandPost, note = ""): BrandPost {
  const replaced = (text: string) => Object.entries(brand.replaceWords ?? {}).reduce((rest, [word, by]) => rest.replaceAll(word, by), text);
  const post: BrandPost = {
    ...written,
    titles: written.titles.map(replaced) as BrandPost["titles"],
    caption: replaced(written.caption),
    coverTitle: replaced(written.coverTitle),
    coverSubtitle: replaced(written.coverSubtitle),
  };
  const cover = finishCover(brand, plan, { title: post.coverTitle, subtitle: post.coverSubtitle });
  const spell = (text: string, fits: (next: string) => boolean = () => true) => {
    const next = applySpellings(brand, plan, applyCasing(text, plan.casing));
    return fits(next) ? next : text;
  };
  return {
    titles: finishTitles(brand, post.titles, note).map((title) =>
      spell(title, (next) => !brand.spellings || titleUnits(next) <= MAX_TITLE_UNITS),
    ) as BrandPost["titles"],
    caption: spell(finishCaption(brand, plan, post.caption, note)),
    coverTitle: spell(cover.title, (next) => !brand.spellings || countCoverUnits(next) <= COVER_MAIN_LIMIT),
    coverSubtitle: spell(cover.subtitle, (next) => !brand.spellings || countCoverUnits(next) <= COVER_SUB_LIMIT),
    coverPhotoIndexes: post.coverPhotoIndexes,
  };
}
