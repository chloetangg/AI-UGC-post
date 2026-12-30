/**
 * Every title and every cover names 泰餐, 曼谷, or this store's mall, in every store.
 * Run: npx tsx scripts/validate-place-keyword.ts
 */
import { COVER_FOOD_WORDS, pickCoverSearchTitle } from "../lib/cover/search-title";
import assert from "node:assert/strict";
import { mallText } from "../lib/branches/mall-text";
import { countCoverUnits } from "../lib/cover/cover-rules";
import { separateOverlappingHeadlines } from "../lib/headline-overlap";
import { splitTitleIntoLines } from "../lib/cover/title-lines";
import { OFFICIAL_LOCATIONS } from "../lib/locations";
import { repairAwkwardPhrases } from "../lib/natural-phrases";
import {
  ensureCoverPlaceKeyword,
  ensurePlanInTitles,
  coverSearchPlaces,
  ensurePlaceKeyword,
  ensureTitlePlaceKeywords,
  formatPlaceKeywordRule,
  hasPlaceKeyword,
  pickCoverPlace,
  pickPlaceWordPlan,
  type PlaceWordPlan,
} from "../lib/place-keyword";

const EXPECTED: Record<string, string> = {
  咖喱蟹肉真的很下饭: "曼谷这道咖喱蟹肉真的很下饭",
  "🥭芒果糯米饭的芒果很新鲜": "🥭曼谷这道芒果糯米饭的芒果很新鲜",
  "🇹🇭粉红奶真的很好喝": "🇹🇭曼谷这杯粉红奶真的很好喝",
  "服务员很热情😊": "这家泰餐服务员很热情😊",
  这家店员会帮忙剥虾: "这家泰餐店员会帮忙剥虾",
  这家餐厅环境很舒服: "这家泰餐厅环境很舒服",
  逛完街来吃刚刚好: "逛完街来吃泰餐刚刚好",
  被这口冬阴功香到: "被曼谷这口冬阴功香到",
  没想到咖喱蟹肉这么香: "没想到曼谷的咖喱蟹肉这么香",
  配料很足的菠萝炒饭: "曼谷这道配料很足的菠萝炒饭",
  这顿吃下来很满足: "这顿泰餐吃下来很满足",
  和爸妈慢慢聊很舒服: "在曼谷和爸妈慢慢聊很舒服",
  下次还想点空心菜: "下次来曼谷还想点空心菜",
  价格也很合理: "曼谷这家价格也很合理",
};

