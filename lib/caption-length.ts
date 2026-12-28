import { sentenceSpans } from "@/lib/caption-story";
import { chineseFullDishName } from "@/lib/cover/dish-names";
import { contradictsNote } from "@/lib/evidence-priority";
import { stripGeneratedLocationTime } from "@/lib/locations";

/** The shortest post tells 3 sentences. A post this short is one paragraph. */
export const MIN_CAPTION_SENTENCES = 3;

/** What the diner ticked under "enjoy most", as a spoken line. `told` finds a caption that already says it. */
const ENJOYED: Record<string, { told: RegExp; lines: readonly string[] }> = {
  店员服务热情周到: { told: /服务|店员/, lines: ["店员也很热情，服务很周到。", "店员的服务很周到，人也很热情。"] },
  餐厅风格有满满的家庭式温馨氛围: { told: /温馨|家的感觉|家庭|氛围/, lines: ["店里的氛围很温馨，很有家的感觉。", "店里很有家的感觉，氛围很温馨。"] },
  店里菜品选择丰富: { told: /选择|菜单很|菜品/, lines: ["店里的菜选择也很多。", "菜品选择很丰富，可以慢慢挑。"] },
  食物味道正宗美味: { told: /正宗/, lines: ["这顿吃下来，味道很正宗。", "整体味道很正宗，也很好吃。"] },
  有中文菜单: { told: /中文/, lines: ["店里有中文菜单，点菜很方便。", "有中文菜单，点菜方便很多。"] },
  支付可以使用支付宝: { told: /支付宝/, lines: ["付款可以用支付宝，很方便。", "可以用支付宝付款，很方便。"] },
  餐厅面积很大: { told: /很大|宽敞|空间|地方/, lines: ["餐厅的空间也很大。", "店里地方很大。"] },
};

/** Dish reasons that are a label on the form, not a sentence. The others read as they are. */
const REASON_LINES: Record<string, string> = {
  河虾冬阴功汤大头虾大只量足: "河虾冬阴功汤里的大头虾很大只，量也很足",
  河虾冬阴功汤浓浓的奶香味: "河虾冬阴功汤有浓浓的奶香味",
  酸甜酱炒河虾虾个头很大: "酸甜酱炒河虾的虾个头很大",
  滑蛋饭适合儿童: "滑蛋饭小朋友也适合吃",
};

const pickOne = <T,>(items: readonly T[], random: () => number) => items[Math.floor(random() * items.length)] ?? items[0];

/** The lines a short story may get for what the diner ticked. */
export function enjoyedLines(enjoyMost: readonly string[]) {
  return enjoyMost.flatMap((item) => ENJOYED[item]?.lines ?? []);
}

export function storySentenceCount(caption: string) {
  return sentenceSpans(stripGeneratedLocationTime(caption)).length;
}

/**
 * Brings a short story up to `min` sentences, using only what the diner picked and the story has not said yet:
 * another recommended dish first, then what they enjoyed. With nothing left to say, it stays as it is.
 */
export function ensureMinimumStory(
  caption: string,
  answers: { note?: string; dishes: readonly string[]; recommendTo: readonly string[]; enjoyMost: readonly string[] },
  min = MIN_CAPTION_SENTENCES,
  random: () => number = Math.random,
) {
  let count = sentenceSpans(caption).length;
  if (!caption.trim() || count >= min) return caption;
  const allowed = (line: string) => !contradictsNote(line, answers.note ?? "");
  const names = answers.dishes.map((dish) => chineseFullDishName(dish) || dish);
  const tells = (name: string) => caption.includes(name) || (name.includes("冬阴功") && caption.includes("冬阴功"));
  const dishLines = names
    .filter((name) => !tells(name))
    .map((name) => {
      const reason = answers.recommendTo.find((item) => item.includes(name) && allowed(item));
      return reason ? `${REASON_LINES[reason] ?? reason}。` : "";
    })
    .filter(Boolean);
  const enjoyed = answers.enjoyMost
    .filter((item) => ENJOYED[item] && allowed(item) && !ENJOYED[item].told.test(caption))
    .map((item) => pickOne(ENJOYED[item].lines, random));
  const added: string[] = [];
  for (const line of [...dishLines, ...enjoyed]) {
    if (count >= min) break;
    added.push(line);
    count += 1;
  }
  if (added.length === 0) return caption;
  const story = caption.trimEnd();
  const closed = /[。！？!?]$|\p{Extended_Pictographic}\uFE0F?$/u.test(story) ? story : `${story}。`;
  return `${closed}\n\n${added.join("")}`;
}

/** A story of 3 sentences or fewer is one paragraph. The Location & Time block keeps its own lines. */
export function joinShortStory(caption: string) {
  const story = stripGeneratedLocationTime(caption).trim();
  if (!story || !caption.startsWith(story) || sentenceSpans(story).length > MIN_CAPTION_SENTENCES) return caption;
  const joined = story
    .split(/\s*\n\s*/)
    .filter(Boolean)
    .reduce((text, part) => `${text}${/[。！？!?]$/.test(text) ? "" : /\p{Extended_Pictographic}\uFE0F?$/u.test(text) ? " " : "。"}${part}`);
  return `${joined}${caption.slice(story.length)}`;
}
