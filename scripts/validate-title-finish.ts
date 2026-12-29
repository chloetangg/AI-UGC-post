/** Titles and cover lines that stand alone, and the marks on the 3 titles. Run: npx tsx scripts/validate-title-finish.ts */
import assert from "node:assert/strict";
import { focusTitles } from "../lib/headline-focus";
import { repairHeadline } from "../lib/natural-phrases";
import { ensureCoverPlaceKeyword, ensurePlanInTitles, titleLength } from "../lib/place-keyword";
import { finishTitleMarks } from "../lib/title-finish";

// The first two are the lines the client sent on 2026-12-29.
for (const [line, expected] of [
  ["centralworld里有中文菜单", "centralworld这家有中文菜单"],
  ["服务也很舒服", "店员服务很好"],
  ["terminal 21商场里店员很热情", "terminal 21这家店员很热情"],
  ["曼谷有中文菜单", "曼谷这家有中文菜单"],
  ["咖喱蟹肉也很下饭", "咖喱蟹肉很下饭"],
  ["centralworld店里空间真的很宽敞", "centralworld店里空间真的很宽敞"],
  ["一个人来也很舒服", "一个人来也很舒服"],
  ["店里坐着很舒服", "店里坐着很舒服"],
]) assert.equal(repairHeadline(line), expected);
const cover = ensureCoverPlaceKeyword({ title: "centralworld里有中文菜单", subtitle: "服务也很舒服" }, "Baan Ying (centralwOrld, 3rd Floor)");
assert.deepEqual(cover, { title: "centralworld这家有中文菜单", subtitle: "店员服务很好" });

const answers = { recommendTo: ["咖喱蟹肉很下饭", "菠萝炒饭配料很足"], enjoyMost: ["店员服务热情周到", "有中文菜单"] };
const caption = "咖喱蟹肉很下饭。菠萝炒饭配料很足。店员很热情。";
const muddled = focusTitles(["泰餐换口味可以喝冬阴功", "曼谷这家店员很热情", "曼谷必吃的菠萝炒饭"], answers, caption);
assert.ok(!/换口味|必吃/.test(muddled.join("")), muddled.join(" / "));
const again = focusTitles(["曼谷这家咖喱蟹肉很下饭", "这家泰餐店员很热情", "有中文菜单点菜很方便"], answers, caption, ["🇹🇭这家泰餐的咖喱蟹肉很下饭"]);
assert.ok(!again[0].includes("蟹肉"), `the last version's title came back: ${again[0]}`);

const branch = "Baan Ying (centralwOrld, 3rd Floor)";
const spread = ensurePlanInTitles(["曼谷这家咖喱蟹肉很下饭", "曼谷这家店员很热情", "centralworld这家有中文菜单"], "centralworld", { titles: ["cuisine", "city", "mall"], cover: "city" }, branch);
assert.ok(["泰餐", "曼谷", "centralworld"].every((word) => spread.some((title) => title.includes(word))), spread.join(" / "));

const sets = [
  ["曼谷这家咖喱蟹肉很下饭🦀", "这家泰餐的店员很热情😊", "centralworld这家有中文菜单😋"],
  ["曼谷这家咖喱蟹肉很下饭", "这家泰餐的店员很热情", "centralworld这家有中文菜单"],
  ["曼谷这家河虾冬阴功汤的虾真的很新鲜很大只🍤", "这家泰餐的店员特别热情也特别周到真的很好", "centralworld这家有中文菜单点菜很方便"],
];
for (const titles of sets) for (let run = 0; run < 50; run += 1) {
  const done = finishTitleMarks(titles, { mall: "centralworld", branch, previousTitles: ["🇹🇭旧标题"] });
  const shown = done.join(" / ");
  assert.equal(done.filter((title) => title.startsWith("🇹🇭")).length, 1, shown);
  assert.ok(!done[0].startsWith("🇹🇭"), shown);
  const bare = done.map((title) => title.replace("🇹🇭", ""));
  assert.ok(bare.some((title) => /\p{Extended_Pictographic}/u.test(title)), shown);
  assert.ok(done.some((title) => !/[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}]/u.test(title)), shown);
  assert.ok(done.every((title) => titleLength(title) <= 20), shown);
}
assert.ok(!/[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}]/u.test(finishTitleMarks(sets[0], { note: "不要表情", mall: "centralworld", branch }).join("")));
console.log("validate-title-finish: ok");
