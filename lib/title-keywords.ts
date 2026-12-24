import { isUnnaturalHeadline } from "@/lib/cover/cover-natural";

export const PRIMARY_BANGKOK_TITLE_KEYWORDS = [
  "曼谷必吃",
  "曼谷美食推荐",
  "曼谷美食攻略",
  "曼谷吃什么",
  "曼谷探店",
  "曼谷泰餐",
  "曼谷泰菜",
  "曼谷餐厅",
  "曼谷吃饭",
  "曼谷美食",
] as const;

export const SECONDARY_BANGKOK_TITLE_KEYWORDS = [
  "曼谷餐厅推荐",
  "曼谷旅行美食",
  "曼谷逛街吃饭",
  "曼谷美食打卡",
  "曼谷美食分享",
  "曼谷泰国菜",
  "曼谷用餐",
  "泰国菜推荐",
  "泰国美食",
] as const;

export const BANGKOK_TITLE_KEYWORDS = [
  ...PRIMARY_BANGKOK_TITLE_KEYWORDS,
  ...SECONDARY_BANGKOK_TITLE_KEYWORDS,
] as const;

export type BangkokTitleKeyword = (typeof BANGKOK_TITLE_KEYWORDS)[number];

const KEYWORDS_BY_LENGTH = [...BANGKOK_TITLE_KEYWORDS].sort((a, b) => b.length - a.length);

