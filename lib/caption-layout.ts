import { sentenceSpans } from "@/lib/caption-story";

export const CAPTION_LAYOUTS = ["one-block", "short-open", "long-then-aside", "two-halves", "loose-lines", "uneven-three"] as const;
export type CaptionLayoutId = (typeof CAPTION_LAYOUTS)[number];

const LAYOUT_PROMPT: Record<CaptionLayoutId, string> = {
  "one-block": "ONE paragraph only, 3–5 sentences told in one breath. captionParagraphs has exactly 1 item.",
  "short-open": "2 paragraphs. The first is one short line, a reaction or a small true detail. The second holds the rest in 2–4 sentences.",
  "long-then-aside": "2 paragraphs. The first has 3–4 sentences and carries the meal. The second is one short leftover remark, as if added afterwards.",
  "two-halves": "2 paragraphs of about 2–3 sentences each. The second one starts from something other than the room or the service.",
  "loose-lines": "4–5 short lines, one sentence per paragraph, uneven lengths, some only a few words.",
  "uneven-three": "3 paragraphs of clearly different lengths: 1 sentence, then 3 sentences, then 1–2.",
};

const LAYOUT_BLOCKS: Record<CaptionLayoutId, number> = {
  "one-block": 1,
  "short-open": 2,
  "long-then-aside": 2,
  "two-halves": 2,
  "loose-lines": 4,
  "uneven-three": 3,
};

function blocksOf(caption: string) {
  return caption
    .split(/\n\s*\n/)
    .filter((block) => block.trim() && !/^\s*(?:📍|⏰|就在\s*📍|这家分店就在📍|喜欢泰餐的快来📍|赶紧码住📍|Baan Ying\s*\n)/iu.test(block)).length;
}

/** Any layout, except those with as many paragraphs as the previous post. */
export function pickCaptionLayout(previousCaption = "", random: () => number = Math.random): CaptionLayoutId {
  const previous = previousCaption.trim() ? blocksOf(previousCaption) : 0;
  const pool = CAPTION_LAYOUTS.filter((id) => LAYOUT_BLOCKS[id] !== previous);
  return pool[Math.floor(random() * pool.length)] ?? "two-halves";
}

export function formatCaptionLayout(id: CaptionLayoutId) {
  return `THIS ROUND LAYOUT — this overrides every other paragraph rule and habit above.
${LAYOUT_PROMPT[id]}
Do not write the stock shape: one paragraph per dish, then a last paragraph about the room and the service. If the room or the service is worth saying, it may come first, sit in the middle, or be left out.
The story has at least 3 full sentences. With only 3 sentences, write ONE paragraph whatever the layout says; split into paragraphs only from 4 sentences on.
Write about 2–3 dishes at most. Every sentence is complete: never stop at a stub such as 最后用 / 对了 / 然后是.`;
}

function sizesFor(id: CaptionLayoutId, count: number): number[] {
  if (count <= 1) return [count];
  switch (id) {
    case "one-block":
      return count <= 6 ? [count] : [count - 2, 2];
    case "short-open":
      return [1, count - 1];
    case "long-then-aside":
      return [count - 1, 1];
    case "two-halves":
      return [Math.ceil(count / 2), Math.floor(count / 2)];
    case "loose-lines":
      return count <= 5 ? Array<number>(count).fill(1) : [1, 2, 1, count - 4];
    case "uneven-three":
      return count >= 4 ? [1, count - 2, 1] : [count - 1, 1];
  }
}

const EMOJI_END = /\p{Extended_Pictographic}[\p{Emoji_Modifier}\uFE0F\u200D]*$/u;

const LEANS_BACK = /^\p{Extended_Pictographic}?\uFE0F?(?:口感|味道|吃起来|吃着|喝起来|配着|拌着|配饭|拌饭|一口|这道|它|而且|所以|不过|也|还|连)/u;

function joinSentence(text: string, sentence: string) {
  return EMOJI_END.test(text) ? `${text} ${sentence}` : `${text}${sentence}`;
}

/** Groups the finished sentences by this round's layout. No sentence is added, dropped, moved, or reworded. */
export function applyCaptionLayout(story: string, id: CaptionLayoutId) {
  // 口感也很软。 and 配着饭吃刚好。 have no subject of their own, so they stay beside the sentence they continue.
  const sentences = sentenceSpans(story)
    .map((span) => story.slice(span.start, span.end).trim())
    .reduce<string[]>((units, sentence) => {
      const previous = units.at(-1);
      if (previous && LEANS_BACK.test(sentence)) units[units.length - 1] = joinSentence(previous, sentence);
      else units.push(sentence);
      return units;
    }, []);
  if (sentences.length < 2) return story;
  // A story of 3 sentences is too short to break up.
  if (sentenceSpans(story).length <= 3) return sentences.reduce((text, sentence) => joinSentence(text, sentence));
  let at = 0;
  return sizesFor(id, sentences.length)
    .filter((size) => size > 0)
    .map((size) => {
      const group = sentences.slice(at, at + size);
      at += size;
      return group.reduce((text, sentence) => (text ? joinSentence(text, sentence) : sentence), "");
    })
    .join("\n\n");
}

const STUB = /^(?:最后|然后|另外|还有|接着|顺便|再|以及)*(?:用|点了?|配|来|吃|是|有|上|加|选了?|要)?$/u;

/** A sentence, clause, or title that opens with 的 lost the words before it. 的确 and 的士 are words of their own. */
export function dropOrphanParticle(text: string) {
  return text.replace(/(^|[\n。！？!?，,；;])([^\S\n]*)的+(?!确|士)(?=\p{Script=Han}|[A-Za-z])/gu, "$1$2");
}

/** 最后用。 says nothing and goes. 对了。 was meant to run into the next sentence, so it gets its comma back. */
export function repairSentenceStubs(caption: string) {
  return caption
    .replace(/(^|[。！？!?\n\s])((?:哦|啊|噢)?对了|话说|说起来|说真的)[。！!]\s*(?=\p{Script=Han})/gu, "$1$2，")
    .split(/(\n+)/)
    .map((part) =>
      part
        .split(/(?<=[。！？!?])/u)
        .filter((sentence) => {
          const plain = sentence.replace(/[\s。！？!?，、]/g, "");
          return !plain || !STUB.test(plain);
        })
        .join(""),
    )
    .join("")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
