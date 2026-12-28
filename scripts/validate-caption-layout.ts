/** 2–3 dishes per post, varied paragraph layouts, no cut-off sentences, and no One Bangkok hours. Run: npx tsx scripts/validate-caption-layout.ts */
import { applyCaptionLayout, CAPTION_LAYOUTS, dropOrphanParticle, pickCaptionLayout, repairOpening, repairSentenceStubs } from "../lib/caption-layout";
import { dropRepeatedClauses, praiseEggRice } from "../lib/natural-phrases";
import { dropInventedChance, dropInventedDetails } from "../lib/invented-details";
import { ensureMinimumStory, layoutFinalStory, storySentenceCount } from "../lib/caption-length";
import { arrangeDiningStory, rejoinCutSentences, stripUnsupportedAdditions } from "../lib/caption-story";
import { ensureCaptionEmojis } from "../lib/caption-emoji";
import { extractExperienceFacts } from "../lib/content-evidence";
import { ensureContentLock } from "../lib/content-lock";
import { finalizeOfficialLocationTime, LOCATION_TIME_FORMAT_IDS, scrubForeignBranchFacts } from "../lib/locations";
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
  const words = (text: string) => text.replace(/[^\p{Script=Han}]/gu, "");
  assert(id === "dish-list" ? words(out).length === words(story).length : flat(out) === flat(story), `${id} changed the words: ${out}`);
  assert(!/\p{Script=Han}\p{Extended_Pictographic}\uFE0F?\p{Script=Han}/u.test(out), `${id} glued an emoji to the next sentence: ${out}`);
  counts.add(paragraphs(out));
}
assert(counts.size >= 2, `layouts look alike: ${[...counts].join(",")}`);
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

// 最喜欢的一道，… is one sentence. It was once cut after 喜欢, and the rest was moved below two other dishes.
for (const line of ["菠萝炒饭是这次最喜欢的一道，小孩子也很爱吃。", "我最喜欢他家的冬阴功，酸辣很开胃。", "比较喜欢吃辣的，这道很合适。"]) {
  const context = { ...visit, diningNote: "小孩子很喜欢菠萝炒饭", dishes: ["菠萝炒饭", "炒空心菜"], recommendTo: [] };
  const titles = ["菠萝炒饭小朋友很喜欢", "炒空心菜很特别", "这顿很满足"] as [string, string, string];
  const caption = `${line}炒空心菜放了虾酱，吃起来味道挺特别的。`;
  const varied = ensureGenerationVariation({
    titles, caption, coverTitle: "菠萝炒饭", coverSubtitle: "很喜欢", plan: planGenerationVariation({ context, variantIndex: 1 }), context, variantIndex: 1,
  }).caption;
  assert(!/喜欢。(?:的|他家|吃)/.test(varied), `cut after 喜欢: ${varied}`);
}
assert(rejoinCutSentences("这次最喜欢。的一道，很香。的确好吃。") === "这次最喜欢的一道，很香。的确好吃。", "a cut sentence was not rejoined");
assert(/我比较喜欢。这次去的是/.test(arrangeDiningStory("这个口味我比较喜欢这次去的是one bangkok，菜很好吃。", "", "菜很好吃")) , "two sentences stayed glued");
for (const id of CAPTION_LAYOUTS) {
  const out = applyCaptionLayout("芒果糯米饭很香。口感也很软。老板很帅。青咖喱牛肉很下饭。配着饭吃刚好。", id);
  assert(!/\n(?:口感|配着)/.test(out), `${id} left a follow-up alone: ${out}`);
}

