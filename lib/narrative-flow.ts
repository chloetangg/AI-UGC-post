import { chineseFullDishName, collectFullDishNames, OFFICIAL_COVER_DISHES } from "@/lib/cover/dish-names";
import type { CoverTitleContext } from "@/lib/cover/cover-rules";
import { DISH_RECOMMENDATION_REASONS } from "@/lib/recommendation-reasons";
import type { RecommendedDish } from "@/types/content";
import type { EvidenceMap } from "@/lib/content-lock";
import { withSentenceEnd } from "@/lib/caption-emoji";
import { mallText } from "@/lib/branches/mall-text";
import { contradictsNote, noteExperienceLine, positiveNoteText } from "@/lib/evidence-priority";

export type FactGroup = {
  id: "scene" | "experience" | "primary-dish" | "secondary-dish" | "other-dish" | "opinion";
  label: string;
  items: string[];
};

const UNIQUE_ATTRS: Array<{ marker: RegExp; label: string; dishes: string[] }> = [
  { marker: /蒜香|蒜末|蒜沫/, label: "蒜香", dishes: ["蒜炒虾仁"] },
  { marker: /Q弹/, label: "Q弹", dishes: ["蒜炒虾仁"] },
  { marker: /粘度|不会太甜/, label: "粘度/甜度", dishes: ["芒果糯米饭"] },
  { marker: /椰香|椰奶/, label: "椰香", dishes: ["青咖喱牛肉"] },
  { marker: /软烂|牛肉很软|牛肉软/, label: "软烂", dishes: ["青咖喱牛肉"] },
  { marker: /辣度(适中|后劲)/, label: "辣度", dishes: ["青咖喱牛肉"] },
  { marker: /酸辣开胃/, label: "酸辣开胃", dishes: ["河虾冬阴功汤"] },
  { marker: /奶香/, label: "奶香", dishes: ["河虾冬阴功汤"] },
  { marker: /虾很大/, label: "虾很大", dishes: ["河虾冬阴功汤"] },
  { marker: /锅气/, label: "锅气", dishes: ["菠萝炒饭"] },
  { marker: /刺少/, label: "刺少", dishes: ["青柠蒸鲈鱼"] },
  { marker: /虾酱/, label: "虾酱", dishes: ["炒空心菜"] },
];

function endingPattern() {
  return new RegExp(`整体用餐|吃下来整体|下次还|值得推荐|大家可以去|喜欢泰餐的|刚好在${mallText().name}|这个口味我比较喜欢$`);
}
const WEAK_RESTATE = /我很喜欢|这次比较喜欢|还蛮喜欢|比较有记忆点|很好吃/;

function selectedDishes(context: CoverTitleContext) {
  return (context.dishes ?? [])
    .filter((item) => item && item !== "Others")
    .map((item) => chineseFullDishName(item as RecommendedDish) || item)
    .filter(Boolean);
}

function dishesInText(text: string) {
  return collectFullDishNames({ sourceTexts: [text] });
}

function splitSentences(caption: string) {
  return caption
    .split(/(?<=[。！？!?])/)
    .map((part) => part.trim())
    .filter(Boolean);
}

function joinSentences(sentences: string[]) {
  return sentences
    .map((item) => withSentenceEnd(item))
    .join("");
}

function dishTerms(full: string) {
  const official = OFFICIAL_COVER_DISHES.find((item) => item.full === full);
  return [full, official?.cover, ...(official?.aliases ?? [])].filter((item): item is string => Boolean(item));
}

function resolveAttrDish(item: (typeof UNIQUE_ATTRS)[number], context: CoverTitleContext) {
  const selected = selectedDishes(context).filter((dish) => item.dishes.includes(dish));
  return selected[0] || item.dishes[0];
}

function evidencedDish(dish: string, context: CoverTitleContext) {
  return selectedDishes(context).includes(dish) || dishesInText(context.diningNote ?? "").includes(dish);
}

