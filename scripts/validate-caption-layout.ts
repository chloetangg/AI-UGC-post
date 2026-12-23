/** 2–3 dishes per post, varied paragraph layouts, no cut-off sentences, and no One Bangkok hours. Run: npx tsx scripts/validate-caption-layout.ts */
import { applyCaptionLayout, CAPTION_LAYOUTS, pickCaptionLayout, repairSentenceStubs } from "../lib/caption-layout";
import { arrangeDiningStory } from "../lib/caption-story";
import { ensureContentLock } from "../lib/content-lock";
import { finalizeOfficialLocationTime, LOCATION_TIME_FORMAT_IDS } from "../lib/locations";
import { ensureGenerationVariation, planGenerationVariation } from "../lib/generation-variation";
import { pickStoryScope } from "../lib/story-scope";

process.env.DEPLOYMENT_ID = "baan-ying-one-bangkok";
process.env.NEXT_PUBLIC_DEPLOYMENT_ID = "baan-ying-one-bangkok";

function assert(condition: boolean, message: string) {
  if (!condition) throw new Error(message);
}

const paragraphs = (text: string) => text.split(/\n\n+/).length;

// A dish after 最后用 / 再来 is the object of the verb, not a new sentence.
for (const line of ["最后用芒果糯米饭收尾，香甜可口刚好。", "再配着青咖喱牛肉吃，很下饭。", "最后用🥭芒果糯米饭收尾。"]) {
  const out = arrangeDiningStory(`酸甜酱炒河虾味道搭配得也均衡。${line}`, "", "芒果糯米饭香甜可口 青咖喱牛肉很下饭");
  assert(!/(?:用|配着|用🥭)[。！]/u.test(out), `cut a sentence before the dish: ${out}`);
}
const glued = arrangeDiningStory("河虾冬阴功汤的虾真的很新鲜青柠蒸鲈鱼特别开胃。", "", "很新鲜 开胃");
assert(/新鲜。青柠蒸鲈鱼/.test(glued), `two glued dishes stayed glued: ${glued}`);

assert(repairSentenceStubs("芒果糯米饭收尾，香甜可口刚好。最后用。") === "芒果糯米饭收尾，香甜可口刚好。", "stub survived");
assert(repairSentenceStubs("对了。是在Siam Center吃的。") === "对了，是在Siam Center吃的。", "对了 stayed cut off");
assert(repairSentenceStubs("最后点了泰奶。真的好喝。") === "最后点了泰奶。真的好喝。", "a real sentence was dropped");

const story = "青咖喱牛肉太下饭了🍛 连吃两碗米饭。\n\n芒果糯米饭很香甜🥭\n\n老板真的很帅。服务员加水很及时。";
const flat = (text: string) => text.replace(/\s/g, "");
const counts = new Set<number>();
for (const id of CAPTION_LAYOUTS) {
  const out = applyCaptionLayout(story, id);
  assert(flat(out) === flat(story), `${id} changed the words: ${out}`);
  assert(!/\p{Extended_Pictographic}\p{Script=Han}/u.test(out), `${id} glued an emoji to the next sentence: ${out}`);
  counts.add(paragraphs(out));
}
assert(counts.size >= 4, `layouts look alike: ${[...counts].join(",")}`);
const three = "一句话在这里。\n\n第二句在这里。\n\n第三句在这里。\n\n📍 one bangkok 3楼";
for (let i = 0; i < 40; i += 1) {
  assert(pickCaptionLayout(three, () => i / 40) !== "uneven-three", "a regenerate kept three paragraphs");
}

