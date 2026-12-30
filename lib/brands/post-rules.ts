import { isBrandComplaint, moveComplaintToMiddle } from "@/lib/brands/complaints";
import { ensureTitleEmoji, keepBrandEmojis } from "@/lib/brands/emoji";
import { closeSentences, dropSecondMentions, groupDishes, keepDishesInOneParagraph, keepGuestPeople } from "@/lib/brands/repeats";
import type { BrandConfig } from "@/lib/brands/types";
import { pickVariety, type Variety } from "@/lib/brands/variety";
import {
  closeEmojiEndings,
  countEmojis,
  customerBannedEmoji,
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
import { pickCoverSearchTitle } from "@/lib/cover/search-title";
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
import { ensureCoverPlaceKeyword, ensurePlaceKeyword } from "@/lib/place-keyword";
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
  /** The finished main line, or "" when the model writes it. */
  coverSearchTitle: string;
  discoveryMention: string;
  /** How this post writes the name, the address and the station. */
  nameText: string;
  addressText: string;
  stationText: string;
  /** The place in the title that names one, from the brand's cover list, or "" when the brand has no such list. */
  titlePlace: string;
  variety?: Variety;
};

export const MAX_SENTENCES = 8;
const MAX_TITLE_UNITS = 20;
const PLAIN_COVER = "这顿吃得很满足";

function pick<T>(items: readonly T[], random: () => number) {
  return items[Math.floor(random() * items.length)] ?? items[0];
}

/** Another one than in the last version, when there is one. */
function pickOther(items: readonly string[], previous: string, random: () => number) {
  const fresh = items.filter((item) => !previous.includes(item));
  return pick(fresh.length ? fresh : items, random);
}

/** Chinese dish names of the brand, long ones first. */
export function brandDishNames(brand: BrandConfig) {
  const names = [...brand.q2, ...(brand.q2Unlisted ?? [])]
    .filter((option) => option.en !== "Others")
    .flatMap((option) => [option.zh, option.promptZh ?? "", ...(option.coverZh ?? "").split("/")]);
  return [...new Set(names.filter(Boolean))].sort((a, b) => b.length - a.length);
}

/** 曼谷 + place + food word. An English place name has the letter case it has in this post's address or station. */
function drawCoverSearchTitle(
  brand: BrandConfig,
  spelled: { addressText: string; stationText: string },
  input: { note: string; previous: string },
  random: () => number,
) {
  const { coverSearch } = brand.postRules;
  if (!coverSearch) return "";
  if (coverSearch.even) {
    // The place is drawn first: a long one fits fewer food words and would come up less often. A new version gets another one.
    const others = coverSearch.places.flat().filter((place) => !input.previous.startsWith(`曼谷${place}`));
    return pickCoverSearchTitle({ places: [pick(others, random)], foods: coverSearch.foods, ...input }, random);
  }
  const written: string[] = `${spelled.addressText} ${spelled.stationText}`.match(/[a-z]+/gi) ?? [];
  const places = [...coverSearch.places.map((group) => pick(group, random)), ...(spelled.stationText ? [spelled.stationText] : [])];
  const inPost = places.map((place) =>
    place.replace(/[a-z]+/gi, (word) => written.find((other) => other.toLowerCase() === word.toLowerCase()) ?? word),
  );
  return pickCoverSearchTitle({ places: inPost, foods: coverSearch.foods, ...input }, random);
}

/** One of the cover's places for the titles, each equally often. A new version of a post gets another one. */
function drawTitlePlace(brand: BrandConfig, previous: readonly string[], random: () => number) {
  const { coverSearch, titlePlace } = brand.postRules;
  if (!coverSearch || !titlePlace) return "";
  const places = coverSearch.places.flat();
  // The longest one: Thong lor is also part of BTS Thong lor.
  const last = places.filter((place) => previous.some((title) => title.includes(place))).sort((a, b) => b.length - a.length)[0];
  return pick(places.filter((place) => place !== last), random);
}

