import { Resvg } from "@resvg/resvg-js";
import type { Font } from "fontkit";
import { sanitizeCoverLine } from "./cover-title";
import { loadRequiredFonts, toUsedFont } from "./fonts";
import { encodeOutput, prepareTileImage } from "./image";
import { coverPhotoSlots, isCoverTemplateId, type CoverTemplateOptionId } from "./post-layout";
import { titleBreaks } from "./title-lines";
import { fitTextSize, keepRenderableCoverText, measureTextWidth, paintText, toGraphemes } from "./typography";
import {
  ART_HEIGHT,
  ART_WIDTH,
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  CoverComposeError,
  type ComposeRequest,
  type ComposeResult,
  type FontId,
} from "./types";

/*
 * The covers with words follow pages 3, 2, 5, 8, 9 and 11 of the Canva file "SeedAI 小红书封面模板".
 * Every number below is in that file's own 1050×1400 units.
 */

type Tile = { x: number; y: number; width: number; height: number };
type Words = { title: string; subtitle: string; points: string[] };
type Template = {
  titleFont: FontId;
  background: string;
  tiles: (words: Words, font: Font) => Tile[];
  draw: (words: Words, font: Font) => string;
};

const CREAM = "#FFF1D6";
const PALE_YELLOW = "#FFF6D8";
const MID_X = ART_WIDTH / 2;
const HALF_W = ART_WIDTH / 2;
const HALF_H = ART_HEIGHT / 2;

const FULL: Tile[] = [{ x: 0, y: 0, width: ART_WIDTH, height: ART_HEIGHT }];
// Tiles overlap by one unit so no hairline shows between photos.
const STACKED: Tile[] = [
  { x: 0, y: 0, width: ART_WIDTH, height: HALF_H + 1 },
  { x: 0, y: HALF_H, width: ART_WIDTH, height: HALF_H },
];
const GRID: Tile[] = [
  { x: 0, y: 0, width: HALF_W + 1, height: HALF_H + 1 },
  { x: HALF_W, y: 0, width: HALF_W, height: HALF_H + 1 },
  { x: 0, y: HALF_H, width: HALF_W + 1, height: HALF_H },
  { x: HALF_W, y: HALF_H, width: HALF_W, height: HALF_H },
];

/** Keeps light lettering readable on a light plate. */
const SOFT_SHADOW =
  '<filter id="soft" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="3" stdDeviation="7" flood-color="#000" flood-opacity="0.45"/></filter>';
const softly = (body: string) => `<g filter="url(#soft)">${body}</g>`;

