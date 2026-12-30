import { mallText } from "@/lib/branches/mall-text";
import { COVER_MAIN_LIMIT, COVER_SUB_LIMIT, fitCoverLength } from "@/lib/cover/cover-length";
import { countCoverUnits } from "@/lib/cover/cover-rules";
import { collectFullDishNames } from "@/lib/cover/dish-names";
import { repairHeadline } from "@/lib/natural-phrases";

/**
 * Every post title, and the text on every cover, names the cuisine (泰餐), the city (曼谷), this store's mall,
 * or its area where the store has one (asok for terminal 21). Every post names the mall in at least one title.
 * The prompt asks for it. This file is the last check: a line that still has none gets one woven in.
 */
const CUISINE = "泰餐";
const CITY = "曼谷";

const AREA_SPELLINGS = /asoke?(?![a-z])/i;

/** The area name a store also uses as a place word, or "" for none. */
function areaOf(branch?: string) {
  return mallText(branch).name === "terminal 21" ? "asok" : "";
}

function hasArea(text: string, branch?: string) {
  return Boolean(areaOf(branch)) && AREA_SPELLINGS.test(text);
}

export function hasPlaceKeyword(text: string, branch?: string) {
  return text.includes(CUISINE) || text.includes(CITY) || hasMall(text, branch) || hasArea(text, branch);
}

const DEGREE = "真|很|太|超|也|都|挺|蛮|特别|非常|刚|最|不|就|还";

/** Words the line already has, turned into the same words with 泰餐. */
const IN_PLACE: ReadonlyArray<readonly [RegExp, string]> = [
  [/泰国菜|泰国料理|泰式料理|泰菜/, "泰餐"],
  [/(?:这家|这间)(?:餐厅|餐馆|店(?!员|长|里|铺|家))/, "这家泰餐厅"],
  [/一家(?:餐厅|餐馆|店(?!员|长|里|铺|家))/, "一家泰餐厅"],
  [/这家(?!人)/, "这家泰餐"],
  [/(?<!泰)餐厅/, "泰餐厅"],
  [/这(一?)顿(?:饭)?(?!午|晚|早|下午|饭)/, "这$1顿泰餐"],
  [/吃饭(?!的|店)/, "吃泰餐"],
  [new RegExp(`(来|去|想)吃(?=${DEGREE}|，|！|$)`), "$1吃泰餐"],
  [/((?:推荐|介绍|带我|带)来)的?$/, "$1的泰餐"],
  [/(推荐|介绍)的$/, "$1的泰餐"],
];

const DRINKS = ["粉红奶", "泰奶", "泰式奶茶"];

const STORE_SUBJECT =
  /^(?:店员|店里|服务|环境|氛围|老板|味道|口味|菜品|菜单|中文菜单|位置|装修|空间|摆盘|上菜|分量|有中文|有英文|可以|能用|能刷|支持|支付宝)/;

function weave(body: string) {
  for (const [pattern, replacement] of IN_PLACE) {
    if (pattern.test(body)) return body.replace(pattern, replacement);
  }
  if (/baan\s*ying/i.test(body)) return body.replace(/baan\s*ying/i, (name) => `${CITY}${name}`);
  if (/^店里/.test(body)) return `这家${CUISINE}${body}`;
  if (STORE_SUBJECT.test(body)) return `这家${CUISINE}${body}`;
  if (/^(?:商场|购物中心)/.test(body)) return `${CITY}${body}`;
  const measured = body.match(/这(?:几)?[道口碗份杯盘]/);
  if (measured) return body.replace(measured[0], `${CITY}${measured[0]}`);
  const dish = [...collectFullDishNames({ sourceTexts: [body] }), ...DRINKS]
    .filter((name) => body.includes(name))
    .sort((a, b) => body.indexOf(a) - body.indexOf(b) || b.length - a.length)[0];
  if (dish) {
    const at = body.indexOf(dish);
    const before = body.slice(0, at);
    const after = body.slice(at + dish.length);
    if (!before && !/^(?:和|跟|、|配(?!料)|加|\+)/.test(after)) {
      return `${CITY}这${/奶|茶|汁/.test(dish) ? "杯" : "道"}${body}`;
    }
    if (!/[的个些]$/.test(before)) return `${before}${CITY}的${dish}${after}`;
    if (!after && /^[^，。！？]{2,8}的$/.test(before)) return `${CITY}这${/奶|茶|汁/.test(dish) ? "杯" : "道"}${body}`;
  }
  const opener = body.match(/^(?:这次|今天|下次|没想到|居然|竟然|原来)/)?.[0];
  if (opener) {
    const link = opener === "下次" ? `来${CITY}` : /这次|今天/.test(opener) ? `在${CITY}` : `${CITY}这家`;
    return `${opener}${link}${body.slice(opener.length)}`;
  }
  if (/^(?:一家|两个|我们|和|跟|带|陪|坐|边)/.test(body)) return `在${CITY}${body}`;
  return `${CITY}这家${body}`;
}