export function ownerOfPhrase(text: string, context: CoverTitleContext = {}) {
  const hay = text.trim();
  if (!hay) return "";
  for (const item of UNIQUE_ATTRS) {
    if (!item.marker.test(hay)) continue;
    return resolveAttrDish(item, context);
  }
  const reasonHits: string[] = [];
  for (const [id, reasons] of Object.entries(DISH_RECOMMENDATION_REASONS)) {
    const full = chineseFullDishName(id);
    for (const reason of reasons) {
      const attr = reason.replace(full, "");
      const matched =
        hay.includes(reason) ||
        ((context.recommendTo ?? []).includes(reason) && hay.includes(attr)) ||
        (attr.length >= 4 && hay.includes(attr));
      if (matched) reasonHits.push(full);
    }
  }
  if ([...new Set(reasonHits)].length === 1) return reasonHits[0];
  const named = dishesInText(hay);
  if (named.length === 1) return named[0];
  const clauses = `${context.diningNote ?? ""}\n${(context.recommendTo ?? []).join("，")}`.split(/[。！？!?，、；;\n]/);
  for (const clause of clauses) {
    if (!clause.includes(hay) && !hay.split(/[，、]/).some((part) => part && clause.includes(part))) continue;
    const nearby = dishesInText(clause);
    if (nearby.length === 1) return nearby[0];
  }
  return "";
}

export function buildNarrativeGroups(context: CoverTitleContext = {}, map: EvidenceMap): FactGroup[] {
  const note = context.diningNote?.trim() ?? "";
  const ownNote = positiveNoteText(note);
  const ownerLine = noteExperienceLine(note);
  const enjoy = (context.enjoyMost ?? []).filter((item) => item && item !== "其他" && !contradictsNote(item, note));
  const reasons = (context.recommendTo ?? []).filter((item) => item && item !== "其他");
  const dishes = selectedDishes(context);
  const mall = mallText(context.branch).name;
  const primary = map.primaryKind === "dish" ? map.primaryContent : map.favoriteDish || dishes[0] || "";
  const secondary = dishes.filter((dish) => dish !== primary);
  const dishReasons = (dish: string) =>
    reasons.filter((reason) => reason.includes(dish) || dishTerms(dish).some((term) => reason.includes(term)));
  const wordsForDish = (dish: string) =>
    map.customerWords.filter((word) => !/老板/.test(word) && ownerOfPhrase(word, context) === dish);
  const groups: FactGroup[] = [
    {
      id: "scene",
      label: "Experience / Scene",
      items: [
        /第一次来|第一次到这家|第一次来这家/.test(note) ? "第一次来" : "",
        new RegExp(`${mallText(context.branch).spaced}|商场|逛`, "i").test(`${note}${enjoy.join("")}`) ? `商场/${mall}` : "",
        enjoy.find((item) => /温馨|翻新|面积/.test(item)) || (/舒服|温馨/.test(ownNote) ? "氛围" : ""),
      ].filter(Boolean),
    },
    {
      id: "primary-dish",
      label: `Primary Dish ${primary}`,
      items: [primary, ...dishReasons(primary), ...wordsForDish(primary)].filter(Boolean),
    },
    {
      id: "secondary-dish",
      label: `Secondary Dish ${secondary[0] || ""}`,
      items: secondary[0] ? [secondary[0], ...dishReasons(secondary[0]), ...wordsForDish(secondary[0])] : [],
    },
    {
      id: "other-dish",
      label: "Other Dish",
      items: secondary.slice(1).flatMap((dish) => [dish, ...dishReasons(dish), ...wordsForDish(dish)]),
    },
    {
      id: "opinion",
      label: "Overall Opinion",
      items: [/老板/.test(ownerLine) ? ownerLine : "", enjoy.find((item) => /服务|支付宝|中文菜单/.test(item)) || ""].filter(Boolean),
    },
  ];
  return groups.filter((group) => group.items.length > 0);
}

export function formatNarrativeFlowRules(context: CoverTitleContext = {}, map: EvidenceMap) {
  return `${formatNarrativeFlowStaticRules()}

${formatNarrativeFlowInstance(context, map)}`;
}