const many = {
  recommendedDishes: ["River Prawn Tom Yum", "Crab Meat Curry", "Green Curry Beef", "Sweet and Sour River Prawns", "Mango Sticky Rice"],
  recommendedDishOther: "",
  recommendTo: ["河虾冬阴功汤河虾很新鲜", "咖喱蟹肉很下饭", "青咖喱牛肉很香很下饭", "酸甜酱炒河虾虾个头很大", "芒果糯米饭香甜可口"],
  diningExperienceNote: "青咖喱牛肉很下饭，老板很帅",
};
const seen = new Set<string>();
for (let i = 0; i < 60; i += 1) {
  const scope = pickStoryScope(many);
  const n = scope.recommendedDishes.length;
  assert(n === 2 || n === 3, `kept ${n} dishes`);
  assert(scope.recommendedDishes.includes("Green Curry Beef"), "dropped the dish they wrote about");
  assert(scope.recommendTo.length === n, `reasons do not match the dishes: ${scope.recommendTo.join(",")}`);
  scope.recommendedDishes.forEach((dish) => seen.add(dish));
}
assert(seen.size === 5, "the extra dish never changes");
const wrote = pickStoryScope({
  ...many,
  diningExperienceNote: "咖喱蟹肉很足，青咖喱牛肉下饭，河虾冬阴功汤很浓，芒果糯米饭很甜，也不腻，老板很帅。",
});
assert(!/芒果|不腻/.test(wrote.diningExperienceNote) && /老板很帅/.test(wrote.diningExperienceNote), wrote.diningExperienceNote);
const two = { ...many, recommendedDishes: many.recommendedDishes.slice(0, 2) };
assert(pickStoryScope(two) === two, "changed a short selection");

// A filler line must not repeat what the caption already says in slightly different words.
const eaten = "青咖喱牛肉奶香很浓，一不小心就吃了两碗。老板真的很帅。";
const visit = {
  diningNote: "青咖喱牛肉很下饭，吃了两碗米饭。老板很帅",
  dishes: ["青咖喱牛肉", "芒果糯米饭", "滑蛋饭"],
  enjoyMost: [],
  recommendTo: ["青咖喱牛肉很下饭"],
  branch: "Baan Ying (one bangkok, 3rd Floor)",
};
for (let variantIndex = 0; variantIndex < 12; variantIndex += 1) {
  const out = ensureGenerationVariation({
    titles: ["老板真的很帅", "青咖喱牛肉很下饭", "吃了两碗"],
    caption: eaten,
    coverTitle: "老板很帅",
    coverSubtitle: "很下饭",
    plan: planGenerationVariation({ context: visit, variantIndex }),
    context: visit,
    variantIndex,
  }).caption;
  assert((out.match(/吃了两碗/g) ?? []).length === 1, `repeated 吃了两碗: ${out}`);
}

// A sentence that ended the post with an emoji keeps its own end when it is moved up, and keeps its dish.
const moved = ensureContentLock({
  titles: ["老板真的很帅", "青咖喱牛肉很下饭", "芒果糯米饭甜度刚好"],
  caption: "青咖喱牛肉拌米饭特别下饭。在one bangkok的Baan Ying吃的这顿，店员也很热情。芒果糯米饭香甜顺口，吃起来不会腻🥭",
  coverTitle: "青咖喱牛肉超下饭",
  coverSubtitle: "老板很帅",
  context: { ...visit, dishes: ["青咖喱牛肉", "芒果糯米饭"] },
}).caption;
assert(!/腻🥭?在/u.test(moved), `two sentences ran together: ${moved}`);
const kept = arrangeDiningStory("芒果糯米饭香甜顺口，吃起来不会腻。", "", "芒果糯米饭香甜可口");
assert(kept.includes("芒果糯米饭"), `lost the dish name: ${kept}`);
const trimmed = arrangeDiningStory("芒果糯米饭的甜润，口感软软糯糯。", "", "老板很帅");
assert(!/饭的[，。]/.test(trimmed), `left half a phrase: ${trimmed}`);

for (const format of LOCATION_TIME_FORMAT_IDS) {
  const out = finalizeOfficialLocationTime({ caption: "咖喱蟹肉很下饭。", branch: "Baan Ying (one bangkok, 3rd Floor)", placement: "standalone", format }).caption;
  assert(/one bangkok 3楼/.test(out) && !/⏰|营业|\d:\d/.test(out), `One Bangkok shows hours: ${out}`);
}
console.log("validate-caption-layout: ok");
