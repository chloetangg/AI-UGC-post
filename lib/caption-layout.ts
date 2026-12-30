import { sentenceSpans } from "@/lib/caption-story";
import { collectFullDishNames } from "@/lib/cover/dish-names";

export const CAPTION_LAYOUTS = ["one-block", "short-open", "long-then-aside", "two-halves", "dish-list", "uneven-three"] as const;
export type CaptionLayoutId = (typeof CAPTION_LAYOUTS)[number];

const LAYOUT_PROMPT: Record<CaptionLayoutId, string> = {
  "one-block": "ONE paragraph only, 3–5 sentences told in one breath. captionParagraphs has exactly 1 item.",
  "short-open": "2 paragraphs. The first is one short line, a reaction or a small true detail. The second holds the rest in 2–4 sentences.",
  "long-then-aside": "2 paragraphs. The first has 3–4 sentences and carries the meal. The second is 2 short sentences on something other than a dish.",
  "two-halves": "2 paragraphs of about 2–3 sentences each. The second one starts from something other than the room or the service.",
  "dish-list": "One short paragraph about the visit, then one sentence for each of 2–3 dishes, next to each other. Each dish sentence starts with that dish's name. They are shown as a list with an emoji in front of each line.",
  "uneven-three": "3 paragraphs of clearly different lengths: 1 sentence, then 3 sentences, then 2.",
};

const LAYOUT_BLOCKS: Record<CaptionLayoutId, number> = {
  "one-block": 1,
  "short-open": 2,
  "long-then-aside": 2,
  "two-halves": 2,
  "dish-list": 3,
  "uneven-three": 3,
};