/** BTS通罗 is a station, so a restaurant is near it and not in it. */
export function inArea(place: string) {
  return /^bts/i.test(place) ? `${place}附近` : place;
}

/** The Baan Ying draws: layout, 📍 at the end or in the story (the other one next time), and how the guest came. */
export function planPost(
  brand: BrandConfig,
  input: { source: string; note: string; previous: { caption: string; cover: string; voice?: string; titles?: readonly string[] } },
  random: () => number = Math.random,
): PostPlan {
  const { caption, cover } = input.previous;
  const { name, address } = brand.postRules;
  const { spellings } = brand;
  const namePattern = spellings ? `(?:${spellings.name.words})` : name;
  const previousPlacement = !caption.trim() ? "" : caption.includes("📍") ? "standalone" : "inline";
  const previousDish = brandDishNames(brand).some((dish) => cover.includes(dish));
  const layout = pickCaptionLayout(caption, random);
  const dishNames = brandDishNames(brand);
  const spelled = {
    addressText: spellings ? pickOther(spellings.address, caption, random) : address,
    stationText: spellings ? pickOther(spellings.station.list, caption, random) : "",
  };
  return {
    layout,
    placement: pickNextLocationPlacement(previousPlacement),
    format: pickNextLocationTimeFormat(detectLocationTimeFormat(caption.replace(new RegExp(`\\n${namePattern}\\n📍`, "iu"), "\nBaan Ying\n📍"))),
    // As on the Baan Ying pages, a story that names the place itself leaves out the hours (brands with spellings only).
    inlineHours: random() < 0.5 && !spellings,
    style: pickLocationStyle(random),
    coverFocus: pick(previousDish ? COVER_FOCUSES.filter((focus) => focus !== "dish") : COVER_FOCUSES, random),
    coverSearchTitle: drawCoverSearchTitle(brand, spelled, { note: input.note, previous: cover }, random),
    discoveryMention: pickDiscoveryMention(
      { source: input.source, note: input.note, previousCaption: caption },
      random,
    ),
    titlePlace: drawTitlePlace(brand, input.previous.titles ?? [], random),
    nameText: spellings ? pickOther(spellings.name.list, caption, random) : name,
    ...spelled,
    ...(brand.variety
      ? { variety: pickVariety(brand, { layout, previousCaption: caption, previousVoice: input.previous.voice, dishNames }, random) }
      : {}),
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
function separatePlaceFromDish(brand: BrandConfig, line: string, fits: (text: string) => boolean, drawn = "") {
  const places = [...(drawn ? [drawn] : []), ...brand.postRules.placeWords].join("|");
  const next = line.replace(new RegExp(`(${places})\\s*(?=(?:${brandDishNames(brand).join("|")}))`, "i"), (place: string) => `${inArea(place.trim())}这家`);
  return fits(next) ? next : line;
}

/** Titles and cover: a brand with its own complaint wordings is also checked for those. */
function complains(brand: BrandConfig, line: string) {
  return brand.softenComplaints ? isBrandComplaint(line) : isComplaintLine(line);
}

function wording(text: string) {
  return repairAwkwardPhrases(text).replaceAll("小红书", "小红薯");
}

/** One title always names the area, all have a place word, and no title carries a complaint. */
function finishTitles(brand: BrandConfig, titles: BrandPost["titles"], note: string, place: string): BrandPost["titles"] {
  const { area, placeWords, titlePlace } = brand.postRules;
  const titleWords = [...brand.postRules.titleWords, ...(place ? [place] : [])];
  const spare = [`在${inArea(place || area)}吃的这顿泰餐`, "在曼谷吃的一顿泰餐", "这家泰餐吃得很满足"];
  const fits = (text: string) => titleUnits(text) <= MAX_TITLE_UNITS;
  let next = titles.map((raw, index) => {
    let title = wording(rewriteCompliantText(raw, "title"));
    if (place && titlePlace) {
      title = title.replace(new RegExp(titlePlace, "giu"), () => place).replace(new RegExp(`${place}(?=这|那|吃|的)`, "g"), inArea);
      // The restaurant is near the station and in the area: 离BTS通罗很近, but 就在素坤逸.
      if (inArea(place) === place) title = title.replace(new RegExp(`(?:离|靠近|临近|紧邻)${place}(?:(?:很|非常|特别|超级?|真的?很?)?近)?`, "g"), `就在${place}`);
    }
    if (complains(brand, title)) return spare[index];
    if (!fits(title)) title = title.split(/[，,。！!？?｜|：:]/).find((part) => titleUnits(part) >= 5 && fits(part))?.trim() ?? title;
    if (!includesAny(title, titleWords)) title = ensurePlaceKeyword(title);
    return separatePlaceFromDish(brand, title, fits, place);
  });
  if (!next.some((title) => (place ? title.includes(place) : includesAny(title, placeWords)))) next = [next[0], next[1], spare[0]];
  // At least one title with an emoji and one without.
  if (brand.emojis) {
    const { emojis } = brand;
    next = customerBannedEmoji(note)
      ? next.map((title) => title.replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, "").trim())
      : ensureTitleEmoji(emojis, next.map((title) => keepBrandEmojis(emojis, title)));
  } else if (next.every((title) => countEmojis(title) === 0)) next[0] = `${next[0]}${pickTitleEmoji(next[0])}`;
  if (next.every((title) => countEmojis(title) > 0)) next[2] = next[2].replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, "").trim();
  return fixFruitEmojisInTitles(next as BrandPost["titles"]);
}

