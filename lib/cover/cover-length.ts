import { isNaturalCoverChinese } from "@/lib/cover/cover-natural";
import { countCoverUnits } from "@/lib/cover/cover-rules";
import { isNegativeClause } from "@/lib/evidence-priority";

/** Hard limits for what is drawn on a cover, in cover units (one Chinese character = 1). */
export const COVER_MAIN_LIMIT = 10;
export const COVER_SUB_LIMIT = 15;
const MIN_UNITS = 4;

const SAFE_MAIN = "曼谷泰餐推荐";
const SAFE_SUB = "这顿吃下来很满足";
const PLACE = /泰餐|曼谷|central\s*world|siam\s*center|terminal\s*21|one\s*bangkok/i;

/** One complete short clause of a line that is too long. Never a cut in the middle of a clause. */
function shortClause(line: string, limit: number, other: string) {
  const trimmed = line.replace(/真的|非常|特别|十分/g, "");
  const clauses = [
    trimmed,
    ...line.split(/[。！？!?\n；;，,、｜|]+|(?<=\p{Script=Han})\s+(?=\p{Script=Han})/u).map((part) => part.trim()),
  ].filter((part) => {
    const units = countCoverUnits(part);
    return units >= MIN_UNITS && units <= limit && part !== other && isNaturalCoverChinese(part) && !isNegativeClause(part);
  });
  return clauses.find((part) => PLACE.test(part)) ?? clauses[0];
}

/** Last length check before a cover is drawn, whatever step wrote the line. */
export function fitCoverLength(cover: { title: string; subtitle: string }) {
  let { title, subtitle } = cover;
  if (countCoverUnits(title) > COVER_MAIN_LIMIT) title = shortClause(title, COVER_MAIN_LIMIT, subtitle) ?? SAFE_MAIN;
  if (countCoverUnits(subtitle) > COVER_SUB_LIMIT) subtitle = shortClause(subtitle, COVER_SUB_LIMIT, title) ?? SAFE_SUB;
  return { title, subtitle };
}