const DISH_WORD =
  "炒?空心菜|青?咖喱|菠萝炒饭|炒饭|芒果|糯米饭|滑蛋饭|青柠|鲈鱼|蒜炒|蒜香|虾|河虾|大头虾|冬阴功|酸甜酱|蟹肉|牛肉|粉红奶|泰奶|泰式奶茶";
const PLACE_THEN_DISH = new RegExp(
  `(asoke?|terminal\\s*21|siam\\s*center|central\\s*world|one\\s*bangkok)\\s*(?=(?:${DISH_WORD}))`,
  "i",
);
const AREA_THEN_CUISINE = /(asoke?)\s*(?=泰餐)/i;

/**
 * asok and the mall are places, not part of a dish name: asok炒空心菜脆甜可口 → asok这家炒空心菜脆甜.
 * The area gets 区 where there is room. A line that is too long gives up a filler word first.
 */
export function separatePlaceFromDish(line: string, fits: (text: string) => boolean) {
  const found = line.match(PLACE_THEN_DISH) ?? line.match(AREA_THEN_CUISINE);
  if (!found) return line;
  const before = line.slice(0, found.index);
  const place = found[1];
  const after = line.slice((found.index ?? 0) + found[0].length);
  const area = AREA_SPELLINGS.test(place);
  const shorter = after.replace(/真的|特别|非常|十分|可口|超级/g, "");
  const shortest = shorter.replace("炒空心菜", "空心菜").replace("河虾冬阴功汤", "冬阴功").replace(/的(?=\p{Script=Han}{1,2}很)/u, "");
  const options = [after, shorter, shortest].flatMap((rest) => [
    ...(area ? [`${before}${place}区这家${rest}`] : []),
    `${before}${place}这家${rest}`,
  ]);
  return options.find(fits) ?? (area ? `${place}这家${CUISINE}超好吃` : line);
}

const fitsMain = (text: string) => countCoverUnits(text) <= COVER_MAIN_LIMIT;
const fitsSub = (text: string) => countCoverUnits(text) <= COVER_SUB_LIMIT;

function separateOnCover(cover: { title: string; subtitle: string }) {
  const tidy = (line: string, fits: (text: string) => boolean) => {
    const repaired = repairHeadline(line);
    return separatePlaceFromDish(fits(repaired) ? repaired : line, fits);
  };
  return { title: tidy(cover.title, fitsMain), subtitle: tidy(cover.subtitle, fitsSub) };
}

/** Any leading 🇹🇭 or emoji stays first. A line that already has a place word is returned unchanged. */
export function ensurePlaceKeyword(text: string, branch?: string) {
  if (!text.trim() || hasPlaceKeyword(text, branch)) return text;
  const lead = text.match(/^(?:[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}\uFE0F\u200D]|\s)+/u)?.[0] ?? "";
  return `${lead}${weave(text.slice(lead.length))}`;
}

