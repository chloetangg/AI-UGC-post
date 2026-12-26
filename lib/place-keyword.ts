import { mallText } from "@/lib/branches/mall-text";
import { countCoverUnits } from "@/lib/cover/cover-rules";
import { collectFullDishNames } from "@/lib/cover/dish-names";

/**
 * Every post title, and the text on every cover, names the cuisine (泰餐), the city (曼谷), or this store's mall.
 * The prompt asks for it. This file is the last check: a line that still has none gets one woven in.
 */
const CUISINE = "泰餐";
const CITY = "曼谷";
const MAX_MAIN_UNITS = 10;
const MAX_SUB_UNITS = 15;

export function hasPlaceKeyword(text: string, branch?: string) {
  if (text.includes(CUISINE) || text.includes(CITY)) return true;
  const mall = mallText(branch);
  return new RegExp(mall.spaced, "i").test(text) || text.includes(mall.chineseStem);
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

/** One place word on the cover is enough, in the main line or the subtitle, wherever it fits. */
export function ensureCoverPlaceKeyword(cover: { title: string; subtitle: string }, branch?: string) {
  if (hasPlaceKeyword(cover.title, branch) || hasPlaceKeyword(cover.subtitle, branch)) return cover;
  const title = ensurePlaceKeyword(cover.title, branch);
  if (countCoverUnits(title) <= MAX_MAIN_UNITS) return { ...cover, title };
  const subtitle = ensurePlaceKeyword(cover.subtitle, branch);
  if (subtitle && countCoverUnits(subtitle) <= MAX_SUB_UNITS) return { ...cover, subtitle };
  return { ...cover, title };
}

export function formatPlaceKeywordRule(branch?: string) {
  const mall = mallText(branch).name;
  return `PLACE WORD — HARD RULE, checked on every post. Place words: 泰餐 / 曼谷 / ${mall}.
Each of the 3 titles contains at least one place word. The cover text (mainTitle or subTitle) contains at least one place word.
One is enough. Weave it into the customer's own point so it still sounds spoken: 这家泰餐的店员会帮忙剥虾 / 曼谷这道咖喱蟹肉太下饭了 / 逛完${mall}来吃刚刚好 (only if they shopped there). Do not use the same place word or the same position in all 3 titles, and do not bolt it on with ｜, a colon, or a comma. This rule wins over any line that says a place word is optional.`;
}
