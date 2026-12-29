import { customerBannedEmoji } from "@/lib/caption-emoji";
import { hasMall, MAX_TITLE_LENGTH, titleLength } from "@/lib/place-keyword";
import { pickTitleEmoji, TITLE_ENDS_ON_DISH } from "@/lib/title-formats";

const FLAG = "🇹🇭";
const FLAG_LENGTH = 2;
const EMOJI = /\p{Extended_Pictographic}[\p{Emoji_Modifier}\uFE0F\u200D]*/gu;

const withoutFlag = (title: string) => title.replace(/[\u{1F1E6}-\u{1F1FF}]/gu, "").trim();
const withoutEmoji = (title: string) => title.replace(EMOJI, "").trim();
const hasEmoji = (title: string) => withoutEmoji(title) !== title.trim();

/** Fewer characters, same point: degree words first, then the emoji, then one whole clause. */
function shorten(title: string, limit: number) {
  if (titleLength(title) <= limit) return title;
  const light = title.replace(/真的(?=很|挺|太|超|好)/g, "").replace(/(?<!很|挺|有点)(?:特别|非常|十分)(?=\p{Script=Han}{2})(?!的)/gu, "很");
  const plain = withoutEmoji(light);
  const clauses = plain.split(/[，,。！!？?]/).map((part) => part.trim()).filter((part) => titleLength(part) >= 5);
  return [light, plain, ...clauses].find((line) => titleLength(line) <= limit) ?? "";
}

/**
 * The last step for the 3 titles, after every rewrite: at most 20 characters with emoji, one title opens with 🇹🇭, at least one
 * has an emoji, and at least one has neither. A diner who asked for no emoji gets none, the flag included.
 */
export function finishTitleMarks<T extends readonly string[]>(
  titles: T,
  options: { note?: string; previousTitles?: readonly string[]; mall: string; branch?: string },
  random: () => number = Math.random,
): T {
  const spare = (title: string) => (hasMall(title, options.branch) ? `在${options.mall}吃的这顿泰餐` : "在曼谷吃的这顿泰餐");
  const fit = (title: string, limit: number) => shorten(title, limit) || spare(title);
  let next = titles.map((title) => fit(withoutFlag(title), MAX_TITLE_LENGTH));
  if (customerBannedEmoji(options.note ?? "")) return next.map(withoutEmoji) as unknown as T;

  const shortest = next.map((_, at) => at).sort((a, b) => titleLength(next[a]) - titleLength(next[b]));
  if (next.every(hasEmoji)) {
    const longest = shortest[shortest.length - 1];
    next = next.map((title, at) => (at === longest ? withoutEmoji(title) : title));
  }
  if (!next.some(hasEmoji)) {
    const at = shortest.find((index) => pickTitleEmoji(next[index])) ?? shortest[0];
    const emoji = pickTitleEmoji(next[at]) || "😊";
    const base = fit(next[at], MAX_TITLE_LENGTH - 2);
    next = next.map((title, index) => (index !== at ? title : TITLE_ENDS_ON_DISH.test(base) ? `${emoji}${base}` : `${base}${emoji}`));
  }

  const plain = next.filter((title) => !hasEmoji(title)).length;
  const open = next.map((_, at) => at).filter((at) => plain > 1 || hasEmoji(next[at]));
  const roomy = open.filter((at) => titleLength(next[at]) + FLAG_LENGTH <= MAX_TITLE_LENGTH);
  const pool = roomy.length > 0 ? roomy : open;
  // Title 1 does not open with the flag twice in a row.
  const turned = options.previousTitles?.[0]?.trimStart().startsWith(FLAG) ? pool.filter((at) => at !== 0) : pool;
  const from = turned.length > 0 ? turned : pool;
  const flagged = from[Math.floor(random() * from.length)] ?? from[0];
  return next.map((title, at) => (at === flagged ? `${FLAG}${fit(title, MAX_TITLE_LENGTH - FLAG_LENGTH)}` : title)) as unknown as T;
}