// An emoji that stood in for a full stop must not take the sentence break with it when it is replaced.
const swapped = ensureCaptionEmojis("小朋友很喜欢，是这次最开心的一道🧋 顺手点的青柠蒸鲈鱼，刺少很省心。", undefined, "");
assert(!/一道顺手/.test(swapped), `an emoji took the full stop with it: ${swapped}`);
const emojiKept = arrangeDiningStory("菠萝炒饭每一口都能吃到不同的料🍚。炒空心菜放了虾酱，挺特别🍤。\n\n店里有中文菜单。", "", "菠萝炒饭 炒空心菜 虾酱");
assert(!/料🍚炒/.test(emojiKept), `two sentences were glued at the emoji: ${emojiKept}`);
// A line without a dish name follows its dish when the dishes are reordered.
const follow = ensureContentLock({
  titles: ["菠萝炒饭配料很足", "炒空心菜很特别", "有中文菜单"],
  caption: "小朋友很喜欢这道菠萝炒饭。\n\n配料给得很足，是这次最喜欢的一道。炒空心菜加了虾酱，吃起来挺特别。有中文菜单，点单省事。",
  coverTitle: "菠萝炒饭",
  coverSubtitle: "配料很足",
  context: { ...visit, diningNote: "小孩子很喜欢菠萝炒饭", dishes: ["菠萝炒饭", "炒空心菜"], recommendTo: ["菠萝炒饭配料很足"] },
}).caption;
assert(follow.indexOf("最喜欢的一道") < follow.indexOf("炒空心菜"), `the follow-up line lost its dish: ${follow}`);
// Half of the diner's sentence is not a line of its own.
const facts = extractExperienceFacts({ ...visit, diningNote: "小孩子很喜欢菠萝炒饭，是这次最喜欢的一道" });
assert(!facts.some((fact) => /^是/.test(fact.captionLine)), "a clause with no subject became its own line");

