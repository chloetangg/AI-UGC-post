/** Titles and cover lines name a concrete point of the visit. Run: npx tsx scripts/validate-headline-focus.ts */
import assert from "node:assert/strict";
import { countCoverUnits } from "../lib/cover/cover-rules";
import { focusCover, focusLines, focusTitles, keepCoverFocus, lacksFocus } from "../lib/headline-focus";
import { DISH_RECOMMENDATION_REASONS } from "../lib/recommendation-reasons";

// Lines from the real posts of 2026-12-28.
for (const line of ["泰餐居然这么合口味", "one bangkok商场里舒服的一餐", "泰式炒空心菜意外好吃", "asok这边吃到很合胃口的一顿", "Siam Center里的家庭风泰餐还挺舒服", "one bangkok里的泰式料理", "这家泰餐的炒空心菜有点东西", "曼谷吃到一道让人记住的空心菜", "这道泰餐炒空心菜还挺特别的", "泰餐这道空心菜很特别", "泰餐店里的惊喜空心菜", "one bangkok里的连锁泰餐吃着很省心", "one bangkok里的连锁泰餐", "这家泰餐的虾仁很对味", "asok这里的服务让人感觉很舒服", "🇹🇭terminal 21这家的冬阴功很对胃口🍤", "曼谷泰餐推荐", "在one bangkok吃的这顿泰餐"])
  assert.ok(lacksFocus(line), `not caught: ${line}`);
for (const line of ["centralworld店里空间真的很宽敞", "🍤曼谷吃到放虾酱的炒空心菜", "🇹🇭泰餐里加虾酱的空心菜有点特别🍤", "曼谷这家泰式青柠蒸鲈鱼很开胃", "这家泰餐可以用支付宝", "asok这家泰餐的服务挺贴心", "one bangkok逛街顺路吃的泰餐", "泰餐店里能喝到这么鲜的冬阴功有点惊喜", "这家泰餐坐着吃饭真的很舒服"])
  assert.ok(!lacksFocus(line), `changed a good line: ${line}`);
assert.ok(!lacksFocus("这道汤让人记住了", "这道汤让人记住"), "the diner's own words were dropped");

const answers = { note: "", recommendTo: ["炒空心菜有放虾酱，吃起来很特别", "芒果糯米饭芒果很新鲜", "菠萝炒饭配料很足"], enjoyMost: ["餐厅面积很大", "在购物商场里的泰餐连锁"] };
const caption = "炒空心菜放了虾酱。芒果糯米饭的芒果很新鲜。菠萝炒饭配料也很足。";
assert.deepEqual(
  focusTitles(["😊这家泰餐的炒空心菜有点东西", "centralworld店里空间真的很宽敞", "曼谷吃到一道让人记住的空心菜"], answers, caption),
  ["😊炒空心菜放了虾酱很特别", "centralworld店里空间真的很宽敞", "芒果糯米饭的芒果很新鲜"],
);
const cover = focusCover({ title: "曼谷泰餐推荐", subtitle: "这顿吃下来很满足" }, ["炒空心菜放了虾酱很特别", "店里空间很宽敞", "曼谷吃泰餐"], answers, caption);
assert.deepEqual(cover, { title: "糯米饭的芒果很新鲜", subtitle: "菠萝炒饭配料很足" });
assert.ok(!focusLines(answers, "炒空心菜放了虾酱。").some((line) => /芒果|菠萝/.test(line)), "a title promised a dish the caption leaves out");
const keep = ["曼谷这道汤有点惊喜", "这家泰餐店员很热情", "one bangkok这家很宽敞"] as const;
assert.deepEqual(focusTitles(keep, {}, ""), keep, "changed a title with nothing better to say");
// Every reason on the form gives a full line that is itself focused and fits a cover.
for (const reason of Object.values(DISH_RECOMMENDATION_REASONS).flat()) {
  const [line] = focusLines({ recommendTo: [reason] }, reason);
  assert.ok(line && !lacksFocus(line) && countCoverUnits(line) <= 15, `${reason} → ${line}`);
}
// The page's own layout step does not bring filler back.
const served = { title: "冬阴功的虾很新鲜", subtitle: "店员很热情很周到" };
assert.deepEqual(keepCoverFocus({ title: "曼谷泰餐推荐", subtitle: "这几道菜还想再点" }, served), served);
assert.deepEqual(keepCoverFocus({ title: "冬阴功的虾很新鲜", subtitle: "店里空间很宽敞" }, served), { title: "冬阴功的虾很新鲜", subtitle: "店里空间很宽敞" });
console.log("validate-headline-focus: ok");
