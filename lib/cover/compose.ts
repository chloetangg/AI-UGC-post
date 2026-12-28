import { Resvg } from "@resvg/resvg-js";
import type { Font } from "fontkit";
import { sanitizeCoverLine } from "./cover-title";
import { loadRequiredFonts, toUsedFont } from "./fonts";
import { encodeOutput, prepareTileImage } from "./image";
import { coverPhotoSlots, isCoverTemplateId, type CoverTemplateOptionId } from "./post-layout";
import { splitTitleIntoLines, titleBreaks } from "./title-lines";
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
 * The covers with words follow pages 1, 2, 5, 8, 9 and 11 of the Canva file "SeedAI 小红书封面模板".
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

function twoLines(text: string, oneLineMax: number) {
  // A comma is already a pause, so the line break takes its place and never leaves it at the start of line 2.
  const paused = text.match(/^([^，,]{2,})[，,]([^，,]{2,})$/u);
  if (paused && toGraphemes(text).length > oneLineMax) return [paused[1].trim(), paused[2].trim()];
  const { line1, line2 } = splitTitleIntoLines(text, { oneLineMax });
  return [line1.trim(), line2.trim()].filter(Boolean);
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
  "big-title": { maxSize: 196, minSize: 100, width: 898, oneLineMax: 3 },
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

/** Page 1: big two-colour title on one photo. Words sit further from the edges than on the Canva page. */
function drawBigTitle({ title, subtitle }: Words, font: Font) {
  const margin = 76;
  const { lines, size } = layoutText(title, font, TITLE_BOX["big-title"]);
  const first = margin + size * 0.56;
  const titleArt = lines
    .map((text, index) =>
      paintText({ text, font, size, x: margin, middle: first + index * size * 0.98, fill: index ? CREAM : "#FFFFFF" }),
    )
    .join("");
  const smileX = margin + measureTextWidth(lines[0], size, font) + 26;
  const smile =
    smileX + 130 <= ART_WIDTH - margin
      ? `<g transform="translate(${smileX} ${Math.min(first - 10, first + size * 0.45 - 88)})"><circle cx="26" cy="22" r="9" fill="#fff"/><circle cx="66" cy="14" r="9" fill="#fff"/>${pencil(
          "M4 62 C30 92 78 84 88 48 C94 22 66 26 72 46 C80 70 122 44 122 20 C122 0 98 4 92 24",
          "#fff",
          6,
        )}</g>`
      : "";
  const subLines = twoLines(subtitle, 8);
  const subSize = fitTextSize(subLines, font, 52, 670);
  const subArt = subLines
    .map((text, index) =>
      paintText({ text, font, size: subSize, x: margin, middle: 1306 - (subLines.length - 1 - index) * 53, fill: "#fff" }),
    )
    .join("");
  const small = ["Whatever your age is", "take time to have a meal every day"]
    .map((text, index) => paintText({ text, font, size: 16, x: margin, middle: 1350 + index * 17, fill: "#fff" }))
    .join("");
  const bowl =
    pencil("M882 1259 L969 1218", "#fff", 7) +
    pencil("M910 1264 L1004 1240", "#fff", 7) +
    `<g transform="rotate(-3 906 1306)">${paintText({ text: "每日一餐", font, size: 50, x: 906, middle: 1306, align: "center", fill: "#fff" })}</g>` +
    '<ellipse cx="906" cy="1351" rx="97" ry="12" fill="#fff"/>';
  return softly(`${titleArt}${smile}<g transform="translate(0 -44)">${subArt}${small}</g><g transform="translate(-30 -44)">${bowl}</g>`);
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
  "big-title": { titleFont: "jiangchengyuanti", background: "#000", tiles: () => FULL, draw: drawBigTitle },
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