/** `lean` drops the location-mode line and the dish-order line that THIS ROUND LOCATION PLAN and SPOKEN SHAPE already carry. */
export function formatNarrativeFlowStaticRules(options: { lean?: boolean } = {}) {
  const locationModes = options.lean
    ? ""
    : "\nInline: the mall and Baan Ying share one sentence inside that story, and do not come back in any wording. Standalone: do not put that place in the story; Location is appended separately. Do not add 这家店就在商场几楼.";
  const dishOrder = options.lean
    ? ""
    : "Finish a dish's taste and judgment beside its first mention. Do not return to a dish after the next one starts. One hero dish, then a shorter supporting dish. ";
  return `NARRATIVE FLOW — one meal, each fact once. Do not follow the questionnaire field order.
Start from the customer's reason for coming when they gave one. Then the dish they described most, other dishes and a drink, then the room and a closing feeling. Do not open with the mall just because the form has a branch. Do not follow the order of the form.${locationModes}
Keep 氛围 and 坐着舒服 in one place, not between dishes. A dish and the room cannot share one sentence. A summary such as 整体感觉很满意 stays at the end. A drink needs a finished clause, with no taste they did not write.
Then the dish they actually dwelled on, with the taste they wrote, in that same stretch. Other dishes and a named drink continue the meal. Do not give every item 很好吃，很推荐. A short drink note joins the previous dish. It does not appear as a final questionnaire answer.
Service, the owner, and an overall feeling they actually wrote close the meal. Do not invent 方便, 舒服, 热情, or a taste to make the ending complete.
${dishOrder}Do not say the place again if the opening already has it.
ATTRIBUTE OWNERSHIP — a taste belongs to one dish. Never move 蒜香 onto 咖喱蟹肉 or 椰香 onto 蒜炒虾仁.
${UNIQUE_ATTRS.map((item) => `${item.dishes[0]} ← ${item.label}`).join("\n")}`;
}

export function formatNarrativeFlowInstance(context: CoverTitleContext = {}, map: EvidenceMap) {
  const groups = buildNarrativeGroups(context, map);
  const groupBlock = groups
    .map((group, index) => `GROUP ${index + 1} — ${group.label}\n${group.items.map((item) => `- ${item}`).join("\n")}`)
    .join("\n\n");
  return `THIS ROUND FACT GROUPS (re-order into a natural story; do not dump every group):
${groupBlock || "none"}`;
}

function renderDishClauses(dish: string, clauses: string[]) {
  const text = clauses.join("，").replace(/^[，、的\s]+/, "").replace(/[，、\s]+$/, "");
  if (!text) return "";
  if (!dish) return text;
  let cleaned = text;
  for (const named of dishesInText(cleaned)) {
    if (named !== dish) cleaned = cleaned.split(named).join("");
  }
  cleaned = cleaned.replace(/^[，、的\s]+/, "").replace(/[，、\s]+$/, "");
  if (!cleaned) return "";
  return dishesInText(cleaned).includes(dish) ? cleaned : `${dish}${cleaned}`;
}

function sentenceNeedsAttrSplit(sentence: string, context: CoverTitleContext) {
  const named = dishesInText(sentence);
  const owners = UNIQUE_ATTRS.filter((item) => item.marker.test(sentence))
    .map((item) => resolveAttrDish(item, context))
    .filter((dish) => evidencedDish(dish, context));
  if (owners.length === 0) return false;
  return owners.some((dish) => !named.includes(dish));
}

function fixCrossDishAttributes(sentence: string, context: CoverTitleContext) {
  if (!sentenceNeedsAttrSplit(sentence, context)) return [sentence];
  const ending = sentence.match(/[。！？!?]$/)?.[0] ?? "。";
  const body = sentence.replace(/[。！？!?]$/, "").trim();
  if (!body) return [];
  const clauses = body.split(/[，、；;]|和|还有|以及/).map((part) => part.trim()).filter(Boolean);
  const buckets = new Map<string, string[]>();
  const push = (dish: string, clause: string) => {
    const key = dish || "_";
    buckets.set(key, [...(buckets.get(key) ?? []), clause]);
  };
  let currentDish = "";
  for (const clause of clauses) {
    const named = dishesInText(clause)[0] || "";
    const attrOwner = ownerOfPhrase(clause, context);
    const attrOk = Boolean(attrOwner && evidencedDish(attrOwner, context));
    if (named && attrOk && attrOwner !== named) {
      push(attrOwner, clause.split(named).join(attrOwner));
      currentDish = attrOwner;
      continue;
    }
    if (!named && attrOk && attrOwner !== currentDish) {
      push(attrOwner, clause);
      continue;
    }
    const target = named || currentDish || (attrOk ? attrOwner : "");
    if (named) currentDish = named;
    push(target, clause);
  }
  return [...buckets.entries()]
    .map(([dish, items]) => renderDishClauses(dish === "_" ? "" : dish, items))
    .filter((item) => item.replace(/[。，\s]/g, "").length >= 2)
    .map((item) => (/[。！？!?]$/.test(item) ? item : `${item}${ending}`));
}