export function ensureTitlePlaceKeywords<T extends readonly string[]>(titles: T, branch?: string): T {
  const next = titles.map((title) => ensurePlaceKeyword(title, branch));
  // Two added openings in one batch do not read the same. Taken in text order, so the result does not depend on slot order.
  const order = titles.map((_, index) => index).sort((a, b) => (titles[a] < titles[b] ? -1 : 1));
  for (const [opening, other] of [["曼谷这家", "这家泰餐"], ["曼谷这道", "曼谷的"]] as const) {
    const added = order.filter((index) => next[index].includes(opening) && !titles[index].includes(opening.slice(2)));
    for (const index of added.slice(1)) next[index] = next[index].replace(opening, other);
  }
  return next as unknown as T;
}

/** Both lines within their limits, and one place word, in the main line or the subtitle, wherever it fits. */
export function ensureCoverPlaceKeyword(input: { title: string; subtitle: string }, branch?: string) {
  // Before the length check: a line that is too long would otherwise become 曼谷泰餐推荐.
  const cover = fitCoverLength(separateOnCover(input));
  if (hasPlaceKeyword(cover.title, branch) || hasPlaceKeyword(cover.subtitle, branch)) return cover;
  const title = ensurePlaceKeyword(cover.title, branch);
  if (countCoverUnits(title) <= COVER_MAIN_LIMIT) return { ...cover, title };
  const subtitle = ensurePlaceKeyword(cover.subtitle, branch);
  if (subtitle && countCoverUnits(subtitle) <= COVER_SUB_LIMIT) return { ...cover, subtitle };
  return { ...cover, subtitle: `在${CITY}吃的这顿${CUISINE}` };
}

/**
 * The client's list for the cover's main line, given at 12:21 on 30 Dec 2026. Printed exactly as written here.
 * It is longer than the list for titles and caption (lib/branches/registry.ts), so the cover draws its own spelling.
 */
const COVER_PLACES: Record<string, readonly string[]> = {
  centralwOrld: ["centralworld", "Centralworld", "尚泰中心"],
  "Siam Center": ["Siam Center", "siam center", "siamcenter", "暹罗中心", "暹罗商圈", "siam区", "暹罗区"],
  "terminal 21": ["terminal 21", "terminal21", "Terminal 21", "Terminal21", "Asok", "asok", "asok区"],
  "one bangkok": ["one bangkok", "onebangkok", "Onebangkok", "One bangkok", "One Bangkok", "壹曼谷"],
};

export function coverSearchPlaces(branch?: string) {
  const { name } = mallText(branch);
  return COVER_PLACES[name] ?? [name];
}

/** One place for this cover, each with the same chance. A new version gets another one than the last cover had. */
export function pickCoverPlace(branch?: string, previousCover = "", random: () => number = Math.random) {
  const places = coverSearchPlaces(branch);
  const others = places.filter((place) => !previousCover.startsWith(`曼谷${place}`));
  return others[Math.floor(random() * others.length)] ?? places[0];
}

export type PlaceWord = "cuisine" | "city" | "mall" | "area";
/** Which place word each title of one post uses. The cover has its own line (lib/cover/search-title.ts). */
export type PlaceWordPlan = { titles: [PlaceWord, PlaceWord, PlaceWord] };

const PLACE_WORDS: readonly PlaceWord[] = ["cuisine", "city", "mall"];

function shuffled<T>(items: readonly T[], random: () => number) {
  const next = [...items];
  for (let index = next.length - 1; index > 0; index -= 1) {
    const other = Math.floor(random() * (index + 1));
    [next[index], next[other]] = [next[other], next[index]];
  }
  return next;
}

/**
 * Drawn once per post. The 3 titles get 3 different words in random order, one of them always the mall, so the
 * mall is there even under a cover with no words.
 * A store with an area name draws from 4 words: the area then takes the place of 泰餐 or 曼谷 in 2 posts out of 3.
 */
