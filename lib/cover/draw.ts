import type { Font } from "fontkit";
import { titleBreaks } from "./title-lines";
import { measureTextWidth, toGraphemes } from "./typography";
import { ART_HEIGHT, ART_WIDTH, type FontId } from "./types";

/** What every cover template is drawn with. */
export type Tile = { x: number; y: number; width: number; height: number };
export type Words = {
  title: string;
  subtitle: string;
  points: string[];
  /** The guest did not like the food, so no decoration calls it good. */
  noPraise: boolean;
  /** One dish is in the middle of the photo. */
  foodCentred: boolean;
};
export type Template = {
  titleFont: FontId;
  background: string;
  tiles: (words: Words, font: Font) => Tile[];
  draw: (words: Words, font: Font) => string;
};

export const FULL: Tile[] = [{ x: 0, y: 0, width: ART_WIDTH, height: ART_HEIGHT }];

/** Keeps light lettering readable on a light plate. */
export const SOFT_SHADOW =
  '<filter id="soft" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="3" stdDeviation="7" flood-color="#000" flood-opacity="0.45"/></filter>';
export const softly = (body: string) => `<g filter="url(#soft)">${body}</g>`;

export function pencil(d: string, color: string, width: number) {
  return `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
}

export type TextBox = {
  maxSize: number;
  /** Below this size the text takes one more line, up to 3. */
  minSize: number;
  width: number;
  /** Up to this many characters stay on one line. Without it, one line is kept while it is large enough. */
  oneLineMax?: number;
  tracking?: number;
  /** Room around each line, in em. */
  pad?: number;
  /** Rather breaks 曼谷素坤逸 / 好吃的伊善菜 than 曼谷 / 素坤逸好吃的伊善菜. */
  cityWithPlace?: boolean;
};

/** Breaks a line where it reads well and the letters stay large, so a long title gets more lines, not smaller letters. */
export function layoutText(text: string, font: Font, box: TextBox): { lines: string[]; size: number } {
  const { maxSize, minSize, width, oneLineMax, tracking = 0, pad = 0 } = box;
  const sizeOf = (lines: string[]) =>
    Math.min(maxSize, ...lines.map((line) => width / (measureTextWidth(line, 1, font, tracking) + pad)));
  const split = (line: string) => {
    const best = titleBreaks(line)
      .map((item) => ({ ...item, score: item.score - (box.cityWithPlace && item.line1 === "曼谷" ? 40 : 0) }))
      .map((item) => ({ ...item, total: item.score + (sizeOf([item.line1, item.line2]) / maxSize) * 100 }))
      .sort((a, b) => b.total - a.total)[0];
    return best ? [best.line1, best.line2] : [line];
  };
  let lines = [text];
  const mustSplit = oneLineMax !== undefined && toGraphemes(text).length > oneLineMax;
  while (lines.length < 3 && ((mustSplit && lines.length === 1) || sizeOf(lines) < minSize)) {
    const widths = lines.map((line) => measureTextWidth(line, 1, font, tracking));
    const widest = widths.indexOf(Math.max(...widths));
    const next = lines.flatMap((line, index) => (index === widest ? split(line) : [line]));
    if (next.length === lines.length) break;
    lines = next;
  }
  return { lines, size: sizeOf(lines) };
}