const LOOSE_DISH_CUES: Array<{ dish: string; pattern: RegExp }> = [
  { dish: "芒果糯米饭", pattern: /芒果|糯米/ },
  { dish: "菠萝炒饭", pattern: /菠萝/ },
  { dish: "咖喱蟹肉", pattern: /蟹/ },
  { dish: "青咖喱牛肉", pattern: /青咖喱|牛肉/ },
  { dish: "河虾冬阴功汤", pattern: /冬阴功/ },
  { dish: "炒空心菜", pattern: /空心菜/ },
  { dish: "滑蛋饭", pattern: /滑蛋/ },
  { dish: "青柠蒸鲈鱼", pattern: /鲈鱼|青柠/ },
  { dish: "蒜炒虾仁", pattern: /蒜炒|虾仁/ },
  { dish: "酸甜酱炒河虾", pattern: /酸甜酱|酸甜河虾/ },
];

function sentenceDish(sentence: string, introduced: string[] = []) {
  const named = dishesInText(sentence);
  if (named.length >= 1) return named[0];
  const hits = LOOSE_DISH_CUES.filter((item) => introduced.includes(item.dish) && item.pattern.test(sentence));
  return hits.length === 1 ? hits[0].dish : "";
}

function continuationClause(sentence: string, dish: string) {
  let text = sentence.replace(/[。！？!?]+$/, "").trim();
  for (const term of dishTerms(dish).sort((a, b) => b.length - a.length)) {
    if (term.length >= 2) text = text.split(term).join("");
  }
  return text
    .replace(/^[，、的\s]*(接着|然后|还有|以及|再来)?/, "")
    .replace(/^[，、的\s]+/, "")
    .replace(/[，、\s]+$/, "")
    .trim();
}

function hasNewFact(sentence: string, already: string) {
  const clean = sentence.replace(/[。！？!?，、\s]/g, "");
  const prior = already.replace(/[。！？!?，、\s]/g, "");
  const extras = ["份量", "下饭", "蒜香", "Q弹", "粘度", "不会太甜", "椰香", "软烂", "辣度", "酸辣", "虾很大", "嫩", "锅气"];
  return extras.some((token) => clean.includes(token) && !prior.includes(token));
}

function isEndingSentence(sentence: string) {
  return (
    endingPattern().test(sentence) &&
    (dishesInText(sentence).length === 0 || new RegExp(`下次|整体|刚好在${mallText().name}`).test(sentence))
  );
}

function isBarePlaceClause(clause: string) {
  const mall = mallText();
  const body = clause.replace(/[。！？!?\s]/g, "").replace(/BaanYing/gi, "BaanYing");
  const name = mall.name.replace(/\s/g, "");
  if (!new RegExp(`BaanYing|${name}|${mall.chinese}`, "i").test(body)) return false;
  if (/服务|老板|小朋友|小孩子|孩子|妈妈|爸爸|老公|老婆|男朋友|女朋友/.test(body)) return false;
  const leftover = body
    .replace(/BaanYing/gi, "")
    .replace(new RegExp(name, "g"), "")
    .replace(new RegExp(mall.chinese, "g"), "")
    .replace(/[0-9０-９]+楼/g, "")
    .replace(/这次|刚好|去了|来了|在|的|这家|就|顺便|逛街|逛|时候|吃|泰餐|饭|餐厅|很方便|比较方便|过来|最后/g, "");
  return leftover.length <= 1;
}

