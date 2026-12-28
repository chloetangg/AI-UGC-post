import { promises as fs } from "node:fs";
import path from "node:path";
import { create, type Font } from "fontkit";

/** Outline of one character: [advance width, SVG path], in font units with y going up. */
export type CoverGlyphs = { unitsPerEm: number; glyphs: Record<string, [number, string]> };

let fontPromise: Promise<Font> | null = null;

/** 荆南波波黑, the font of the cover templates and of the Baan Ying covers. */
function loadFont() {
  fontPromise ??= fs
    .readFile(path.join(process.cwd(), "public", "fonts", "jingnabobohei.ttf"))
    .then((data) => create(data) as Font)
    .catch((error) => {
      fontPromise = null;
      throw error;
    });
  return fontPromise;
}

/**
 * The font file is 5 MB, so the browser gets only the outlines of the characters on this cover and draws them itself.
 * Characters the font does not have (Thai, emoji) are left out; the browser draws those with Noto Sans.
 */
export async function coverGlyphs(lines: string[]): Promise<CoverGlyphs> {
  const font = await loadFont();
  const glyphs: CoverGlyphs["glyphs"] = {};
  for (const char of new Set(lines.join(""))) {
    const code = char.codePointAt(0)!;
    if (!font.hasGlyphForCodePoint(code)) continue;
    const glyph = font.glyphForCodePoint(code);
    glyphs[char] = [glyph.advanceWidth, glyph.path.toSVG()];
  }
  return { unitsPerEm: font.unitsPerEm, glyphs };
}