export function stripHashtagsFromTitle(title: string) {
  return title
    .replace(/#[^\s#]+/g, "")
    .replace(/\s{2,}/g, " ")
    .replace(/\s+([，。！？、｜|])/g, "$1")
    .trim();
}

export function keywordInTitle(title: string): BangkokTitleKeyword | "" {
  return KEYWORDS_BY_LENGTH.find((keyword) => title.includes(keyword)) ?? "";
}

export function keywordsFromTitles(titles: string[]) {
  return titles.map((title) => keywordInTitle(stripHashtagsFromTitle(title))).filter(Boolean);
}

export function preferredKeywords(previousKeywords: string[] = []) {
  const previous = new Set(previousKeywords.filter(Boolean));
  const fresh = BANGKOK_TITLE_KEYWORDS.filter((keyword) => !previous.has(keyword));
  const reused = BANGKOK_TITLE_KEYWORDS.filter((keyword) => previous.has(keyword));
  return [...fresh, ...reused];
}

export function evaluateTitleKeywords(
  titles: string[],
  previousKeywords: string[] = [],
) {
  const cleaned = titles.map(stripHashtagsFromTitle);
  const keywords = cleaned.map(keywordInTitle);
  const unique = [...new Set(keywords.filter(Boolean))];
  const previous = new Set(previousKeywords.filter(Boolean));
  const freshCount = keywords.filter((keyword) => keyword && !previous.has(keyword)).length;
  const missingIndexes = keywords
    .map((keyword, index) => (keyword ? -1 : index))
    .filter((index) => index >= 0);
  const reasons: string[] = [];

  if (cleaned.length < 3) reasons.push("Need exactly 3 titles.");
  if (cleaned.some((title) => isUnnaturalHeadline(title))) {
    reasons.push("A title failed the natural Chinese check.");
  }
  if (unique.length === 0) {
    reasons.push("At least one title must naturally include a Bangkok food keyword.");
  }
  if (unique.length === 1 && keywords.filter(Boolean).length >= 3) {
    reasons.push(`All 3 titles use the same keyword: ${unique[0]}.`);
  }
  if (previous.size > 0 && freshCount < 2) {
    reasons.push("At least 2 titles must use keywords different from previousTitleKeywords.");
  }

  return {
    ok: reasons.length === 0 && cleaned.length >= 3 && unique.length >= 1,
    keywords,
    uniqueCount: unique.length,
    freshCount,
    missingIndexes,
    reasons,
  };
}

function nextUnusedKeyword(used: Set<string>, previous: Set<string>, pool: readonly string[]) {
  return (
    pool.find((keyword) => !used.has(keyword) && !previous.has(keyword)) ||
    pool.find((keyword) => !used.has(keyword)) ||
    pool[0] ||
    "曼谷美食"
  );
}

/**
 * Last-resort repair: guarantee one relevant keyword per title and keyword diversity.
 * Does not invent dishes or experiences; only inserts/replaces search keywords.
 */
export function ensureTitleKeywords(
  titles: [string, string, string],
  previousKeywords: string[] = [],
): [string, string, string] {
  const previous = new Set(previousKeywords.filter(Boolean));
  const pool = preferredKeywords(previousKeywords);
  const used = new Set<string>();

  const repaired = titles.map((raw) => {
    let title = stripHashtagsFromTitle(raw);
    let keyword: string = keywordInTitle(title);

    if (!keyword) {
      keyword = nextUnusedKeyword(used, previous, pool);
      const flag = title.startsWith("🇹🇭") ? "🇹🇭" : "";
      const rest = title.replace(/^🇹🇭\s*/, "");
      const woven = rest.startsWith(keyword) ? `${flag}${rest}` : `${flag}${keyword}｜${rest}`;
      title = isUnnaturalHeadline(woven) || isUnnaturalHeadline(rest) ? rest : woven;
      keyword = keywordInTitle(title);
    } else if (used.has(keyword)) {
      const replacement = nextUnusedKeyword(used, previous, pool);
      title = title.replace(keyword, replacement);
      keyword = keywordInTitle(title) || replacement;
    } else if (previous.has(keyword) && used.size < 2) {
      const replacement = nextUnusedKeyword(used, previous, pool);
      if (replacement !== keyword) {
        title = title.replace(keyword, replacement);
        keyword = keywordInTitle(title) || replacement;
      }
    }

    if (keyword) used.add(keyword);
    return title;
  }) as [string, string, string];

  const check = evaluateTitleKeywords(repaired, previousKeywords);
  if (check.ok || check.missingIndexes.length === 0) return repaired;
  return repaired;
}

/**
 * `lean` drops the lines already stated once in the /api/generate prompt (3 titles differ, no hashtags in titles)
 * and words the mall line the same way as EVIDENCE PRIORITY: the mall is never required.
 */
export function formatTitleKeywordRules(options: { lean?: boolean } = {}) {
  const differ = options.lean
    ? ""
    : "\nThe 3 titles must differ in angle, sentence shape, and which fact comes first. Do not write the same claim three times with different adjectives.";
  const noHashtags = options.lean ? "" : "\nNo hashtags in titles.";
  const mall = options.lean
    ? "If the titles or the cover name the mall, use the locked mall spelling. 泰餐 or 曼谷 can stand in for it. Weave it; do not stuff."
    : "Across the 3 titles + cover title + cover subtitle, the locked mall spelling must appear once if the dining location is that mall. Weave it; do not stuff.";
  return `TITLE SEARCH KEYWORDS — auxiliary only, never the topic.
Real customer input and confirmed restaurant facts outrank generic keywords. Keywords must not invent a story.
Each title is one complete spoken sentence about one real point from this visit. A search keyword may sit inside that one point only when the sentence still sounds like a person talking.
Every title carries one PLACE WORD (see PLACE WORD). It may sit inside a common search phrase: 曼谷必吃 / 曼谷美食 / 曼谷泰餐 / 曼谷吃什么 / 曼谷美食推荐 / 曼谷泰菜 / 曼谷餐厅 / 曼谷吃饭 / 曼谷美食攻略 / 曼谷探店.
One place word per title is enough. Do not add another search term on top of it.
Never join two selling points with a comma, ｜, or a colon: 支付宝方便，吃泰餐更省心 / 曼谷美食｜咖喱蟹肉很合口味.
Never glue 曼谷 onto a broken stub (曼谷超爱次来吃 / 曼谷很值得来吃 / 曼谷推荐来吃).
If the place word does not fit, reword the sentence until it does. Do not drop it and do not stuff more.
Do NOT require the same keyword in every title.
Do NOT use 必吃 / 最好吃 / 顶级 / 曼谷第一 as a title hook.${differ}
绝绝子 / 封神 / 天花板 may appear in a title only when that title's fact is already strong praise. They are never required.
Never use the same stuffed pattern in all 3 titles (e.g. 曼谷超好吃泰餐 / 曼谷超地道泰餐 / 曼谷超温馨泰餐).
Do not claim 明星 / 网红 / 排队 unless the customer wrote that.${noHashtags}
${mall}`;
}