function isPersonReactionOnly(sentence: string) {
  if (sentenceDish(sentence)) return false;
  const mall = mallText();
  if (new RegExp(`BaanYing|Baan Ying|${mall.name}|${mall.chinese}|服务|老板|环境`, "i").test(sentence)) return false;
  return /小朋友|小孩子|孩子|妈妈|爸爸|老公|老婆|男朋友|女朋友|朋友/.test(sentence) && /喜欢|好吃|开心|觉得/.test(sentence);
}

function detachTrailingPlace(sentence: string) {
  const ending = sentence.match(/[。！？!?]$/)?.[0] ?? "。";
  const body = sentence.replace(/[。！？!?]+$/, "");
  const parts = body.split("，").map((part) => part.trim()).filter(Boolean);
  if (parts.length < 2) return [sentence];
  const splitAt = parts.findIndex((part, index) => index > 0 && isBarePlaceClause(part) && !isBarePlaceClause(parts[index - 1]));
  if (splitAt < 0) return [sentence];
  const head = parts.slice(0, splitAt).join("，");
  const tail = parts.slice(splitAt).join("，");
  if (!head || (!sentenceDish(head) && !/喜欢|好吃|服务|味道|轻松|舒服/.test(head))) return [sentence];
  return [`${head}${ending}`, `${tail}${ending}`];
}

function softenPlaceSentence(sentence: string) {
  if (!isBarePlaceClause(sentence) || /逛|顺便|方便|时候去了|的时候/.test(sentence)) return sentence;
  const floor = sentence.match(/[0-9０-９]+楼/)?.[0] ?? "";
  const names = mallText();
  const mall = sentence.includes(names.chinese) ? names.chinese : sentence.includes(names.name) ? names.name : "";
  if (!mall || !/Baan\s*Ying/i.test(sentence)) return sentence;
  return floor ? `这次去了${mall} ${floor}的Baan Ying。` : `这次在${mall}的时候去了Baan Ying。`;
}

function collapsePlaceSentences(places: string[]) {
  if (places.length <= 1) return places;
  const names = mallText();
  const rich = places.find(
    (item) =>
      /方便|顺便|逛街/.test(item) && /Baan Ying/.test(item) && (item.includes(names.name) || item.includes(names.chinese)),
  );
  if (rich) return [rich];
  const text = places.join("");
  const mall = text.includes(names.chinese) ? names.chinese : text.includes(names.name) ? names.name : "";
  if (mall && /Baan Ying/.test(text)) return [`这次在${mall}的时候去了Baan Ying。`];
  return [places[0]];
}

function settleOneVisit(sentences: string[]) {
  const flat = sentences.flatMap(detachTrailingPlace);
  const place: string[] = [];
  const meal: string[] = [];
  let seenMeal = false;
  let seenMall = false;
  let seenRestaurant = false;
  const names = mallText();
  for (const sentence of flat) {
    const bare = isBarePlaceClause(sentence);
    const hasMall = sentence.includes(names.name) || sentence.includes(names.chinese);
    const hasRestaurant = /Baan\s*Ying/i.test(sentence);
    if (bare) {
      const addsMall = hasMall && !seenMall;
      const addsRestaurant = hasRestaurant && !seenRestaurant;
      if (seenMeal && !addsMall && !addsRestaurant) continue;
      if (!seenMeal || addsMall || addsRestaurant) place.push(softenPlaceSentence(sentence));
      seenMall = seenMall || hasMall;
      seenRestaurant = seenRestaurant || hasRestaurant;
      continue;
    }
    if (sentenceDish(sentence) || /好吃|喜欢|服务|味道|老板|小朋友|小孩子|轻松|舒服/.test(sentence)) {
      seenMeal = true;
    }
    seenMall = seenMall || hasMall;
    seenRestaurant = seenRestaurant || hasRestaurant;
    meal.push(sentence);
  }
  const ordered = [...collapsePlaceSentences(place), ...meal];
  const attached: string[] = [];
  for (const sentence of ordered) {
    const previous = attached[attached.length - 1];
    if (previous && sentenceDish(previous) && isPersonReactionOnly(sentence)) {
      const detail = sentence.replace(/[。！？!?]+$/, "");
      attached[attached.length - 1] = `${previous.replace(/[。！？!?]$/, "，")}${detail}。`;
      continue;
    }
    attached.push(sentence);
  }
  return attached;
}

