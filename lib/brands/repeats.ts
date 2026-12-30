import { isBrandComplaint } from "@/lib/brands/complaints";
import { sentenceSpans } from "@/lib/caption-story";

/** Things a short post says once. `rest` goes with the clause it belongs to: 离BTS很近，吃饭很方便. */
const ONCE: Array<{ topic: RegExp; rest?: RegExp }> = [
  { topic: /bts|thong ?lo|通罗站/i, rest: /^(?:过来|过去|来|吃饭|交通|出行|位置)*(?:也|都)?(?:很|超|好|真|特别|挺)?方便/ },
  { topic: /小朋友|孩子|宝宝/ },
  { topic: /店员|服务员|老板/ },
];
const TAIL = /[。！？!?\s\p{Extended_Pictographic}\uFE0F\u200D]+$/u;

/** Drops a clause on a topic that an earlier sentence already covered. A complaint, and the last 3 sentences left, always stay. */
export function dropSecondMentions(story: string) {
  // 坐BTS过来很方便，离BTS通罗很近 says the station twice in one breath.
  let text = story
    .replace(/坐 ?BTS(?:过来|过去|来)([^，,。！？!?\n]{0,4}方便)[，,](离[^，,。！？!?\n]{2,20}近)/giu, "$2，过来$1")
    .replace(/(离[^，,。！？!?\n]{2,20}近)[，,]坐 ?BTS(?:过来|过去|来)([^，,。！？!?\n]{0,4}方便)/giu, "$1，过来$2");
  for (const { topic, rest } of ONCE) {
    const spans = sentenceSpans(text);
    const first = spans.findIndex(({ start, end }) => topic.test(text.slice(start, end)));
    if (first < 0) continue;
    let left = spans.length;
    for (const { start, end } of spans.slice(first + 1).reverse()) {
      const sentence = text.slice(start, end);
      if (!topic.test(sentence) || isBrandComplaint(sentence)) continue;
      const tail = sentence.match(TAIL)?.[0] ?? "";
      const clauses = sentence.slice(0, sentence.length - tail.length).split(/[，,]/);
      const kept = clauses.filter((clause) => !topic.test(clause) && !rest?.test(clause.trim()));
      if (!kept.length) {
        if (left <= 3) continue;
        left -= 1;
      }
      text = `${text.slice(0, start)}${kept.length ? `${kept.join("，")}${tail || "。"}` : ""}${text.slice(end)}`;
    }
  }
  return text.trim();
}

/** People the guest wrote about. The model sometimes puts them in a title only. */
const PEOPLE = [/小朋友|孩子|宝宝/, /店员|服务员|老板|服务/, /家人|爸妈|爸爸|妈妈|老人|长辈/, /朋友(?!推荐)|同事|闺蜜/];

/** Adds the guest's own short clause (小朋友也很喜欢) when the caption left that person out. Complaints are not added here. */
export function keepGuestPeople(story: string, note: string) {
  const clauses = note
    .split(/[。！？!?\n；;，,、]+/)
    .map((clause) => clause.replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, "").trim().replace(/^(?:不过|但是|而且|还有|然后)/, ""));
  return PEOPLE.reduce((text, person) => {
    // 小朋友 is not 朋友.
    const about = (value: string) => person.test(person.source.startsWith("朋友") ? value.replace(/小朋友/g, "") : value);
    const own = clauses.find((clause) => about(clause) && clause.length >= 5 && clause.length <= 16 && !isBrandComplaint(clause));
    if (!own || about(text)) return text;
    return `${text}${/[。！？!?]$/.test(text) ? "" : " "}${own}。`;
  }, story.trim());
}

const PEOPLE_OR_PLACE = /小朋友|孩子|宝宝|店员|服务|老板|装修|环境|氛围|bts|thong ?lo|通罗站/i;

function readUnits(story: string, dishNames: string[]) {
  const units = sentenceSpans(story).map(({ start, end }) => story.slice(start, end).trim());
  // 芒果特别香甜 is about 芒果糯米饭 as well.
  const words = [...new Set(dishNames.flatMap((name) => [name, name.slice(0, 2)]))];
  return { units, isDish: units.map((unit) => words.some((word) => unit.includes(word))) };
}

function joinUnits(units: string[]) {
  return units.reduce((text, unit) => `${text}${/[。！？!?]$/.test(text) ? "" : " "}${unit}`);
}

/** Dish, staff, dish becomes dish, dish, staff: a line on people or the place that stands between dishes moves behind the last one. */
export function groupDishes(story: string, dishNames: string[]) {
  const { units, isDish } = readUnits(story, dishNames);
  const first = isDish.indexOf(true);
  const last = isDish.lastIndexOf(true);
  const moves = units.map(
    (unit, at) => at > first && at < last && !isDish[at] && PEOPLE_OR_PLACE.test(unit) && !isBrandComplaint(unit),
  );
  if (first < 0 || !moves.includes(true)) return story;
  const order = [
    ...units.filter((_, at) => at <= last && !moves[at]),
    ...units.filter((_, at) => moves[at]),
    ...units.slice(last + 1),
  ];
  return joinUnits(order);
}

/** A layout never puts two dishes in different paragraphs: then the food is one paragraph and the rest the next. */
export function keepDishesInOneParagraph(story: string, dishNames: string[]) {
  const paragraphs = story.split(/\n{2,}/).map((paragraph) => readUnits(paragraph, dishNames));
  const split = paragraphs.some(({ isDish }, at) => at > 0 && isDish[0] && paragraphs[at - 1].isDish.at(-1));
  if (!split) return story;
  const { units, isDish } = readUnits(story, dishNames);
  const last = isDish.lastIndexOf(true);
  return [units.slice(0, last + 1), units.slice(last + 1)].filter((part) => part.length).map(joinUnits).join("\n\n");
}

/**
 * The model sometimes ends a line, or a reason used as a label (冬阴功海鲜妈妈面来泰国必点), without a full stop. Without one,
 * the next dish runs into it: 来泰国一定要点咖喱炒蟹的蟹肉特别鲜甜.
 */
export function closeSentences(story: string, dishNames: string[], reasons: string[]) {
  const lines = story
    .split("\n")
    .map((line) => (/[\p{Script=Han}A-Za-z0-9）)]$/u.test(line.trim()) ? `${line.trim()}。` : line))
    .join("\n");
  if (!dishNames.length || !reasons.length) return lines;
  const dish = dishNames.join("|");
  const glued = new RegExp(`((?:${dish})[^，,。！？!?\\n\\p{Extended_Pictographic}]{0,6}(?:${reasons.join("|")}))(?=${dish})`, "gu");
  return lines.replace(glued, "$1。");
}