/** The cover says something about the visit. A main line that is only a dish name changes places with the second line. */
function finishCover(brand: BrandConfig, plan: PostPlan, raw: { title: string; subtitle: string }) {
  const { titleWords } = brand.postRules;
  const dishes = brandDishNames(brand);
  const clean = (text: string, field: "coverTitle" | "coverSubtitle") => {
    const line = wording(rewriteCompliantText(text, field)).replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, "").trim();
    return complains(brand, line) ? "" : line;
  };
  let title = clean(raw.title, "coverTitle");
  let subtitle = clean(raw.subtitle, "coverSubtitle");
  /** A label such as 海南鸡饭 or 曼谷泰餐推荐, which says nothing about the visit. */
  const onlyDish = (line: string) =>
    [...dishes, ...titleWords, "这家", "这道", "招牌", "必吃", "推荐", "美食", "餐厅", "的"].reduce((rest, word) => rest.replaceAll(word, ""), line).trim() === "";
  if (plan.coverSearchTitle) {
    // The second line is the only one about this visit, so it must not be a label.
    const own = [subtitle, title].find((line) => line && line !== plan.coverSearchTitle && !onlyDish(line)) ?? "这顿吃下来很舒服";
    const fitted = fitCoverLength({ title: plan.coverSearchTitle, subtitle: own });
    return {
      title: plan.coverSearchTitle,
      subtitle: separatePlaceFromDish(brand, fitted.subtitle, (text) => countCoverUnits(text) <= COVER_SUB_LIMIT),
    };
  }
  const wrong = (line: string) => !line || onlyDish(line) || (plan.coverFocus !== "dish" && includesAny(line, dishes));
  if (wrong(title)) {
    const swapped = !wrong(subtitle) && countCoverUnits(subtitle) <= COVER_MAIN_LIMIT;
    if (swapped) [title, subtitle] = [subtitle, title];
    else if (!title || onlyDish(title)) [title, subtitle] = [PLAIN_COVER, subtitle || title];
  }
  const cover = fitCoverLength({ title, subtitle: subtitle || "这顿吃下来很舒服" });
  const placed = includesAny(`${cover.title} ${cover.subtitle}`, titleWords) ? cover : ensureCoverPlaceKeyword(cover);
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
export function locationBlock(brand: BrandConfig, format: LocationTimeFormatId, address = brand.postRules.address) {
  const { name, hours } = brand.postRules;
  return renderLocationTimeSection(format, address, hours).replace(/^Baan Ying/, name).replace("这家分店", "这家店");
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

/**
 * For a story that names the place itself: takes out the opening hours, and a sentence that is only an address
 * (通罗BTS。) when another sentence already says where it is (离BTS通罗很近).
 */
function dropPlaceTail(brand: BrandConfig, plan: PostPlan, story: string) {
  const { spellings, postRules } = brand;
  if (!spellings) return story;
  const [open, close] = postRules.hours.split("–");
  const hours = new RegExp(`[，,]?\\s*(?:每天|营业时间)?\\s*(?:是|为|：|:)?\\s*${open}\\s*[–—~～到至-]\\s*${close}\\s*(?:营业|开门)?`, "gu");
  const bare = new RegExp(`^(?:${spellings.station.words}|${spellings.addressWords})$`, "iu");
  const words = (text: string) => text.replace(/[\s，,。！？!?\p{Extended_Pictographic}\uFE0F\u200D]+/gu, " ").trim();
  const text = story.replace(hours, "");
  return sentenceSpans(text)
    .reduceRight((rest, { start, end }) => {
      const sentence = words(rest.slice(start, end));
      const others = rest.slice(0, start) + rest.slice(end);
      const onlyPlace = sentence === plan.addressText || bare.test(sentence);
      return !sentence || (onlyPlace && includesAny(others, postRules.placeWords)) ? others : rest;
    }, text)
    .replace(/(^|[。！？\n])[，,。]+/gu, "$1")
    .trim();
}

function finishCaption(brand: BrandConfig, plan: PostPlan, raw: string, note: string) {
  const { nameWords, placeWords, floor, hours } = brand.postRules;
  const facts = (text: string) => dropInventedDetails(dropInventedChance(text, note), note);
  let story = stripAllHashtagsFromCaption(raw).replace(/[📍⏰]\uFE0F?\s*/gu, "");
  const dishNames = brandDishNames(brand);
  if (brand.variety) {
    const reasons = [...brand.q2, ...(brand.q2Unlisted ?? [])].flatMap((option) => option.reasonsZh ?? []);
    story = closeSentences(story, dishNames, reasons);
  }
  for (const { from, to } of brand.softenComplaints ?? []) story = story.replace(new RegExp(from, "gu"), to);
  story = repairStory(brand, dropRepeatedClauses(facts(wording(rewriteCompliantText(story, "caption")))), note);
  if (plan.placement === "inline") story = dropPlaceTail(brand, plan, story);
  if (brand.variety) story = groupDishes(keepGuestPeople(dropSecondMentions(story), note), dishNames);
  const sentences = sentenceSpans(story);
  // The line on how they came may still be added below.
  const room = plan.discoveryMention && !story.includes(plan.discoveryMention) ? MAX_SENTENCES - 1 : MAX_SENTENCES;
  if (sentences.length > room) story = story.slice(0, sentences[room - 1].end);
  if (brand.softenComplaints) story = moveComplaintToMiddle(story);
  story = ensureCaptionEmojis(ensureDiscoveryMention(story.trim(), plan.discoveryMention), undefined, note);
  story = repairOpening(story);
  // applyCaptionLayout knows only the Baan Ying dishes.
  const layOut = (text: string) => {
    const next = applyCaptionLayout(text, plan.layout);
    return brand.variety ? keepDishesInOneParagraph(next, dishNames) : next;
  };
  story = (plan.layout === "dish-list" ? dishLines(brand, story) : null) ?? layOut(story);
  story = spaceAfterEmoji(tidyEmojiPunctuation(closeEmojiEndings(story), true));
  if (brand.emojis) story = keepBrandEmojis(brand.emojis, story);

  const named = includesAny(story, nameWords);
  let caption = story;
  // Form F carries the restaurant's name, so it is for a story that does not.
  if (plan.placement === "standalone") caption = `${story}\n\n${locationBlock(brand, !named ? "F" : plan.format === "F" ? "A" : plan.format, plan.addressText)}`;
  else if (!named || !includesAny(story, placeWords)) caption = `${story}\n\n${locationBlock(brand, named ? "A" : "F", plan.addressText)}`;

  if (floor && plan.style.floor === "f") caption = caption.replaceAll(floor, shortFloor(floor));
  if (plan.style.hours === "12h") caption = caption.replaceAll(hours, twelveHourText(hours));
  return finishDiscoveryMention(caption, plan.discoveryMention);
}

/** A character typed once too often: 铺满满满大块蟹肉 → 铺满大块蟹肉. Laughter and emphasis (哈哈哈, 太太太) stay. */
function dropStutter(text: string) {
  return text.replace(/铺满{2,}的?/gu, "铺满").replace(/(?![哈啊呜嘿嘻太超好])(\p{Script=Han})\1{2,}/gu, "$1$1");
}

/**
 * Writes the name and the station the way this post was given. `address` is the drawn address: its last mention stays as
 * drawn, because BTS通罗 is also a station name and an earlier 离BTS通罗很近 still takes the post's station spelling.
 */
function applySpellings(brand: BrandConfig, plan: PostPlan, text: string, address = "") {
  const { spellings } = brand;
  if (!spellings) return text;
  const spell = (part: string) =>
    part
      .replace(new RegExp(spellings.station.words, "giu"), plan.stationText)
      .replace(new RegExp(spellings.name.words, "giu"), plan.nameText);
  let clean = dropStutter(text);
  if (address && !clean.includes(address)) clean = clean.replace(new RegExp(spellings.addressWords, "iu"), () => address);
  const at = address ? clean.lastIndexOf(address) : -1;
  return at < 0 ? spell(clean) : `${spell(clean.slice(0, at))}${address}${spell(clean.slice(at + address.length))}`;
}

/** Last check after the model, with the Baan Ying functions. */
export function enforcePostRules(brand: BrandConfig, plan: PostPlan, written: BrandPost, note = ""): BrandPost {
  const rewrite = (text: string) =>
    (brand.rewrites ?? []).reduce((next, { from, to }) => next.replace(new RegExp(from, "giu"), to), text);
  const post: BrandPost = {
    ...written,
    titles: written.titles.map(rewrite) as BrandPost["titles"],
    caption: rewrite(written.caption),
    coverTitle: rewrite(written.coverTitle),
    coverSubtitle: rewrite(written.coverSubtitle),
  };
  const cover = finishCover(brand, plan, { title: post.coverTitle, subtitle: post.coverSubtitle });
  const spelled = (text: string, fits: (next: string) => boolean = () => true) => {
    const next = applySpellings(brand, plan, text);
    return fits(next) ? next : text;
  };
  return {
    titles: finishTitles(brand, post.titles, note, plan.titlePlace).map((title) => {
      // The drawn place keeps its own spelling.
      const parts = plan.titlePlace ? title.split(plan.titlePlace) : [title];
      const next = parts.map((part) => applySpellings(brand, plan, part)).join(plan.titlePlace);
      return titleUnits(next) <= MAX_TITLE_UNITS ? next : title;
    }) as BrandPost["titles"],
    caption: applySpellings(brand, plan, finishCaption(brand, plan, post.caption, note), plan.addressText),
    coverTitle: plan.coverSearchTitle || spelled(cover.title, (next) => countCoverUnits(next) <= COVER_MAIN_LIMIT),
    coverSubtitle: spelled(cover.subtitle, (next) => countCoverUnits(next) <= COVER_SUB_LIMIT),
    coverPhotoIndexes: post.coverPhotoIndexes,
  };
}