/** These name their own subject. Any other line without a dish, such as 配料给得很足，是这次最喜欢的一道, is about the dish before it. */
const OWN_SUBJECT =
  /服务|店员|老板|环境|氛围|装修|店里|餐厅|这家|菜单|支付宝|点单|点菜|整体|这顿|这餐|下次|推荐来|网上|路过|朋友|老公|老婆|家人|妈妈|爸爸|Baan\s*Ying/i;

function continuesDish(sentence: string) {
  const mall = mallText();
  return !OWN_SUBJECT.test(sentence) && !sentence.includes(mall.name) && !sentence.includes(mall.chinese) && !isEndingSentence(sentence);
}

export function ensureNarrativeFlow(caption: string, context: CoverTitleContext = {}, map: EvidenceMap) {
  let sentences = splitSentences(caption)
    .flatMap((sentence) => fixCrossDishAttributes(sentence, context))
    .filter((item) => item.replace(/[。，\s]/g, "").length >= 2);
  const merged: string[] = [];
  const firstByDish = new Map<string, number>();
  for (const sentence of sentences) {
    const dish = sentenceDish(sentence, [...firstByDish.keys()]);
    if (!dish) {
      merged.push(sentence);
      continue;
    }
    const existing = firstByDish.get(dish);
    if (existing === undefined) {
      firstByDish.set(dish, merged.length);
      merged.push(sentence);
      continue;
    }
    if (/回头|相比|比起|对比/.test(sentence)) {
      merged.push(sentence);
      continue;
    }
    const previous = merged[existing] ?? "";
    const detail = continuationClause(sentence, dish);
    if (detail && /(?:选|点|推荐|喜欢|爱|要|是)$/.test(detail.replace(/[。！？!?，,\s]/g, ""))) {
      merged.push(sentence);
      continue;
    }
    if (!detail || previous.includes(detail)) continue;
    if (WEAK_RESTATE.test(detail) && !hasNewFact(sentence, previous) && detail.replace(/我很喜欢|这次比较喜欢|还蛮喜欢|比较有记忆点|很好吃/g, "").replace(/[，、\s]/g, "").length < 4) {
      continue;
    }
    merged[existing] = `${previous.replace(/[。！？!?]$/, "，")}${detail}。`;
  }
  const endingIndex = merged.findIndex((sentence) => isEndingSentence(sentence));
  if (endingIndex >= 0 && endingIndex < merged.length - 1) {
    const after = merged.slice(endingIndex + 1);
    const keep: string[] = [];
    const move: string[] = [];
    for (const sentence of after) {
      const dish = sentenceDish(sentence);
      const alreadyBeforeEnding = dish && merged.slice(0, endingIndex).some((item) => sentenceDish(item) === dish);
      if (alreadyBeforeEnding) {
        continue;
      }
      if (dish) {
        move.push(sentence);
      } else {
        keep.push(sentence);
      }
    }
    merged.splice(endingIndex, merged.length - endingIndex, ...move, merged[endingIndex], ...keep);
  }
  const primary = map.primaryKind === "dish" ? map.primaryContent : "";
  if (primary) {
    const scene: string[] = [];
    const dishes: Array<{ dish: string; lines: string[] }> = [];
    const rest: string[] = [];
    let followsDish = false;
    for (const sentence of merged) {
      const dish = sentenceDish(sentence);
      if (dish) {
        dishes.push({ dish, lines: [sentence] });
        followsDish = true;
      } else if (dishes.length === 0) {
        scene.push(sentence);
      } else if (followsDish && continuesDish(sentence)) {
        dishes[dishes.length - 1].lines.push(sentence);
      } else {
        rest.push(sentence);
        followsDish = false;
      }
    }
    const primaryLines = dishes.filter((item) => item.dish === primary).flatMap((item) => item.lines);
    const otherLines = dishes.filter((item) => item.dish !== primary).flatMap((item) => item.lines);
    sentences = [...scene, ...primaryLines, ...otherLines, ...rest];
  } else {
    sentences = merged;
  }
  return joinSentences(settleOneVisit(sentences.filter(Boolean)));
}
