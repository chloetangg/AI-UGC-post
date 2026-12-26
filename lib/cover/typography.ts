import type { Font } from "fontkit";

const graphemeSegmenter = (() => {
  try {
    return new Intl.Segmenter("zh", { granularity: "grapheme" });
  } catch {
    return null;
  }
})();

export function toGraphemes(text: string): string[] {
  const value = text.replace(/\s+/g, " ").trim();
  if (!value) return [];
  if (graphemeSegmenter) {
    return [...graphemeSegmenter.segment(value)].map((part) => part.segment);
  }
  return Array.from(value);
}

const IGNORABLE_COVER_CODE_POINTS = new Set([
  0xfe0e, 0xfe0f, 0x200d, 0x200b, 0x2060, 0xfeff,
]);

/** Drop graphemes the cover font cannot draw (emoji, tofu boxes, etc.). */
export function keepRenderableCoverText(text: string, font: Font) {
  const kept = toGraphemes(text).filter((grapheme) => {
    let sawGlyph = false;
    for (const ch of grapheme) {
      const codePoint = ch.codePointAt(0);
      if (codePoint == null) return false;
      if (IGNORABLE_COVER_CODE_POINTS.has(codePoint)) continue;
      if (!font.hasGlyphForCodePoint(codePoint)) return false;
      sawGlyph = true;
    }
    return sawGlyph;
  });
  return kept.join("").replace(/\s+/g, " ").trim();
}

/** Width of a line at 1px font size. `tracking` is extra space per glyph, in em. */
function widthInEm(text: string, font: Font, tracking = 0) {
  if (!text) return 0;
  const run = font.layout(text);
  return run.advanceWidth / font.unitsPerEm + tracking * Math.max(0, run.glyphs.length - 1);
}

export function measureTextWidth(text: string, size: number, font: Font, tracking = 0) {
  return widthInEm(text, font, tracking) * size;
}

/** Largest size up to `maxSize` at which every line fits `maxWidth`. */
export function fitTextSize(lines: string[], font: Font, maxSize: number, maxWidth: number, tracking = 0) {
  const widest = Math.max(0, ...lines.map((line) => widthInEm(line, font, tracking)));
  return widest > 0 ? Math.min(maxSize, maxWidth / widest) : maxSize;
}

export type TextPaint = {
  text: string;
  font: Font;
  size: number;
  /** Left edge, centre or right edge of the line, by `align`. */
  x: number;
  /** Vertical middle of the characters. */
  middle: number;
  fill: string;
  align?: "left" | "center" | "right";
  tracking?: number;
  stroke?: { color: string; width: number };
};

/** Middle of a Chinese character above the baseline, in em. */
const HAN_MIDDLE = 0.37;

/** A line of text as glyph outlines, so size and outline are exact and no font is needed to draw it. */
export function paintText(paint: TextPaint) {
  const { font, size, tracking = 0, align = "left", stroke } = paint;
  const width = measureTextWidth(paint.text, size, font, tracking);
  const left = align === "center" ? paint.x - width / 2 : align === "right" ? paint.x - width : paint.x;
  const scale = size / font.unitsPerEm;
  const run = font.layout(paint.text);
  let pen = 0;
  const glyphs = run.glyphs
    .map((glyph, index) => {
      const position = run.positions[index];
      const d = glyph.path.toSVG();
      const at = pen + position.xOffset;
      pen += position.xAdvance + tracking * font.unitsPerEm;
      return d ? `<path transform="translate(${at} ${position.yOffset})" d="${d}"/>` : "";
    })
    .join("");
  const place = `translate(${left} ${paint.middle + size * HAN_MIDDLE}) scale(${scale} ${-scale})`;
  const outline = stroke
    ? `<g transform="${place}" fill="${stroke.color}" stroke="${stroke.color}" stroke-width="${stroke.width / scale}" stroke-linejoin="round">${glyphs}</g>`
    : "";
  return `${outline}<g transform="${place}" fill="${paint.fill}">${glyphs}</g>`;
}
