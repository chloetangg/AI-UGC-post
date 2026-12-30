import { isBrandComplaint } from "@/lib/brands/complaints";
import type { BrandEmojis } from "@/lib/brands/types";
import { countEmojis } from "@/lib/caption-emoji";

const EMOJI = "\\p{Extended_Pictographic}\\uFE0F?(?:\\u200D\\p{Extended_Pictographic}\\uFE0F?)*";
const FLAGS = /[\u{1F1E6}-\u{1F1FF}]+/gu;

function matching(emojis: BrandEmojis, text: string) {
  return emojis.match.find((row) => new RegExp(row.words).test(text))?.emoji;
}

/** The words an emoji belongs to: the sentence it ends, or the one it opens. */
function wordsAround(text: string, start: number, end: number) {
  const breaks = new RegExp(`[。！？!?\\n]|${EMOJI}`, "u");
  const before = text.slice(0, start).split(breaks).at(-1)?.trim() ?? "";
  return { before, words: before || (text.slice(end).split(breaks)[0]?.trim() ?? "") };
}

/** Only emoji of the brand's list stay: another one becomes the list's emoji for its sentence. None on a complaint. */
export function keepBrandEmojis(emojis: BrandEmojis, text: string) {
  return text.replace(FLAGS, "").replace(new RegExp(`(${EMOJI})([ \\t]*)`, "gu"), (all, emoji: string, space: string, at: number, whole: string) => {
    const { before, words } = wordsAround(whole, at, at + all.length);
    if (isBrandComplaint(words)) return before && !/[，,、]$/.test(before) ? "。" : "";
    const plain = emoji.replace(/\uFE0F/g, "");
    return `${emojis.list.includes(plain) ? plain : (matching(emojis, words) ?? emojis.fallback)}${space}`;
  });
}

/** At least one of the titles has an emoji: one that names something on the list, or else the first. */
export function ensureTitleEmoji(emojis: BrandEmojis, titles: string[]) {
  if (titles.some((title) => countEmojis(title) > 0)) return titles;
  const found = titles.findIndex((title) => matching(emojis, title));
  const at = Math.max(found, 0);
  return titles.map((title, index) => (index === at ? `${title}${matching(emojis, title) ?? emojis.fallback}` : title));
}
