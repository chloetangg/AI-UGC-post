/**
 * Every title and every cover names 泰餐, 曼谷, or this store's mall, in every store.
 * Run: npx tsx scripts/validate-place-keyword.ts
 */
import assert from "node:assert/strict";
import { mallText } from "../lib/branches/mall-text";
import { countCoverUnits } from "../lib/cover/cover-rules";
import { OFFICIAL_LOCATIONS } from "../lib/locations";
import { ensureCoverPlaceKeyword, ensurePlaceKeyword, ensureTitlePlaceKeywords, formatPlaceKeywordRule, hasPlaceKeyword } from "../lib/place-keyword";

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
console.log("place keyword ok");
