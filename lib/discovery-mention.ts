import { sentenceSpans } from "@/lib/caption-story";
import type { DiscoverySource } from "@/types/content";

type Mention = {
  /** The fixed words, as the pipeline carries them. The 🍠 goes in at the very end: an emoji mid-word would be read as a sentence end. */
  phrase: string;
  example: string;
  /** Used only when the model left the phrase out. */
  fallback: string;
};

const ONLINE: Mention = { phrase: "网上评价很高分", example: "看网上评价很高分就来试试", fallback: "看网上评价很高分就来试试。" };

const MENTIONS: Partial<Record<DiscoverySource, Mention>> = {
  Rednote: { phrase: "小红薯推荐", example: "看到小红薯推荐来的", fallback: "看到小红薯推荐来的。" },
  "Google Maps": ONLINE,
  Dianping: ONLINE,
  "Friend recommendation": { phrase: "朋友推荐", example: "朋友推荐过来的", fallback: "朋友推荐过来的。" },
  "Walk-in": { phrase: "路过进店", example: "路过进店，没想到挺好吃", fallback: "这次是路过进店的。" },
};

const PHRASE = /小🍠推荐|小红薯推荐|小红书推荐|网上评价很高分|朋友推荐|路过进店/u;

/** The diner already wrote how they came. 推荐冬阴功 recommends a dish, so 推荐 alone does not count. */
const OWN_REASON = new RegExp(
  [
    "(?:朋友|同事|同学|家人|老婆|老公|妈妈|爸爸|姐姐|妹妹|哥哥|弟弟|闺蜜|网友|别人|导游|酒店)[^。！？!?，,\\n]{0,8}(?:推荐|介绍|说|提过|安利|带)",
    "(?:推荐|介绍)(?:我们?|过)?来",
    "路过|听说|慕名|刷到|搜到|查到|种草|攻略|网上|小红书|小红薯|大众点评|点评|谷歌",
    "google|rednote|xiaohongshu|dianping|tiktok|instagram|facebook",
    "recommended by|friends? (?:recommended|told|suggested)|walked? (?:in|by|past)|passing by|passed by|heard about|found (?:it|this|them) (?:on|online)",
    "เพื่อน(?:แนะนำ|บอก)|เดินผ่าน|ผ่านมา|เห็นรีวิว",
  ].join("|"),
  "iu",
);

const CHANCE = 1 / 3;

/** The words this post works in, or "" for none: about one post in three, and never two in a row for one diner. */
export function pickDiscoveryMention(
  input: { source?: string; note?: string; previousCaption?: string },
  random: () => number = Math.random,
) {
  const mention = MENTIONS[input.source as DiscoverySource];
  if (!mention) return "";
  if (OWN_REASON.test(input.note ?? "") || PHRASE.test(input.previousCaption ?? "")) return "";
  return random() < CHANCE ? mention.phrase : "";
}

function mentionFor(phrase: string) {
  return Object.values(MENTIONS).find((mention) => mention.phrase === phrase);
}

export function formatDiscoveryMention(phrase: string) {
  const mention = mentionFor(phrase);
  if (!mention) return "";
  return `HOW THEY FOUND THE PLACE — the diner told us, so it is a fact for this round.
Work the exact words「${mention.phrase}」into captionParagraphs once, inside one short natural clause, e.g. ${mention.example}. Keep those words unchanged and word the rest your own way. It can open the post or sit in the middle; it is a passing remark, not the subject. How they came and a dish are two sentences: never 看到小红薯推荐来的餐厅，芒果糯米饭很好吃.
Use it only in captionParagraphs. Never put it in titles, mainTitle, subTitle, or hashtags. Do not add a score, a review count, or the name Google or 大众点评.`;
}

/** Puts the phrase in when the model or the clean-up lost it, and keeps only the first when it comes twice. */
export function ensureDiscoveryMention(caption: string, phrase: string) {
  const mention = mentionFor(phrase);
  if (!mention) return caption;
  const first = caption.indexOf(phrase);
  if (first < 0) return `${mention.fallback}${caption.trimStart()}`;
  if (caption.indexOf(phrase, first + phrase.length) < 0) return caption;
  let seen = false;
  return sentenceSpans(caption)
    .map((span, index, spans) => {
      const from = index === 0 ? 0 : spans[index - 1].end;
      const text = caption.slice(from, span.end);
      if (!text.includes(phrase)) return text;
      if (!seen) {
        seen = true;
        return text;
      }
      const end = text.match(/[。！？!?\p{Extended_Pictographic}\uFE0F]+$/u)?.[0] ?? "";
      const rest = text.slice(0, text.length - end.length).split("，").filter((clause) => !clause.includes(phrase));
      return rest.length > 0 ? `${rest.join("，")}${end}` : (text.match(/^\s*/)?.[0] ?? "");
    })
    .join("")
    .trimEnd();
}

/** 小红薯推荐 becomes 小🍠推荐 once nothing else will touch the caption. */
export function finishDiscoveryMention(caption: string, phrase: string) {
  return phrase === MENTIONS.Rednote?.phrase ? caption.replaceAll(phrase, "小🍠推荐") : caption;
}