function pencil(d: string, color: string, width: number) {
  return `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
}

function pill(options: { width: number; height: number; radius: number; fill: string; border?: number; drop?: number }) {
  const { width, height, radius, fill, border = 0, drop = 0 } = options;
  const box = (dx: number, dy: number, paint: string) =>
    `<rect x="${-width / 2 + dx}" y="${-height / 2 + dy}" width="${width}" height="${height}" rx="${radius}" ${paint}/>`;
  const ink = `fill="#1A1A1A" stroke="#1A1A1A" stroke-width="${border}"`;
  return `${drop ? box(drop, drop, ink) : ""}${box(0, 0, border ? `fill="${fill}" stroke="#1A1A1A" stroke-width="${border}"` : `fill="${fill}"`)}`;
}

type TextBox = {
  maxSize: number;
  /** Below this size the text takes one more line, up to 3. */
  minSize: number;
  width: number;
  /** Up to this many characters stay on one line. Without it, one line is kept while it is large enough. */
  oneLineMax?: number;
  tracking?: number;
  /** Room around each line, in em. */
  pad?: number;
};

/** The room each template has for its main title. */
export const TITLE_BOX: Record<Exclude<CoverTemplateOptionId, "photo-only">, TextBox> = {
  "big-title": { maxSize: 150, minSize: 95, width: 780, oneLineMax: 5 },
  "tilted-stickers": { maxSize: 138, minSize: 90, width: 770, oneLineMax: 3, pad: 0.58 },
  "stacked-pills": { maxSize: 104, minSize: 84, width: 770 },
  "memo-note": { maxSize: 92, minSize: 84, width: 925 },
  "grid-plain": { maxSize: 176, minSize: 95, width: 960 },
  "grid-outline": { maxSize: 140, minSize: 88, width: 930, tracking: 0.05 },
};

/** Breaks a line where it reads well and the letters stay large, so a long title gets more lines, not smaller letters. */
export function layoutText(text: string, font: Font, box: TextBox): { lines: string[]; size: number } {
  const { maxSize, minSize, width, oneLineMax, tracking = 0, pad = 0 } = box;
  const sizeOf = (lines: string[]) =>
    Math.min(maxSize, ...lines.map((line) => width / (measureTextWidth(line, 1, font, tracking) + pad)));
  const split = (line: string) => {
    const best = titleBreaks(line)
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

/** Page 3's hand-drawn curl with three lashes. */
function curl(x: number, y: number, turn: number) {
  return `<g transform="translate(${x} ${y}) rotate(${turn}) scale(0.88)">${pencil(
    "M-50 30 C-46 -8 -18 -28 4 -22 C26 -16 22 12 4 10 C-12 8 -8 -18 12 -20 C34 -20 48 4 50 28 M-26 -46 L-34 -68 M4 -50 L6 -76 M32 -44 L44 -64",
    "#fff",
    8,
  )}</g>`;
}

/** Page 3: white title between a spoon and a fork, small drawings on one photo. The page has no subtitle; it goes under the title. */
function drawBigTitle({ title, subtitle }: Words, font: Font) {
  const white = "#fff";
  const top = 166;
  const { lines, size } = layoutText(title, font, TITLE_BOX["big-title"]);
  const step = size * 1.08;
  const titleArt = lines
    .map((text, index) => paintText({ text, font, size, x: MID_X, middle: top + size / 2 + index * step, align: "center", fill: white }))
    .join("");
  const titleBottom = top + size + (lines.length - 1) * step;

  const letters = [..."DELICIOUS"];
  const radius = 346;
  const arc = letters
    .map((text, index) => {
      const turn = (index - (letters.length - 1) / 2) * 5.7;
      return `<g transform="rotate(${turn} ${MID_X} ${116 + radius})">${paintText({ text, font, size: 42, x: MID_X, middle: 116, align: "center", fill: white })}</g>`;
    })
    .join("");

  const half = Math.max(...lines.map((line) => measureTextWidth(line, size, font))) / 2;
  const cutleryTop = (top + titleBottom) / 2 - 56;
  const spoon = `<g transform="translate(${MID_X - half - 74} ${cutleryTop})"><ellipse cx="24" cy="32" rx="21" ry="30" transform="rotate(-12 24 32)" fill="none" stroke="${white}" stroke-width="5"/>${pencil(
    "M27 62 L42 104 C46 113 58 108 55 99 L39 57",
    white,
    5,
  )}</g>`;
  const fork = `<g transform="translate(${MID_X + half + 12} ${cutleryTop})">${pencil(
    "M24 62 L6 100 C2 110 14 114 18 106 L35 65 M14 20 L20 46 C22 58 30 64 40 62 C50 60 54 50 56 40 L60 14 M30 16 L34 44 M46 14 L45 42",
    white,
    5,
  )}</g>`;

  const sub = layoutText(subtitle, font, { maxSize: 60, minSize: 48, width: 820 });
  const subStep = sub.size * 1.2;
  const subTop = titleBottom + 32;
  const subArt = subtitle
    ? sub.lines
        .map((text, index) =>
          paintText({ text, font, size: sub.size, x: MID_X, middle: subTop + sub.size / 2 + index * subStep, align: "center", fill: white }),
        )
        .join("")
    : "";
  const wordsBottom = subtitle ? subTop + sub.size + (sub.lines.length - 1) * subStep : titleBottom;

  // The drawings keep their place on the page and move down only when the words reach them.
  const down = Math.max(0, wordsBottom + 36 - 538);
  const bubble = `<g transform="translate(263 ${584 + down})">${pencil(
    "M-10 44 C-50 44 -78 28 -78 0 C-78 -28 -44 -46 0 -46 C46 -46 78 -28 78 0 C78 20 62 34 40 40 L42 68 L14 44 C6 45 -2 45 -10 44 Z",
    white,
    4,
  )}${paintText({ text: "Good", font, size: 46, x: 0, middle: 0, align: "center", fill: white })}</g>`;
  const curls = curl(748, 640 + down, 0) + curl(872, 688 + down, 32) + curl(924, 798 + down, 95) + curl(158, 1118, -78) + curl(236, 1210, 168);
  const footer = ["YUMMY", "FOOOOD SHARE"]
    .map((text, index) => {
      const line = { text, font, size: 24, middle: 1310 + index * 27, fill: white };
      return paintText({ ...line, x: 76 }) + paintText({ ...line, x: ART_WIDTH - 76, align: "right" });
    })
    .join("");
  return softly(titleArt + arc + spoon + fork + subArt + bubble + curls + footer);
}

/** Page 2: two tilted cream stickers on one photo. */
function drawTiltedStickers({ title, subtitle }: Words, font: Font) {
  const red = "#8E1B16";
  const { lines, size } = layoutText(title, font, TITLE_BOX["tilted-stickers"]);
  const height = size * 1.45;
  const sticker = (text: string, left: number, middle: number) => {
    const width = measureTextWidth(text, size, font) + size * 0.58;
    return {
      right: left + width,
      art: `<g transform="translate(${left + width / 2} ${middle}) rotate(-3)">${pill({ width, height, radius: size * 0.33, fill: CREAM })}${paintText(
        { text, font, size, x: 0, middle: 0, align: "center", fill: red },
      )}</g>`,
    };
  };
  const top = sticker(lines[0], 111, 174);
  let stickers = top.art;
  let right = top.right;
  lines.slice(1).forEach((text, index) => {
    const width = measureTextWidth(text, size, font) + size * 0.58;
    const left = Math.max(111, Math.min(961 - width, Math.max(202, right + 40 - width)));
    const next = sticker(text, left, 174 + (index + 1) * size * 1.21);
    stickers += next.art;
    right = next.right;
  });
  // The waves sit under the last sticker.
  const wavesDown = Math.max(0, 174 + (lines.length - 1) * size * 1.21 + height / 2 + 40 - 382);
  const waves = `<g transform="translate(0 ${wavesDown})">${pencil("M112 396 q14 -14 28 -2 t30 -4", red, 11)}${pencil(
    "M118 430 q14 -14 28 -2 t30 -4",
    red,
    11,
  )}</g>`;
  const burst =
    pencil("M902 148 C924 128 962 130 962 156 C962 176 936 172 944 156 C954 140 984 166 966 208", CREAM, 7) +
    pencil("M950 118 L956 102 M980 126 L996 104 M1000 152 L1022 140", CREAM, 7);
  const sub = layoutText(subtitle, font, { maxSize: 64, minSize: 50, width: 940, pad: 2 });
  const bottom =
    sub.lines
      .map((line, index) => {
        const text = subtitle ? `${index === 0 ? "> " : ""}${line}${index === sub.lines.length - 1 ? " <" : ""}` : "";
        const middle = 1270 - (sub.lines.length - 1 - index) * sub.size * 1.2;
        return paintText({ text, font, size: sub.size, x: MID_X, middle, align: "center", fill: CREAM });
      })
      .join("") +
    paintText({ text: "Yummy Yummy", font, size: 36, x: MID_X, middle: 1334, align: "center", fill: CREAM });
  return waves + stickers + softly(burst + bottom);
}

/** Page 5: two photos stacked, white and yellow pills over the seam. */
function drawStackedPills({ title, subtitle }: Words, font: Font) {
  const label = (options: { text: string; box: TextBox; pad: number; minWidth: number; oneLine: number }) => {
    const { lines, size } = layoutText(options.text, font, options.box);
    const widest = Math.max(...lines.map((line) => measureTextWidth(line, size, font)));
    const width = Math.max(options.minWidth, widest + options.pad * 2);
    const height = options.oneLine + (lines.length - 1) * size * 1.15;
    const words = lines
      .map((text, index) =>
        paintText({ text, font, size, x: 0, middle: (index - (lines.length - 1) / 2) * size * 1.15, align: "center", fill: "#1A1A1A" }),
      )
      .join("");
    const art = (at: string, fill: string) =>
      `<g transform="${at}">${pill({ width, height, radius: options.oneLine / 2, fill, border: 5, drop: 8 })}${words}</g>`;
    return { width, extra: height - options.oneLine, art };
  };
  const main = label({ text: title, box: TITLE_BOX["stacked-pills"], pad: 62, minWidth: 600, oneLine: 148 });
  if (!subtitle) return main.art("translate(510 700) rotate(-1)", "#FFFEFA");
  const sub = label({
    text: subtitle,
    box: { maxSize: 62, minSize: 48, width: 770 },
    pad: 56,
    minWidth: main.width * 0.86,
    oneLine: 112,
  });
  return (
    main.art(`translate(510 ${644 - main.extra / 2}) rotate(-1)`, "#FFFEFA") +
    sub.art(`translate(530 ${774 + sub.extra / 2}) rotate(1.8)`, "#FFDC66")
  );
}

function memoLines({ subtitle, points }: Words) {
  return [subtitle, ...points].filter(Boolean).slice(0, 3);
}

/** A title of 2 lines pushes the list and the photos down. */
function memoTitle(words: Words, font: Font) {
  const { lines, size } = layoutText(words.title, font, TITLE_BOX["memo-note"]);
  return { lines, size, lineY: (index: number) => 384 + (lines.length - 1) * size * 1.15 + index * 92 };
}

/** The photos start under the last ticked line, so a shorter list leaves no gap. */
function memoTiles(words: Words, font: Font): Tile[] {
  const top = memoTitle(words, font).lineY(Math.max(1, memoLines(words).length) - 1) + 92;
  return [60, 535].map((x) => ({ x, y: top, width: 455, height: 1300 - top }));
}

function bangkokTime() {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Bangkok",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date());
}

/** Page 8: phone memo with ticked lines over two photos. */
function drawMemo(words: Words, font: Font) {
  const gold = "#E3A008";
  const ink = "#222222";
  const header =
    pencil("M70 68 L50 90 L70 112", gold, 7) +
    paintText({ text: "备忘录", font, size: 42, x: 87, middle: 90, fill: gold }) +
    paintText({ text: "完成", font, size: 42, x: 999, middle: 90, align: "right", fill: gold }) +
    paintText({ text: `今天 ${bangkokTime()}`, font, size: 28, x: MID_X, middle: 168, align: "center", fill: "#A8A49A" });
  const heading = memoTitle(words, font);
  const title = heading.lines
    .map((text, index) =>
      paintText({ text, font, size: heading.size, x: 64, middle: 276 + index * heading.size * 1.15, fill: ink }),
    )
    .join("");
  const lines = memoLines(words);
  const size = fitTextSize(lines, font, 48, 850);
  const list = lines
    .map((text, index) => {
      const y = heading.lineY(index);
      return `<circle cx="87" cy="${y}" r="26" fill="#E8B53C"/>${pencil(`M75 ${y} L84 ${y + 9} L100 ${y - 9}`, "#fff", 6)}${paintText({
        text,
        font,
        size,
        x: 135,
        middle: y,
        fill: ink,
      })}`;
    })
    .join("");
  return header + title + list;
}

/** The title and the line under it, on the cross of the four photos. More lines grow both ways. */
function crossText(
  { title, subtitle }: Words,
  font: Font,
  style: { box: TextBox; subMax: number; subWidth: number; middle: number; subMiddle: (size: number, subSize: number) => number },
) {
  const main = layoutText(title, font, style.box);
  const sub = layoutText(subtitle, font, { maxSize: style.subMax, minSize: 50, width: style.subWidth, tracking: style.box.tracking });
  const step = main.size * 1.12;
  const up = ((main.lines.length - 1) * step) / 2;
  const subTop = style.subMiddle(main.size, sub.size) + up;
  return {
    up,
    size: main.size,
    subSize: sub.size,
    title: main.lines.map((text, index) => ({ text, middle: style.middle - up + index * step })),
    subtitle: sub.lines.map((text, index) => ({ text, middle: subTop + index * sub.size * 1.2 })),
  };
}

/** Page 9: four photos, cream title on the cross. */
function drawGridPlain(words: Words, font: Font) {
  const text = crossText(words, font, {
    box: TITLE_BOX["grid-plain"],
    subMax: 68,
    subWidth: 940,
    middle: 676,
    subMiddle: () => 830,
  });
  const paint = (lines: Array<{ text: string; middle: number }>, size: number) =>
    lines.map((line) => paintText({ ...line, font, size, x: MID_X, align: "center", fill: PALE_YELLOW })).join("");
  return softly(paint(text.title, text.size) + paint(text.subtitle, text.subSize));
}

/** Page 11: four photos, yellow and white titles with a thick black outline. */
function drawGridOutline(words: Words, font: Font) {
  const tracking = 0.05;
  const text = crossText(words, font, {
    box: TITLE_BOX["grid-outline"],
    subMax: 72,
    subWidth: 930,
    middle: 646,
    subMiddle: (size, subSize) => 646 + size * 0.62 + subSize * 0.8,
  });
  const petal = (x: number, y: number, turn: number) =>
    `<path transform="translate(${x} ${y - text.up}) rotate(${turn})" d="M0 0 C-20 -14 -20 -46 0 -54 C20 -46 20 -14 0 0 Z" fill="#fff" fill-opacity="0.35" stroke="#fff" stroke-width="4"/>`;
  const paint = (lines: Array<{ text: string; middle: number }>, size: number, fill: string) =>
    lines
      .map((line) =>
        paintText({ ...line, font, size, x: MID_X, align: "center", tracking, fill, stroke: { color: "#000", width: size * 0.163 } }),
      )
      .join("");
  return (
    petal(918, 556, -14) +
    petal(944, 566, 28) +
    petal(958, 590, 66) +
    paint(text.title, text.size, "#FFD84D") +
    paint(text.subtitle, text.subSize, "#fff")
  );
}

const TEMPLATES: Record<CoverTemplateOptionId, Template> = {
  "big-title": { titleFont: "jingnabobohei", background: "#000", tiles: () => FULL, draw: drawBigTitle },
  "tilted-stickers": { titleFont: "jingnabobohei", background: "#000", tiles: () => FULL, draw: drawTiltedStickers },
  "stacked-pills": { titleFont: "jingnabobohei", background: "#000", tiles: () => STACKED, draw: drawStackedPills },
  "memo-note": { titleFont: "jiangchengheiti", background: "#FFFEF8", tiles: memoTiles, draw: drawMemo },
  "grid-plain": { titleFont: "jingnabobohei", background: "#000", tiles: () => GRID, draw: drawGridPlain },
  "grid-outline": { titleFont: "jingnabobohei", background: "#000", tiles: () => GRID, draw: drawGridOutline },
  "photo-only": { titleFont: "jiangchengheiti", background: "#000", tiles: () => FULL, draw: () => "" },
};

async function paintPhoto(sources: Buffer[], index: number, tile: Tile) {
  const width = Math.round((tile.width / ART_WIDTH) * CANVAS_WIDTH);
  const height = Math.round((tile.height / ART_HEIGHT) * CANVAS_HEIGHT);
  const prepare = (source: Buffer) => prepareTileImage(source, width, height);
  // One unreadable extra photo must not cost the customer the cover.
  const photo = await prepare(sources[index % sources.length]).catch(() => prepare(sources[0]));
  return `<image x="${tile.x}" y="${tile.y}" width="${tile.width}" height="${tile.height}" preserveAspectRatio="none" href="${photo.dataUrl}"/>`;
}

export async function composeCover(request: ComposeRequest): Promise<ComposeResult> {
  const { templateId } = request;
  if (!isCoverTemplateId(templateId)) {
    throw new CoverComposeError(`Unknown templateId: ${templateId}`, 400);
  }
  if (!request.image?.length) {
    throw new CoverComposeError("image is required", 400);
  }
  const template = TEMPLATES[templateId];
  const loaded = await loadRequiredFonts([template.titleFont]);
  const used = loaded.get(template.titleFont);
  if (!used) {
    throw new CoverComposeError("Chinese font failed to load", 500);
  }
  const font = used.metricsFont;
  const clean = (text = "") => keepRenderableCoverText(sanitizeCoverLine(text), font);
  const words: Words = {
    title: clean(request.title),
    subtitle: clean(request.subtitle),
    points: (request.points ?? []).map(clean).filter((point) => toGraphemes(point).length > 1),
  };
  if (!words.title) {
    throw new CoverComposeError("title is required", 400);
  }

  const sources = [request.image, ...(request.images ?? [])]
    .filter((item) => item?.length)
    .slice(0, coverPhotoSlots(templateId));
  const photos = await Promise.all(template.tiles(words, font).map((tile, index) => paintPhoto(sources, index, tile)));
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${ART_WIDTH}" height="${ART_HEIGHT}" viewBox="0 0 ${ART_WIDTH} ${ART_HEIGHT}"><defs>${SOFT_SHADOW}</defs><rect width="${ART_WIDTH}" height="${ART_HEIGHT}" fill="${template.background}"/>${photos.join("")}${template.draw(words, font)}</svg>`;
  const png = new Resvg(svg, {
    fitTo: { mode: "width", value: CANVAS_WIDTH },
    font: { loadSystemFonts: false },
  })
    .render()
    .asPng();
  const encoded = await encodeOutput(Buffer.from(png), request.format ?? "png");

  return {
    ...encoded,
    templateId,
    usedFont: toUsedFont(used),
    width: CANVAS_WIDTH,
    height: CANVAS_HEIGHT,
  };
}