function blocksOf(caption: string) {
  return caption
    .split(/\n\s*\n/)
    .filter((block) => block.trim() && !/^\s*(?:📍|⏰|就在\s*📍|这家分店就在📍|喜欢泰餐的快来📍|赶紧码住📍|Baan ?Ying\s*\n)/iu.test(block)).length;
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
Sentences that each introduce one dish stay together in ONE paragraph. Never give each dish its own paragraph. A short closing line such as 下次准备带老婆来 belongs at the end of the paragraph before it, never alone.
Do not write the stock shape: one paragraph per dish, then a last paragraph about the room and the service. If the room or the service is worth saying, it may come first, sit in the middle, or be left out.
The story has at least 3 full sentences. With only 3 sentences, write ONE paragraph whatever the layout says; split into paragraphs only from 4 sentences on.
Write about 2–3 dishes at most. Every sentence is complete: never stop at a stub such as 最后用 / 对了 / 然后是.`;
}

/** A story this long is a wall of text in one paragraph, whatever layout was drawn. */
const LONG_STORY = 80;
/** A last sentence this long, such as one on the staff, the room, and the visit as a whole, is a paragraph of its own. */
const LONG_SENTENCE = 20;

function hanCount(text: string) {
  return text.match(/\p{Script=Han}/gu)?.length ?? 0;
}

/** Where this layout would like to start a new paragraph, as sentence positions. */
function breaksFor(id: CaptionLayoutId, count: number, long: boolean): number[] {
  switch (id) {
    case "one-block":
      return count <= 6 && !long ? [] : [count - 2];
    case "short-open":
      return [1];
    case "long-then-aside":
      return [count - 2];
    case "dish-list":
    case "two-halves":
      return [Math.ceil(count / 2)];
    case "uneven-three":
      return [1, count - 2];
  }
}

const DRINK = /粉红奶|泰奶|泰式奶茶/;

function dishesIn(sentence: string) {
  return [...collectFullDishNames({ sourceTexts: [sentence] }), ...(sentence.match(DRINK) ?? [])];
}

/**
 * The breaks nearest to the ones asked for that read well: two dish sentences are never pulled apart, only the opening
 * may stand alone, and the last paragraph has at least 2 sentences or one long one.
 */
function readableBreaks(units: string[], wanted: number[]) {
  const dish = units.map((unit) => dishesIn(unit).length > 0);
  const lastStart = hanCount(units.at(-1) ?? "") >= LONG_SENTENCE ? units.length - 1 : units.length - 2;
  const chosen: number[] = [];
  for (const target of wanted) {
    const from = chosen.at(-1) ?? 0;
    const open = units
      .map((_, at) => at)
      .filter((at) => at > 0 && at <= lastStart && !(dish[at - 1] && dish[at]) && (from === 0 || at - from >= 2))
      .sort((a, b) => Math.abs(a - target) - Math.abs(b - target) || a - b);
    if (open[0] !== undefined) chosen.push(open[0]);
  }
  return chosen;
}

const EMOJI_END = /\p{Extended_Pictographic}[\p{Emoji_Modifier}\uFE0F\u200D]*$/u;

const EMOJI = /\p{Extended_Pictographic}[\p{Emoji_Modifier}\uFE0F\u200D]*/gu;

const LEANS_BACK = /^\p{Extended_Pictographic}?\uFE0F?(?:口感|味道|吃起来|吃着|喝起来|配着|拌着|配饭|拌饭|一口|这道|它|而且|所以|不过|也|还|连)/u;

function joinSentence(text: string, sentence: string) {
  return EMOJI_END.test(text) ? `${text} ${sentence}` : `${text}${sentence}`;
}

function joinAll(sentences: string[]) {
  return sentences.reduce((text, sentence) => (text ? joinSentence(text, sentence) : sentence), "");
}

/** The sentence without emoji. One that ended on an emoji gets its full stop. */
function withoutEmoji(sentence: string) {
  const plain = sentence
    .replace(/(?<=\p{Script=Han})\p{Extended_Pictographic}[\p{Emoji_Modifier}\uFE0F\u200D]*[ \t]+/gu, "。")
    .replace(EMOJI, "")
    .trim();
  return /[。！？!?]$/.test(plain) ? plain : `${plain}。`;
}

const DISH_EMOJI: Record<string, string> = {
  河虾冬阴功汤: "🍤",
  咖喱蟹肉: "🦀",
  炒空心菜: "🥬",
  菠萝炒饭: "🍍",
  芒果糯米饭: "🥭",
  滑蛋饭: "🍳",
  青柠蒸鲈鱼: "🐟",
  蒜炒虾仁: "🍤",
  酸甜酱炒河虾: "🍤",
  青咖喱牛肉: "🍛",
};
const CLOSING = /^\P{Script=Han}*(?:下次|以后|下回|改天|还会再来|会再来|还想再来)/u;
const ABOUT_PLACE = /店里|店员|服务|环境|氛围|餐厅|空间|菜单|支付宝|位置/;
const SUMS_UP = /下次|以后|下回|再来|还会|满意|满足|推荐|总之|整体|这顿/;
const MAX_STORY_EMOJI = 4;

/**
 * 🐟这道鱼很好吃。 / 🥭芒果糯米饭超香。 on lines of their own, with the rest of the story around them. Null when there are
 * no 2 neighbouring sentences about one dish each, or when the diner wants no emoji.
 */
function dishList(units: string[]) {
  if (!units.some((unit) => /\p{Extended_Pictographic}/u.test(unit))) return null;
  const single = units.map((unit) => {
    const names = dishesIn(unit);
    return names.length === 1 && DISH_EMOJI[names[0]] && !/只选一道/.test(unit) ? names[0] : "";
  });
  let best = { start: 0, end: 0 };
  for (let start = 0; start < units.length; start += 1) {
    let end = start;
    while (end < units.length && single[end] && !single.slice(start, end).includes(single[end])) end += 1;
    if (end - start > best.end - best.start) best = { start, end };
  }
  const size = best.end - best.start;
  if (size < 2 || size > MAX_STORY_EMOJI - 1) return null;
  const before = units.slice(0, best.start);
  const after = units.slice(best.end);
  if (after.length === 1 && hanCount(after[0]) < LONG_SENTENCE) {
    // One short line left over would stand alone. A line about the room or the service can go before the dishes. Anything else,
    // such as 一家人都吃得很满意，下次还会再来, has to come last, so that story is not made into a list.
    if (!ABOUT_PLACE.test(after[0]) || SUMS_UP.test(after[0])) return null;
    const [line] = after.splice(0);
    before.push(before.length > 0 ? line : line.replace(STRAY_ALSO, "$1"));
  }
  let spare = MAX_STORY_EMOJI - size;
  const calm = (sentences: string[]) =>
    joinAll(
      sentences.map((sentence) => {
        const used = sentence.match(EMOJI)?.length ?? 0;
        if (used > spare) return withoutEmoji(sentence);
        spare -= used;
        return sentence;
      }),
    );
  const lines = units.slice(best.start, best.end).map((unit, index) => `${DISH_EMOJI[single[best.start + index]]}${withoutEmoji(unit)}`);
  return [calm(before), lines.join("\n"), calm(after)].filter(Boolean).join("\n\n");
}

/** 咸香里带着点鲜，一下就记住了。 after a dish sentence is still about that dish, although it does not name it. */
const TASTE = /咸|酸|甜|辣|鲜|香|脆|嫩|软|浓|入味|开胃|下饭|汤底|酱汁|锅气|嚼劲/;

function continuesDish(previous: string, sentence: string) {
  return (
    dishesIn(previous).length > 0 &&
    dishesIn(sentence).length === 0 &&
    TASTE.test(sentence) &&
    !ABOUT_PLACE.test(sentence) &&
    !SUMS_UP.test(sentence) &&
    !CLOSING.test(sentence)
  );
}

/** Groups the finished sentences by this round's layout. No sentence is added, dropped, or reworded. */
export function applyCaptionLayout(story: string, id: CaptionLayoutId) {
  // 口感也很软。 and 配着饭吃刚好。 have no subject of their own, so they stay beside the sentence they continue.
  const units = sentenceSpans(story)
    .map((span) => story.slice(span.start, span.end).trim())
    .reduce<string[]>((list, sentence) => {
      const previous = list.at(-1);
      if (previous && (LEANS_BACK.test(sentence) || continuesDish(previous, sentence))) list[list.length - 1] = joinSentence(previous, sentence);
      else list.push(sentence);
      return list;
    }, []);
  if (units.length < 2) return story;
  // A story of 3 sentences is too short to break up.
  if (sentenceSpans(story).length <= 3) return joinAll(units);
  if (id === "dish-list") {
    const list = dishList(units);
    if (list) return list;
  }
  const long = hanCount(story) > LONG_STORY;
  const starts = [0, ...readableBreaks(units, breaksFor(id, units.length, long))];
  // Nothing but dishes, one after another: a list is the only way to give a long story some air.
  if (long && starts.length === 1) {
    const list = dishList(units);
    if (list) return list;
  }
  return starts.map((start, index) => joinAll(units.slice(start, starts[index + 1]))).join("\n\n");
}

const ONLY_POSITION = /^(\P{Script=Han}*)(?:餐厅|店|这家店)?的?位置(也|真的|还)?((?:很|挺|蛮|超|非常|比较)?(?:方便|好找)[的了]?[。！!]?)$/u;
const STRAY_ALSO =
  /^((?:(?!连|再|什么|谁|怎么|一点|都|也|还|，|,)[^。！？!?\n]){1,9})(?:也|还)(?=很|挺|蛮|真|特别|超|非常|比较|太|好吃|好喝|开胃|新鲜|方便|舒服|热情)/u;

/**
 * 位置也很方便。 opened a post after the words before it were taken out. A line about the location is no opening, so it moves
 * to the end of the story, and an opening sentence does not say 也 when nothing came before it.
 */
export function repairOpening(story: string) {
  const sentences = sentenceSpans(story).map((span) => ({ ...span, text: story.slice(span.start, span.end).trim() }));
  const first = sentences[0];
  if (!first) return story;
  const place = first.text.match(ONLY_POSITION);
  if (place && sentences.length > 1 && !ONLY_POSITION.test(sentences[1].text)) {
    const rest = sentences.slice(1).map((sentence) => sentence.text);
    const line = `餐厅的位置${place[2] ?? "也"}${place[3]}`;
    const closing = CLOSING.test(rest.at(-1) ?? "") ? rest.splice(-1) : [];
    return repairOpening(joinAll([...rest, /[。！!]$/.test(line) ? line : `${line}。`, ...closing]));
  }
  return `${story.slice(0, first.start)}${story.slice(first.start).replace(STRAY_ALSO, "$1")}`;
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
