import assert from "node:assert/strict";
import { layoutText, TITLE_BOX } from "@/lib/cover/compose";
import { COVER_MAIN_LIMIT } from "@/lib/cover/cover-length";
import { countCoverUnits } from "@/lib/cover/cover-rules";
import { COVER_FOOD_WORDS } from "@/lib/cover/search-title";
import { loadRequiredFonts } from "@/lib/cover/fonts";
import type { FontId } from "@/lib/cover/types";
import { OFFICIAL_LOCATIONS } from "@/lib/locations";
import { coverSearchPlaces } from "@/lib/place-keyword";

/** No cover title is drawn in small letters: a long one takes more lines. Sizes only, no picture is made. */
const FONTS: Record<keyof typeof TITLE_BOX, FontId> = {
  "big-title": "jiangchengyuanti",
  "tilted-stickers": "jingnabobohei",
  "stacked-pills": "jingnabobohei",
  "memo-note": "jiangchengheiti",
  "grid-plain": "jingnabobohei",
  "grid-outline": "jingnabobohei",
};
const PLACES = ["centralwOrld", "Siam Center", "terminal 21", "one bangkok", "asok", "曼谷", "泰餐"];
const POINTS = ["用餐空间很大", "店员很热情", "这家泰餐超好吃", "这家冬阴功很开胃", "这家炒空心菜脆甜", "芒果糯米饭香甜", "咖喱蟹肉很下饭", "适合一家人来吃"];

async function main() {
  const fonts = await loadRequiredFonts([...new Set(Object.values(FONTS))]);
  let checked = 0;
  for (const [id, box] of Object.entries(TITLE_BOX) as Array<[keyof typeof TITLE_BOX, (typeof TITLE_BOX)[keyof typeof TITLE_BOX]]>) {
    const font = fonts.get(FONTS[id])?.metricsFont;
    assert.ok(font, `no font for ${id}`);
    let smallest = { size: Infinity, lines: [""] };
    const search = Object.values(OFFICIAL_LOCATIONS).flatMap((location) => coverSearchPlaces(location.surveyValue));
    for (const [places, points] of [[PLACES, POINTS], [search.map((place) => `曼谷${place}`), COVER_FOOD_WORDS]] as const) {
      for (const title of places.flatMap((place) => points.map((point) => `${place}${point}`))) {
        if (countCoverUnits(title) > COVER_MAIN_LIMIT) continue;
        const result = layoutText(title, font, box);
        assert.ok(result.size >= box.minSize, `${id}: ${result.lines.join(" / ")} is only ${result.size.toFixed(0)}, below ${box.minSize}`);
        assert.equal(result.lines.join("").replace(/\s/g, ""), title.replace(/\s/g, ""), `${id}: lost words of ${title}`);
        if (result.size < smallest.size) smallest = result;
        checked += 1;
      }
    }
    console.log(`${id}: smallest ${smallest.size.toFixed(0)} of ${box.maxSize} (${smallest.lines.join(" / ")})`);
    // The two covers the client sent on 2026-12-28, and one that broke as one bangkok店员 / 很热情.
    if (box.oneLineMax) {
      for (const lines of [["one bangkok", "用餐空间很大"], ["曼谷吃饭", "能刷支付宝"], ["one bangkok", "店员很热情"]]) {
        assert.deepEqual(layoutText(lines.join(""), font, box).lines, lines, id);
      }
    }
  }
  console.log(`validate-cover-text-size: ok (${checked})`);
}

void main();