export function pickPlaceWordPlan(branch?: string, random: () => number = Math.random): PlaceWordPlan {
  const titles = shuffled(PLACE_WORDS, random) as PlaceWordPlan["titles"];
  // Every store makes the same number of draws, so the later random choices do not depend on the store.
  const titleArea = random();
  if (!areaOf(branch)) return { titles };
  const replaced: PlaceWord | "" = titleArea < 1 / 3 ? "cuisine" : titleArea < 2 / 3 ? "city" : "";
  return {
    titles: titles.map((word) => (word === replaced ? "area" : word)) as PlaceWordPlan["titles"],
  };
}

export function hasMall(text: string, branch?: string) {
  const mall = mallText(branch);
  return new RegExp(mall.spaced, "i").test(text) || text.includes(mall.chineseStem);
}

/** 曼谷 as the city of a trip (来曼谷玩, 曼谷的朋友) stays 曼谷. Anywhere else a closer place can stand in its place. */
const CITY_AS_PLACE = /曼谷(?!旅|自由|之|行|玩|几|第|朋友|人|最|本地|当地|天|街|市|的(?:朋友|第|最|天|街))/;

/** The same line with the mall or area name in it, or null when no spot reads naturally. */
function withPlace(text: string, place: string) {
  const swaps: ReadonlyArray<readonly [RegExp, string]> = [
    [/曼谷(?=baan\s*ying)/i, `${place}的`],
    // 逛街顺路吃的泰餐 → 逛terminal 21顺路吃的泰餐
    [/逛(?:街|商场)(?=顺路|顺便|顺道)/, `逛${place}`],
    [CITY_AS_PLACE, place],
    // 商场里的一家泰餐 → terminal 21里的一家泰餐, and asok商场里的一家泰餐 for the area
    [/(?:购物)?商场里(?!面)/, AREA_SPELLINGS.test(place) ? `${place}商场里` : `${place}里`],
    [/(?=这(?:家|间|[道口碗份杯盘]|一?顿))/, place],
    [/(来|去)吃泰餐/, `$1${place}吃泰餐`],
    [/吃泰餐/, `在${place}吃泰餐`],
    [/(?=一家泰餐)/, place],
    [/(^|的)泰餐/, `$1${place}泰餐`],
  ];
  const swap = swaps.find(([pattern]) => pattern.test(text));
  return swap ? repairHeadline(text.replace(swap[0], swap[1])) : null;
}

/** 小红书 counts a Latin letter, digit, or space as half a character and stops a title at 20. */
export function titleLength(text: string) {
  return [...text].reduce((sum, char) => sum + (char.charCodeAt(0) < 128 ? 0.5 : 1), 0);
}
export const MAX_TITLE_LENGTH = 20;

/** 泰餐 or 曼谷 missing from all 3 titles while two carry the other one: one of those two changes over. */
function spreadPlaceWords(titles: readonly string[], plan: PlaceWordPlan, branch?: string): readonly string[] {
  let next = titles;
  for (const [id, word, other] of [["cuisine", CUISINE, CITY], ["city", CITY, CUISINE]] as const) {
    if (!plan.titles.includes(id) || next.some((title) => title.includes(word))) continue;
    if (next.filter((title) => title.includes(other)).length < 2) continue;
    const change = (title: string) =>
      id === "city"
        ? title.replace(/这家泰餐(?:厅|店(?!员|长|里))?的?/, `${CITY}这家`)
        : title
            .replace(/曼谷这家(?=很|真|太|超|有|可以|能|让)/, `这家${CUISINE}`)
            .replace(/曼谷这(?:家(?!店(?!员|长|里)|餐)|道|杯)的?/, `这家${CUISINE}的`);
    const at = next.findIndex(
      (title) => !hasMall(title, branch) && !hasArea(title, branch) && change(title) !== title && titleLength(change(title)) <= MAX_TITLE_LENGTH,
    );
    if (at >= 0) next = next.map((title, index) => (index === at ? change(title) : title));
  }
  return next;
}

/** Puts `place` into the title that drew the word, else the next free title it fits. Null when it fits none. */
function placeInTitles(titles: readonly string[], place: string, drawn: number, branch?: string) {
  for (const index of titles.map((_, at) => (drawn + at) % titles.length)) {
    if (hasMall(titles[index], branch) || hasArea(titles[index], branch)) continue;
    const named = withPlace(titles[index], place);
    if (named && titleLength(named) <= MAX_TITLE_LENGTH) return titles.map((title, at) => (at === index ? named : title));
  }
  return null;
}

