import type { BrandConfig } from "@/lib/brands/types";
import type { CaptionLayoutId } from "@/lib/caption-layout";
import { sentenceSpans } from "@/lib/caption-story";
import { HUMAN_STYLES, type HumanStyleId } from "@/lib/human-style/library";

/** How a caption begins. "visit" is the 这次来……吃 that every post fell into. */
const OPENINGS = {
  visit: "the visit itself, with the restaurant's name in the first sentence.",
  dish: "one dish, right away: what was good about it. No sentence before it, and no restaurant name yet.",
  feeling: "a short exclamation on how the meal felt, in your own words. No restaurant name and no dish yet.",
  liked: "something they liked that is not a dish: the staff, the room, or how easy it is to get there, whichever they mentioned. If they mentioned none, open on the strongest thing they said.",
  reader: "a short line to the reader, as to a friend, about what this place is good for, such as 来曼谷想吃蟹肉的看这里！ Use other words than this example.",
} as const;
type OpeningId = keyof typeof OPENINGS;

/** What follows the opening. The dishes always stay together: food, staff, food again reads as a jumble. */
const ORDERS = {
  "dishes-first": "all the dishes, one after another. Only then the staff, the children, the room or the location, together.",
  "place-first": "the staff, the children, the room or the location, together. Only then all the dishes, one after another. End on a dish.",
} as const;
type OrderId = keyof typeof ORDERS;

/** The Baan Ying writing styles that fit a warm, excited friend. The quiet ones, and Travel, are left out. */
const VOICES = ["foodie", "chatty", "story", "playful", "emotional"] as const satisfies readonly HumanStyleId[];
type VoiceId = (typeof VOICES)[number];

/** A few words to a friend before the line on the staff or the room. "" is none. */
const ASIDES = ["偷偷跟你们说，", "对了，", "必须夸一下，", "", ""] as const;

export type Variety = { opening: OpeningId; order: OrderId; voice: VoiceId; aside: string };

function pick<T>(items: readonly T[], random: () => number) {
  return items[Math.floor(random() * items.length)] ?? items[0];
}

/** The opening of the last version, read from its first sentence. */
function openingOf(brand: BrandConfig, caption: string, dishNames: string[]): OpeningId | "" {
  const span = sentenceSpans(caption)[0];
  if (!span) return "";
  const first = caption.slice(span.start, span.end);
  if (/看这里|看过来|姐妹|朋友们|想吃/.test(first)) return "reader";
  const named = new RegExp(brand.spellings?.name.words ?? brand.postRules.name, "iu").test(first);
  // 今天在Kin Kin吃得很开心 reads the same as 这次来Kin Kin吃.
  if (named || /[来在].{0,14}吃/.test(first)) return "visit";
  if (dishNames.some((dish) => first.includes(dish)) || /炒饭|炒蟹|咖喱蟹|妈妈面|皮皮虾|糯米饭|煎蛋|鱿鱼|空心菜/.test(first)) return "dish";
  if (/店员|老板|服务|装修|环境|bts|thonglor|通罗/i.test(first)) return "liked";
  return "feeling";
}

/** Another opening and another voice than in the last version. */
export function pickVariety(
  brand: BrandConfig,
  input: { layout: CaptionLayoutId; previousCaption: string; previousVoice?: string; dishNames: string[] },
  random: () => number = Math.random,
): Variety {
  const list = input.layout === "dish-list";
  const last = openingOf(brand, input.previousCaption, input.dishNames);
  // A list keeps its dishes together, after an opening of its own.
  const openings = (Object.keys(OPENINGS) as OpeningId[]).filter((id) => id !== last && !(list && id === "dish"));
  const opening = pick(openings, random);
  // After a dish come the other dishes.
  const order = opening === "dish" ? "dishes-first" : pick(Object.keys(ORDERS) as OrderId[], random);
  return {
    opening,
    order,
    aside: order === "dishes-first" ? pick(ASIDES.filter((words) => !words || !input.previousCaption.includes(words)), random) : "",
    voice: pick(VOICES.filter((id) => id !== input.previousVoice), random),
  };
}

/** The guest's dishes in a random order that starts with another dish than the last version did. */
export function shuffleDishes(brand: BrandConfig, dishes: string[], previousCaption: string, random: () => number = Math.random) {
  if (!brand.variety || dishes.length < 2) return dishes;
  const next = [...dishes];
  for (let i = next.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [next[i], next[j]] = [next[j], next[i]];
  }
  const place = (en: string) => {
    const dish = brand.q2.find((option) => option.en === en);
    const at = (names: Array<string | undefined>) =>
      Math.min(...names.map((name) => (name && previousCaption.includes(name) ? previousCaption.indexOf(name) : Infinity)));
    const full = at([dish?.zh, dish?.promptZh, ...(dish?.coverZh ?? "").split("/")]);
    // 芒果又香又甜，糯米饭很软 names 芒果糯米饭 in two halves, so its first two characters count as well.
    return full < Infinity ? full : at([dish?.zh.slice(0, 2)]);
  };
  const last = dishes.reduce((best, dish) => (place(dish) < place(best) ? dish : best));
  if (next[0] === last && place(last) < Infinity) next.push(...next.splice(0, 1));
  return next;
}

export function formatVariety(brand: BrandConfig, { opening, order, voice, aside }: Variety) {
  const style = HUMAN_STYLES[voice];
  return `THIS ROUND'S SHAPE - follow it, so that two posts for one guest do not read alike
- Open on ${OPENINGS[opening]}
- Then: ${ORDERS[order]} Never dish, staff, dish. A general line about the food (分量大, 海鲜新鲜, 泰国风味) stands before the dishes or joins one of them.${aside ? `\n- Lead into the staff or the room with ${aside} if they mentioned one of them.` : ""}
- Who is writing: ${style.persona} ${style.vocabularyBehavior.join("; ")}. Rhythm: ${style.sentenceRhythm.variation}. Feeling: ${style.emotionBehavior.join("; ")}. It is still the brand's tone, and it adds no facts.
- Write about the dishes in the order they are listed above, not in an order of your own.
- The dishes read as one flowing passage, not as separate notes. Two dishes may share a sentence, as in 来泰国一定要点的冬阴功海鲜妈妈面和咖喱炒蟹都很好吃，蟹肉特别鲜甜 (an example of the flow, not words to copy). Every sentence ends with 。, ！ or an emoji before the next dish begins.
- Do not give the dishes the same sentence frame (dish name, one good point, emoji). Let one be a longer sentence, one a short remark, or start from the taste and name the dish after it.
- ${opening === "visit" ? `Name ${brand.postRules.name} in the opening.` : `Name ${brand.postRules.name} once, in a later sentence, where it belongs to what is said, such as ${brand.postRules.name}的店员很热情. Never as a tag at the end (是${brand.postRules.name}的店哦), and do not write 这次来${brand.postRules.name}吃 or 今天在${brand.postRules.name}吃.`}
- Do not say when they ate (今天, 昨天, 周末) unless they said so.
- The rules on complaints and on naming a dish or the location only once come before this shape.`;
}
