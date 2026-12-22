import { chineseFullDishName, OFFICIAL_COVER_DISHES } from "@/lib/cover/dish-names";
import { DISH_RECOMMENDATION_REASONS } from "@/lib/recommendation-reasons";

const MAX_STORY_DISHES = 3;
const OTHER_TOPIC = /老板|服务|店员|环境|氛围|餐厅|朋友|家人|老婆|老公|妈妈/;

type StoryInput = {
  recommendedDishes: string[];
  recommendedDishOther: string;
  recommendTo: string[];
  diningExperienceNote: string;
};

function namesOf(dish: string) {
  const full = chineseFullDishName(dish);
  const official = OFFICIAL_COVER_DISHES.find((item) => item.full === full);
  return [full, dish, ...(official?.aliases ?? []).filter((alias) => /\p{Script=Han}/u.test(alias))].filter(Boolean);
}

function mentions(text: string, dish: string) {
  return namesOf(dish).some((name) => text.includes(name));
}

function belongsTo(reason: string, dish: string) {
  const own = (DISH_RECOMMENDATION_REASONS as Record<string, readonly string[]>)[dish] ?? [];
  return own.includes(reason) || mentions(reason, dish);
}

/** Drops the clauses about dishes this post leaves out, with the taste clauses that hang on them. */
function noteWithout(note: string, dropped: string[], kept: string[]) {
  return note
    .split(/(?<=[。！？!?\n])/u)
    .map((sentence) => {
      const end = sentence.match(/[。！？!?\n]+$/u)?.[0] ?? "";
      let dropping = false;
      const clauses = sentence
        .slice(0, sentence.length - end.length)
        .split(/[，,；;]/u)
        .filter((clause) => {
          if (kept.some((dish) => mentions(clause, dish)) || OTHER_TOPIC.test(clause)) dropping = false;
          else if (dropped.some((dish) => mentions(clause, dish))) dropping = true;
          return !dropping;
        });
      return clauses.some((clause) => clause.trim()) ? `${clauses.join("，")}${end}` : "";
    })
    .join("")
    .trim();
}

/**
 * A post talks about 2–3 dishes even when the diner picked more. Dishes they wrote about come first, the rest are
 * drawn at random, so a regenerate can bring in another one. Three or fewer are left as they are.
 */
export function pickStoryScope(input: StoryInput, random: () => number = Math.random): StoryInput {
  const other = input.recommendedDishOther.trim();
  const picked = [...new Set(input.recommendedDishes.filter((dish) => dish !== "Others"))];
  const all = other ? [...picked, other] : picked;
  if (all.length <= MAX_STORY_DISHES) return input;
  const note = input.diningExperienceNote ?? "";
  const written = all.filter((dish) => mentions(note, dish)).slice(0, MAX_STORY_DISHES);
  const rest = all.filter((dish) => !mentions(note, dish));
  const target = Math.max(written.length, random() < 0.5 ? 2 : MAX_STORY_DISHES);
  const kept = [...written];
  while (kept.length < target && rest.length > 0) {
    kept.push(...rest.splice(Math.floor(random() * rest.length), 1));
  }
  const dropped = all.filter((dish) => !kept.includes(dish));
  const keepsOther = Boolean(other) && kept.includes(other);
  return {
    recommendedDishes: input.recommendedDishes.filter((dish) => (dish === "Others" ? keepsOther : kept.includes(dish))),
    recommendedDishOther: keepsOther ? input.recommendedDishOther : "",
    recommendTo: input.recommendTo.filter(
      (reason) => !dropped.some((dish) => belongsTo(reason, dish)) || kept.some((dish) => belongsTo(reason, dish)),
    ),
    diningExperienceNote: noteWithout(note, dropped, kept),
  };
}