/**
 * The model tends to write only 泰餐 and 曼谷, so the mall, and the area when a title drew it, are checked here.
 * The mall is guaranteed: when no title can take it, the title that drew it becomes a plain line with the mall.
 */
export function ensurePlanInTitles<T extends readonly string[]>(
  titles: T,
  mall: string,
  plan: PlaceWordPlan,
  branch?: string,
  /** The diner's points, for a mall title that says more than where the meal was. */
  points: readonly string[] = [],
): T {
  const area = areaOf(branch);
  let next: readonly string[] = area ? titles.map((title) => title.replace(AREA_SPELLINGS, area)) : titles;
  if (!next.some((title) => hasMall(title, branch))) {
    const drawn = plan.titles.indexOf("mall");
    const point = points.find((line) => !next.some((title, at) => at !== drawn && title.includes(line)));
    const named = point ? `${mall}这家的${point.replace(/^店里/, "")}` : "";
    const plain = named && !/的[很有可]/.test(named) && titleLength(named) <= MAX_TITLE_LENGTH ? named : `在${mall}吃的这顿${CUISINE}`;
    next =
      placeInTitles(next, mall, drawn, branch) ??
      next.map((title, at) => (at === drawn ? plain : title));
  }
  const areaAt = plan.titles.indexOf("area");
  if (area && areaAt >= 0 && !next.some((title) => hasArea(title, branch))) {
    next = placeInTitles(next, area, areaAt, branch) ?? next;
  }
  return spreadPlaceWords(next, plan, branch).map((title) =>
    separatePlaceFromDish(repairHeadline(title), (text) => titleLength(text) <= MAX_TITLE_LENGTH),
  ) as unknown as T;
}

export function formatPlaceKeywordRule(branch?: string) {
  const mall = mallText(branch).name;
  const area = areaOf(branch);
  return `PLACE WORD — HARD RULE, checked on every post. Place words: 泰餐 / 曼谷 / ${mall}.
Each of the 3 titles contains one place word, and the 3 titles use 3 different ones. One title always names the mall. THIS ROUND PLACE WORDS says which title uses which. subTitle needs no place word: the website writes 曼谷 + place + 泰餐 or 美食 above it on the cover.
Weave it into the customer's own point so it still sounds spoken: 这家泰餐的店员很热情 / 曼谷这道咖喱蟹肉太下饭了 / ${mall}这家的冬阴功很开胃. The mall is only where the restaurant is: do not say they went shopping unless they wrote it. Do not put the word in the same position in all 3 titles, and do not bolt it on with ｜, a colon, or a comma. This rule wins over any line that says a place word or the mall is optional.${
    area
      ? `\n${area} is one more place word for this store: the area it is in. Write it only in the title that THIS ROUND PLACE WORDS gives it to, e.g. ${area}这家泰餐很下饭. It is a place, so a dish never follows it directly: ${area}这家炒空心菜很脆甜, not ${area}炒空心菜很脆甜. Do not add a station, an exit, or a distance.`
      : ""
  }`;
}

export function formatPlaceWordPlan(plan: PlaceWordPlan, mall: string, branch?: string, area = areaOf(branch)) {
  const word: Record<PlaceWord, string> = { cuisine: CUISINE, city: CITY, mall, area };
  return `THIS ROUND PLACE WORDS: title 1 uses ${word[plan.titles[0]]}; title 2 uses ${word[plan.titles[1]]}; title 3 uses ${word[plan.titles[2]]}. The website writes the main line on the cover itself: 曼谷 + place + 泰餐 or 美食. Still write mainTitle, but the reader sees only subTitle, so give subTitle the strongest supported point, clear without mainTitle: 咖喱蟹肉配米饭刚刚好, not 配米饭刚刚好.`;
}