for (const format of LOCATION_TIME_FORMAT_IDS) {
  const out = finalizeOfficialLocationTime({ caption: "咖喱蟹肉很下饭。", branch: "Baan Ying (one bangkok, 3rd Floor)", placement: "standalone", format }).caption;
  assert(/one bangkok 3楼/.test(out) && !/⏰|营业|\d:\d/.test(out), `One Bangkok shows hours: ${out}`);
}
// A caption once opened with 的一家泰餐: the word before 的 was removed and 的 stayed.
const rest = "一家泰餐来暹罗商圈逛街可以来吃。";
for (const lead of ["很正宗的", "挺有人气的", "味道正宗的"]) {
  const out = stripUnsupportedAdditions(`${lead}${rest}`, "来暹罗商圈逛街可以来吃");
  assert(out === rest, `${lead} left: ${out}`);
}
for (const lead of ["centralwOrld的", "one bangkok 的", "terminal 21的", "3楼的"]) {
  const out = scrubForeignBranchFacts(`${lead}${rest}`, "Baan Ying (Siam Center, 2nd Floor)");
  assert(out === rest, `${lead} left: ${out}`);
}
assert(dropOrphanParticle(`的${rest}`) === rest, "a leading 的 is dropped");
for (const kept of ["的确很好吃。", "店里的菜很香，朋友推荐的。", "坐的士过来的。"]) {
  assert(dropOrphanParticle(kept) === kept, `changed: ${kept}`);
}
// The shortest post has 3 sentences in one paragraph, from the diner's own answers.
const thin = "🍤冬阴功里的河虾吃起来确实新鲜。\n\n如果只选一道，我会选河虾冬阴功汤。";
const answers = { note: "", dishes: ["River Prawn Tom Yum"], recommendTo: ["河虾冬阴功汤河虾很新鲜"], enjoyMost: ["店员服务热情周到", "有中文菜单"] };
for (const id of CAPTION_LAYOUTS) {
  const out = applyCaptionLayout(ensureMinimumStory(thin, answers), id);
  assert(storySentenceCount(out) === 3 && paragraphs(out) === 1 && /服务很周到/.test(out), `${id} short post: ${out}`);
}
assert(!/服务/.test(ensureMinimumStory(thin, { ...answers, note: "服务有点慢" })), "a line the note speaks against was added");
const second = ensureMinimumStory(thin, { ...answers, dishes: ["River Prawn Tom Yum", "Mango Sticky Rice"], recommendTo: [...answers.recommendTo, "芒果糯米饭香甜可口"] });
assert(/芒果糯米饭香甜可口。$/.test(second), `the second dish was not told: ${second}`);
const long = "一句在这里。两句在这里。\n\n三句在这里。四句在这里。";
assert(ensureMinimumStory(long, answers) === long, "a full story was changed");
assert(layoutFinalStory("虾很新鲜🍤\n\n店员很热情。\n\n📍 one bangkok 3楼", "short-open") === "虾很新鲜🍤 店员很热情。\n\n📍 one bangkok 3楼", "the location block was joined");
// One sentence per dish: all in one paragraph, or one line each with its emoji. Nothing but an opening stands alone.
const dishes = "炒空心菜加了虾酱，吃起来味道很特别。\n\n芒果糯米饭的芒果很新鲜，吃着清爽🥭\n\n菠萝炒饭很香，有锅气。\n\n店里面积挺大的，坐着也舒服。\n\n这次来得刚好。";
for (const id of CAPTION_LAYOUTS) {
  const out = applyCaptionLayout(dishes, id);
  const blocks = out.split("\n\n");
  assert(blocks.filter((block) => /空心菜|芒果糯米饭|菠萝炒饭/.test(block)).length === 1, `${id} split the dishes: ${out}`);
  assert(storySentenceCount(blocks.at(-1) ?? "") >= 2, `${id} left the last line alone: ${out}`);
}
const list = applyCaptionLayout(dishes, "dish-list");
const LIST_LINES = "🥬炒空心菜加了虾酱，吃起来味道很特别。\n🥭芒果糯米饭的芒果很新鲜，吃着清爽。\n🍍菠萝炒饭很香，有锅气。";
assert(list.startsWith(`${LIST_LINES}\n\n`), `not a dish list: ${list}`);
for (const placement of ["standalone", "inline"] as const) {
  const once = finalizeOfficialLocationTime({ caption: list, branch: "Baan Ying (one bangkok, 3rd Floor)", placement, format: "A" }).caption;
  const twice = finalizeOfficialLocationTime({ caption: once, branch: "Baan Ying (one bangkok, 3rd Floor)", placement, format: "A" }).caption;
  assert(twice.includes(LIST_LINES) && !twice.includes("\u2060"), `${placement} broke the dish list: ${twice}`);
}
assert(!/\p{Extended_Pictographic}/u.test(applyCaptionLayout(dishes.replace("🥭", "。"), "dish-list")), "emoji added for a diner who wants none");
const summed = "老婆上次来就说很好吃。🦀咖喱蟹肉很下饭。芒果糯米饭甜度刚好。一家人都吃得很满意，下次还会再来。";
assert(applyCaptionLayout(summed, "dish-list").endsWith("一家人都吃得很满意，下次还会再来。"), "a summing-up line moved before the dishes");
const roomLast = applyCaptionLayout("🦀咖喱蟹肉很下饭。芒果糯米饭甜度刚好。炒空心菜很脆甜。店员也很热情。", "dish-list");
assert(roomLast.startsWith("店员很热情。\n\n🦀咖喱蟹肉很下饭。\n🥭"), `the service line does not lead into the list: ${roomLast}`);
const wife = "河虾冬阴功汤的虾很新鲜。芒果糯米饭香甜可口，青柠蒸鲈鱼也特别开胃🐟 其实是在Siam Center的baan ying吃的，顺手就用支付宝结了账。下次准备带老婆来。";
for (const id of CAPTION_LAYOUTS) {
  const last = applyCaptionLayout(wife, id).split("\n\n").at(-1) ?? "";
  assert(last !== "下次准备带老婆来。" && last.endsWith("下次准备带老婆来。"), `${id} left the closing line alone: ${last}`);
}
assert(
  repairOpening("位置也很方便。🍤炒空心菜加了虾酱。店里空间挺大的。下次准备带老婆来。") === "🍤炒空心菜加了虾酱。店里空间挺大的。餐厅的位置也很方便。下次准备带老婆来。",
  "the location line still opens the post",
);
assert(repairOpening("店员也很热情。菜很好吃。") === "店员很热情。菜很好吃。", "a stray 也 opens the post");
for (const kept of ["连我妈也很喜欢。菜很好吃。", "位置很方便，逛完街就来了。菜很好吃。", "虾很新鲜，汤也很浓。下次再来。"]) assert(repairOpening(kept) === kept, `changed: ${repairOpening(kept)}`);
// A sentence that goes on about the dish before it, without naming it, stays beside it.
const goesOn = "🍤就是奔着这道炒空心菜来的，放了虾酱吃起来味道很特别。咸香里带着点鲜，一下就记住了。菠萝炒饭配料很足。芒果糯米饭的芒果也新鲜🥭 店里面积挺大的，坐起来很舒展。";
for (const id of CAPTION_LAYOUTS) assert(applyCaptionLayout(goesOn, id).includes("味道很特别。咸香里"), `${id} cut the dish in two: ${applyCaptionLayout(goesOn, id)}`);
// Acts of service need the diner's own words.
const served = "河虾很新鲜。店员态度挺热情的，添水什么的都很及时，整个吃饭过程很自在。";
assert(dropInventedDetails(served) === "河虾很新鲜。店员态度挺热情的，整个吃饭过程很自在。", dropInventedDetails(served));
assert(dropInventedDetails(served, "店员一直帮忙加水") === served, "took out what the diner wrote");
assert(dropInventedDetails("河虾很新鲜。店员会主动添水，很贴心。") === "河虾很新鲜。店员很贴心。", "lost the subject");
assert(
  dropInventedDetails("一口下去就很开胃。连喝了两碗也不觉得腻。店员很热情。之后要是再来附近逛，应该还会想点这碗。") === "一口下去就很开胃。店员很热情。",
  dropInventedDetails("一口下去就很开胃。连喝了两碗也不觉得腻。店员很热情。之后要是再来附近逛，应该还会想点这碗。"),
);
assert(dropInventedDetails("这顿是在baan ying吃的，本来没想着特意记店名。很开胃。") === "这顿是在baan ying吃的。很开胃。", "store name remark stayed");
assert(dropInventedDetails("咖喱蟹肉很下饭，一个人就吃了两碗。", "咖喱蟹肉吃了两碗饭") === "咖喱蟹肉很下饭，一个人就吃了两碗。", "took out the diner's two bowls");
assert(dropInventedChance("曼谷随便找的泰式炒空心菜意外好吃") === "曼谷泰式炒空心菜意外好吃" && dropInventedChance("随便点的炒空心菜", "随便点的") === "随便点的炒空心菜", "随便");
assert(dropInventedChance("逛累了找的泰餐居然这么合口味") === "泰餐居然这么合口味", "逛累了 stayed in a title");
assert(dropInventedDetails("店里的布置让人坐着很放松。逛累了进来吃一顿刚好。") === "店里的布置让人坐着很放松。", "逛累了 stayed");
assert(dropInventedDetails("很放松。逛累了进来吃一顿刚好。", "跟朋友逛街来的") === "很放松。逛累了进来吃一顿刚好。", "took out the diner's own trip");
const twice = "🍤冬阴功这碗真的有点实在，大头虾大只量足。大头虾个头大只，量也足，喝着很过瘾。店员也很热情周到。";
assert(dropRepeatedClauses(twice) === "🍤冬阴功这碗真的有点实在，大头虾大只量足。喝着很过瘾。店员也很热情周到。", dropRepeatedClauses(twice));
const notTwice = "芒果糯米饭香甜可口，甜度刚好🥭 菠萝炒饭配料很足。\n\n店里很宽敞，坐着很舒服。";
assert(dropRepeatedClauses(notTwice) === notTwice, `changed: ${dropRepeatedClauses(notTwice)}`);
// The two posts the client sent on 2026-12-28.
const wall = "🍤在 Centralworld 的 baan ying 吃的这顿，河虾冬阴功汤里的大头虾个头真的很实在，量也足。芒果糯米饭粘度刚好，不会太黏也不会太散，吃着挺舒服。滑蛋饭软乎乎的，口味比较清淡🍚 店员态度也很热情，店里空间宽宽的坐着不挤，整体吃下来还不错，之后有机会应该还会再来。";
for (const id of CAPTION_LAYOUTS) {
  const out = applyCaptionLayout(wall, id);
  assert(out.split("\n\n").length >= 2 && /\n\n店员态度/.test(out), `${id} is one wall of text: ${out}`);
}
assert(praiseEggRice(wall).includes("滑蛋饭软乎乎的，口味很适合孩子🍚"), praiseEggRice(wall));
assert(praiseEggRice("滑蛋饭口味清淡。芒果糯米饭粘度适中🥭") === "滑蛋饭很嫩滑。芒果糯米饭粘度适中🥭", praiseEggRice("滑蛋饭口味清淡。"));
assert(praiseEggRice("滑蛋饭口味清淡。", "", ["滑蛋饭适合儿童"]) === "滑蛋饭口味很适合孩子。", "the picked reason was not used");
assert(praiseEggRice("滑蛋饭口味清淡。", "滑蛋饭很清淡") === "滑蛋饭口味清淡。", "changed the diner's own word");
assert(dropInventedChance("滑蛋饭嫩滑小朋友很喜欢") === "滑蛋饭嫩滑很适合孩子", dropInventedChance("滑蛋饭嫩滑小朋友很喜欢"));
assert(dropInventedChance("滑蛋饭小朋友很喜欢", "小孩子很喜欢滑蛋饭") === "滑蛋饭小朋友很喜欢", "changed the diner's own children");
console.log("validate-caption-layout: ok");
