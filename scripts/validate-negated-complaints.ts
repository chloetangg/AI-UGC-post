/**
 * A denied complaint (没踩雷, 价格不贵) stays a natural sentence. A real complaint is still softened.
 * Run: npx tsx scripts/validate-negated-complaints.ts
 */
import assert from "node:assert/strict";
import { containsHarshNegative } from "../lib/compliance/negative-feedback";
import { rewriteCompliantText } from "../lib/compliance/rewrite";
import { isCompliantText } from "../lib/compliance/scan";
import { isNegativeClause } from "../lib/evidence-priority";

const KEPT: Record<string, string> = {
  朋友推荐的曼谷泰餐没踩雷: "朋友推荐的曼谷泰餐没让人失望",
  "同事推荐的这顿没有踩雷😋": "同事推荐的这顿没有让人失望😋",
  这次点的都没踩过雷: "这次点的都没让人失望过",
  跟着朋友点不会踩雷: "跟着朋友点不会让人失望",
  这顿没有让人失望: "这顿没有让人失望",
  真的没失望: "真的没失望",
  价格不贵: "价格不贵",
  "价格不算贵，分量还足": "价格不算贵，分量还足",
  一点也不觉得贵: "一点也不觉得贵",
  没有一道不好吃的: "没有一道不好吃的",
};
for (const field of ["title", "caption", "coverTitle", "coverSubtitle"] as const) {
  for (const [input, output] of Object.entries(KEPT)) {
    assert.equal(rewriteCompliantText(input, field), output, field);
    assert.equal(rewriteCompliantText(output, field), output, "a second pass changes nothing");
    assert.ok(isCompliantText(output, { field }), output);
    assert.ok(!containsHarshNegative(input) && !isNegativeClause(input), input);
  }
  for (const complaint of ["这次踩雷了", "价格太贵", "有点贵", "真的很难吃", "让人失望", "绝对不会踩雷", "不好吃", "没踩雷但是有点贵", "不推荐"]) {
    const softened = rewriteCompliantText(complaint, field);
    assert.ok(!/踩雷|贵|难吃|失望|不好吃|不推荐/.test(softened.replace("没让人失望", "")), `${complaint} -> ${softened}`);
  }
}
for (const complaint of ["这次踩雷了", "太贵", "有点失望", "难吃"]) assert.ok(isNegativeClause(complaint), complaint);
console.log("negated complaints ok");