for (const location of Object.values(OFFICIAL_LOCATIONS)) {
  const branch = location.surveyValue;
  const mall = mallText(branch);
  for (const [input, output] of Object.entries(EXPECTED)) {
    assert.equal(ensurePlaceKeyword(input, branch), output);
    assert.ok(hasPlaceKeyword(output, branch));
  }
  for (const kept of ["这家泰餐很下饭", "曼谷吃什么", `逛完${mall.name}来吃`, `逛完${mall.name.toUpperCase()}来吃`]) {
    assert.equal(ensurePlaceKeyword(kept, branch), kept, "a line that has one is not touched");
  }
  for (const other of Object.values(OFFICIAL_LOCATIONS)) {
    // "one bangkok" and the others are malls, so another store's mall never counts.
    if (other.id !== location.id) assert.ok(!hasPlaceKeyword(`逛完${other.englishName}来吃`, branch));
  }
  assert.deepEqual(
    ensureTitlePlaceKeywords(["价格也很合理", "午休还能慢慢坐一会", "咖喱蟹肉很下饭"], branch),
    ["曼谷这家价格也很合理", "这家泰餐午休还能慢慢坐一会", "曼谷这道咖喱蟹肉很下饭"],
    "two added openings differ",
  );
  const cover = (title: string, subtitle: string) => ensureCoverPlaceKeyword({ title, subtitle }, branch);
  assert.deepEqual(cover("店员会剥虾", "曼谷这顿很舒服"), { title: "店员会剥虾", subtitle: "曼谷这顿很舒服" });
  assert.deepEqual(cover("服务员很热情", "虾很新鲜"), { title: "这家泰餐服务员很热情", subtitle: "虾很新鲜" });
  const long = cover("青柠蒸鲈鱼酸得刚刚好", "店员服务热情周到");
  assert.equal(long.title, "青柠蒸鲈鱼酸得刚刚好", "a full main line sends the word to the subtitle");
  assert.ok(hasPlaceKeyword(long.subtitle, branch) && countCoverUnits(long.subtitle) <= 15);
  assert.ok(formatPlaceKeywordRule(branch).includes(`泰餐 / 曼谷 / ${mall.name}`));
}
const plan: PlaceWordPlan = { titles: ["mall", "city", "cuisine"] };
for (const location of Object.values(OFFICIAL_LOCATIONS)) {
  const branch = location.surveyValue;
  const mall = mallText(branch).name;
  for (const input of Object.keys(EXPECTED)) {
    const [named] = ensurePlanInTitles([ensurePlaceKeyword(input, branch)], mall, plan, branch);
    assert.ok(named.includes(mall), `${named} has no mall`);
  }
  const titles = ["曼谷这道咖喱蟹肉很下饭", "这家泰餐店员很热情", "来曼谷玩的朋友推荐的泰餐"];
  const named = ensurePlanInTitles(titles, mall, plan, branch);
  assert.equal(named.filter((title) => title.includes(mall)).length, 1, "exactly one title takes the mall");
  assert.deepEqual(ensurePlanInTitles(named, mall, plan, branch), named, "a set that names the mall is not touched");
}
// A note typed with spaces instead of commas once reached the cover whole.
const spacedNote = "位置很方便 很正宗的泰餐 在centralwOrld逛街看到小红薯分享过来尝试 推荐";
const fitted = ensureCoverPlaceKeyword({ title: spacedNote, subtitle: "逛商场顺道来吃很方便" });
assert.deepEqual(fitted, { title: "很正宗的泰餐", subtitle: "逛商场顺道来吃很方便" });
const separated = separateOverlappingHeadlines({
  titles: ["朋友推荐的这家泰餐", "滑蛋饭很香", "逛完来吃很方便"],
  coverTitle: "朋友推荐的泰餐",
  coverSubtitle: "逛商场顺道来吃很方便",
  note: spacedNote,
});
assert.ok(countCoverUnits(separated.coverTitle) <= 10, separated.coverTitle);
for (const long of ["青柠蒸鲈鱼酸得刚刚好而且一点都不腥还很嫩", "店员服务很热情，环境也很舒服，还会再来"]) {
  const cover = ensureCoverPlaceKeyword({ title: long, subtitle: `${long}${long}` });
  assert.ok(countCoverUnits(cover.title) <= 10 && countCoverUnits(cover.subtitle) <= 15, JSON.stringify(cover));
}
// No title has a spot for the mall: it still gets in.
const stuck = ensurePlanInTitles(["来曼谷玩的第一天", "来曼谷玩的第二天", "来曼谷玩的第三天"], "one bangkok", plan, "one bangkok");
assert.equal(stuck[0], "在one bangkok吃的这顿泰餐");
const t21 = "Baan Ying (terminal 21, 5th Floor)";
assert.ok(hasPlaceKeyword("asok这家很下饭", t21) && !hasPlaceKeyword("asok这家很下饭", "one bangkok"));
assert.deepEqual(
  ensurePlanInTitles(["曼谷这道咖喱蟹肉很下饭", "这家泰餐店员很热情", "曼谷这家很舒服"], "terminal 21", { titles: ["area", "cuisine", "mall"] }, t21),
  ["asok这道咖喱蟹肉很下饭", "这家泰餐店员很热情", "terminal 21这家很舒服"],
);
assert.ok(!formatPlaceKeywordRule("one bangkok").includes("asok") && formatPlaceKeywordRule(t21).includes("asok"));
for (const [branch, words] of [["one bangkok", 3], [t21, 4]] as const) {
  const inTitles: Record<string, number> = {};
  for (let index = 0; index < 6000; index += 1) {
    const drawn = pickPlaceWordPlan(branch);
    assert.equal(new Set(drawn.titles).size, 3, "the 3 titles use 3 different words");
    assert.ok(drawn.titles.includes("mall"), "one title always draws the mall");
    for (const word of drawn.titles) inTitles[word] = (inTitles[word] ?? 0) + 1;
  }
  if (words === 4) assert.ok(["cuisine", "city", "area"].every((word) => Math.abs(inTitles[word] - 4000) < 250), JSON.stringify(inTitles));
}
// asok is a place, not part of a dish name. The first line is the cover the client sent on 2026-12-28.
assert.deepEqual(ensureCoverPlaceKeyword({ title: "asok炒空心菜脆甜可口", subtitle: "滑蛋饭很嫩滑" }, t21), {
  title: "asok这家炒空心菜脆甜",
  subtitle: "滑蛋饭很嫩滑",
});
assert.equal(ensureCoverPlaceKeyword({ title: "asok泰餐超好吃", subtitle: "滑蛋饭很嫩滑" }, t21).title, "asok区这家泰餐超好吃");
assert.equal(ensureCoverPlaceKeyword({ title: "asok芒果糯米饭香甜又软糯", subtitle: "滑蛋饭很嫩滑" }, t21).title, "asok这家泰餐超好吃");
const split = ensurePlanInTitles(["asok炒空心菜脆甜可口", "terminal 21冬阴功的虾很新鲜", "曼谷这家泰餐很舒服"], "terminal 21", plan, t21);
assert.deepEqual(split.slice(0, 2), ["asok区这家炒空心菜脆甜可口", "terminal 21这家冬阴功的虾很新鲜"]);
for (const kept of ["asok这家泰餐超好吃", "asok这道虾仁很下饭", "terminal 21的冬阴功很开胃"]) assert.equal(ensureCoverPlaceKeyword({ title: kept, subtitle: "" }, t21).title, kept);
for (const [raw, fixed] of [
  ["🇹🇭这家泰餐店里是很舒服的家庭感😌", "🇹🇭这家泰餐店里很舒服，很有家的感觉😌"],
  ["店里是满满的家庭温馨感", "店里很有家的感觉"],
  ["这家很有家庭感", "这家很有家的感觉"],
  ["逛街顺路的泰餐", "逛街顺路吃的泰餐"],
  ["逛街顺便的一顿", "逛街顺便吃的一顿"],
  ["Siam Center吃饭很顺手", "Siam Center吃饭很方便"],
  ["曼谷吃泰餐也挺顺手的", "曼谷吃泰餐也挺方便的"],
  ["顺手就用支付宝结了账", "顺手就用支付宝结了账"],
  ["家庭式温馨氛围", "家庭式温馨氛围"],
  ["逛街顺路的餐厅", "逛街顺路的餐厅"],
  ["逛街顺路吃的泰餐", "逛街顺路吃的泰餐"],
  ["one bangkok逛街顺路吃的", "one bangkok逛街顺路吃的泰餐"],
  ["这顿是逛街顺路吃的", "这顿是逛街顺路吃的"],
  ["很有家庭式的舒服感", "很有家的感觉"],
  ["河虾冬阴功汤里的河虾很新鲜", "河虾冬阴功汤里的虾很新鲜"],
  ["河虾冬阴功汤河虾吃着很新鲜", "河虾冬阴功汤的虾吃着很新鲜"],
  ["酸甜酱炒河虾虾个头很大", "酸甜酱炒河虾的虾个头很大"],
  ["青咖喱牛肉配饭很下饭", "青咖喱牛肉很下饭"],
  ["椰香味很足，配饭吃特别下饭。", "椰香味很足，特别下饭。"],
  ["配着酸辣的料汁很下饭", "配着酸辣的料汁很下饭"],
  ["是这次吃得最顺手的一道", "是这次吃得最舒服的一道"],
  ["其实是在terminal 21的baan ying吃的。", "这顿是在terminal 21的baan ying吃的。"],
  ["看到小红薯推荐来的Siam Center的Baan Ying，芒果糯米饭粘度也刚好。", "看到小红薯推荐，来了Siam Center的Baan Ying。芒果糯米饭粘度也刚好。"],
  ["看到小红薯推荐来的。", "看到小红薯推荐来的。"],
  ["逛街顺路吃到舒服小店", "逛街顺路来吃很舒服"],
  ["菠萝炒饭里的菠萝果肉很清爽解腻，一口下去完全不闷🍚", "菠萝炒饭里的菠萝果肉很清爽解腻🍚"],
  ["咖喱蟹肉很浓，吃着不会闷。店里不闷。", "咖喱蟹肉很浓，吃着一点都不腻。店里不闷。"],
  ["结果在Baan Ying开在centralworld的这家店吃得有点惊喜。坐着不挤，整个人松松的。", "结果在centralworld的Baan Ying吃得有点惊喜。坐着不挤，整个人很放松。"],
  ["这顿是在Siam Center的baan ying吃下来，最意外的是那种很有家的感觉，很有家的味道😌", "这顿是在Siam Center的baan ying吃的，很有家的味道😌"],
  ["其实是在Siam Center的baan ying吃下来，最意外的是那种家庭式的温馨感，很有家的味道😌", "这顿是在Siam Center的baan ying吃的，很有家的味道😌"],
  ["店里很有家的感觉，坐着很舒服，很有家的味道😌", "店里很有家的感觉，坐着很舒服😌"],
  ["店里很舒服，很有家的感觉。整体吃下来很满意。", "店里很舒服，很有家的感觉。整体吃下来很满意。"],
  ["河虾冬阴功汤这次真的有记住我，很开胃。", "河虾冬阴功汤这次真的让我记住了，很开胃。"],
  ["这道汤让我记住了", "这道汤让我记住了"],
]) assert.equal(repairAwkwardPhrases(raw), fixed);
assert.deepEqual(splitTitleIntoLines("逛街顺路吃的泰餐", { oneLineMax: 3 }), { line1: "逛街顺路", line2: "吃的泰餐" });
const inMall = ["曼谷的菠萝炒饭很香", "商场里的一家泰餐", "来曼谷玩的朋友推荐的泰餐"];
assert.equal(ensurePlanInTitles(inMall, "terminal 21", { titles: ["city", "mall", "cuisine"] }, t21)[1], "terminal 21里的一家泰餐");
// Every cover's main line is 曼谷 + place + food word.
/** The client's cover list of 30 Dec 2026, typed again here on purpose. */
const PLACES: Record<string, string[]> = {
  centralworld: ["centralworld", "Centralworld", "尚泰中心"],
  siam: ["Siam Center", "siam center", "siamcenter", "暹罗中心", "暹罗商圈", "siam区", "暹罗区"],
  terminal21: ["terminal 21", "terminal21", "Terminal 21", "Terminal21", "Asok", "asok", "asok区"],
  onebangkok: ["one bangkok", "onebangkok", "Onebangkok", "One bangkok", "One Bangkok", "壹曼谷"],
};
for (const location of Object.values(OFFICIAL_LOCATIONS)) {
  const branch = location.surveyValue;
  const places = PLACES[location.id];
  assert.deepEqual(coverSearchPlaces(branch), places);
  const draw = (note: string, previous = "") => pickCoverSearchTitle({ places: [pickCoverPlace(branch, previous)], note, previous });
  const seen: Record<string, number> = {};
  let previous = "";
  for (let index = 0; index < places.length * 1000; index += 1) {
    const place = pickCoverPlace(branch);
    seen[place] = (seen[place] ?? 0) + 1;
    const title = draw("店员很热情，菜很好吃", `${previous} / 很下饭`);
    assert.ok(places.some((item) => COVER_FOOD_WORDS.some((food) => title === `曼谷${item}${food}`)), title);
    assert.ok(countCoverUnits(title) <= 10, title);
    assert.notEqual(title, previous);
    previous = title;
    assert.match(draw("菜有点咸"), /(?:美食|泰餐)$/);
    assert.doesNotMatch(draw("味道一般"), /好吃|必吃|推荐/);
  }
  assert.equal(Object.keys(seen).length, places.length);
  assert.ok(Object.values(seen).every((count) => Math.abs(count - 1000) < 200), JSON.stringify(seen));
}
console.log("place keyword ok");
