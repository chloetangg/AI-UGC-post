import { COVER_MAIN_LIMIT } from "@/lib/cover/cover-length";
import { countCoverUnits } from "@/lib/cover/cover-rules";
import { negativeNoteAspects } from "@/lib/evidence-priority";

/** The words after the place. The client's list, 30 Dec 2026. */
export const COVER_FOOD_WORDS = ["美食", "泰餐", "好吃的泰餐", "泰餐推荐", "必吃泰餐"] as const;
/** These say nothing about the taste, for a guest who did not like the food. */
const NEUTRAL_FOOD_WORDS = ["美食", "泰餐"] as const;

function pick<T>(items: readonly T[], random: () => number) {
  return items[Math.floor(random() * items.length)] ?? items[0];
}

/**
 * The main line on every cover: 曼谷 + place + food word, such as 曼谷通罗好吃的泰餐. Drawn here, not written by the model.
 * Every combination within the cover limit comes up equally often, so a long place with only two food words is not
 * repeated all the time. A new version of a post gets another line than `previous`.
 * 好吃 is not on both lines: with it in `subtitle`, the main line has another food word.
 */
export function pickCoverSearchTitle(
  input: { places: readonly string[]; foods?: readonly string[]; note?: string; previous?: string; subtitle?: string },
  random: () => number = Math.random,
) {
  const dislikedFood = negativeNoteAspects(input.note ?? "").has("food");
  const praised = [...COVER_FOOD_WORDS, ...(input.foods ?? [])].filter((food) => !food.includes("好吃") || !input.subtitle?.includes("好吃"));
  const foods = dislikedFood ? NEUTRAL_FOOD_WORDS : praised;
  const previous = (input.previous ?? "").split("/")[0].trim();
  const titles = input.places
    .flatMap((place) => foods.map((food) => `曼谷${place}${food}`))
    .filter((title) => countCoverUnits(title) <= COVER_MAIN_LIMIT && title !== previous);
  return pick(titles, random) ?? `曼谷${input.places[0]}美食`;
}
