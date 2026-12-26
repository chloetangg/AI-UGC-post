import { Resvg } from "@resvg/resvg-js";
import type { Font } from "fontkit";
import { sanitizeCoverLine } from "./cover-title";
import { loadRequiredFonts, toUsedFont } from "./fonts";
import { encodeOutput, prepareTileImage } from "./image";
import { coverPhotoSlots, isCoverTemplateId, type CoverTemplateOptionId } from "./post-layout";
import { splitTitleIntoLines } from "./title-lines";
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
  tiles: (words: Words) => Tile[];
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

/** Page 1: big two-colour title on one photo. Words sit further from the edges than on the Canva page. */
function drawBigTitle({ title, subtitle }: Words, font: Font) {
  const margin = 76;
  const lines = twoLines(title, 3);
  const size = fitTextSize(lines, font, 196, ART_WIDTH - margin * 2);
  const first = margin + size * 0.56;
  const titleArt = lines
    .map((text, index) =>
      paintText({ text, font, size, x: margin, middle: first + index * size * 0.98, fill: index ? CREAM : "#FFFFFF" }),
    )
    .join("");
  const smileX = margin + measureTextWidth(lines[0], size, font) + 26;
  const smile =
    smileX + 130 <= ART_WIDTH - margin
      ? `<g transform="translate(${smileX} ${first - 10})"><circle cx="26" cy="22" r="9" fill="#fff"/><circle cx="66" cy="14" r="9" fill="#fff"/>${pencil(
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
  const lines = twoLines(title, 3);
  const size = fitTextSize(lines, font, 138, 690);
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
  if (lines[1]) {
    const width = measureTextWidth(lines[1], size, font) + size * 0.58;
    const left = Math.max(111, Math.min(961 - width, Math.max(202, top.right + 40 - width)));
    stickers += sticker(lines[1], left, 174 + size * 1.21).art;
  }
  const waves =
    pencil("M112 396 q14 -14 28 -2 t30 -4", red, 11) + pencil("M118 430 q14 -14 28 -2 t30 -4", red, 11);
  const burst =
    pencil("M902 148 C924 128 962 130 962 156 C962 176 936 172 944 156 C954 140 984 166 966 208", CREAM, 7) +
    pencil("M950 118 L956 102 M980 126 L996 104 M1000 152 L1022 140", CREAM, 7);
  const line = subtitle ? `> ${subtitle} <` : "";
  const bottom =
    paintText({ text: line, font, size: fitTextSize([line], font, 64, 940), x: MID_X, middle: 1270, align: "center", fill: CREAM }) +
    paintText({ text: "Yummy Yummy", font, size: 36, x: MID_X, middle: 1334, align: "center", fill: CREAM });
  return waves + stickers + softly(burst + bottom);
}

/** Page 5: two photos stacked, white and yellow pills over the seam. */
function drawStackedPills({ title, subtitle }: Words, font: Font) {
  const label = (options: { text: string; max: number; pad: number; minWidth: number; height: number; at: string; fill: string }) => {
    const size = fitTextSize([options.text], font, options.max, 770);
    const width = Math.max(options.minWidth, measureTextWidth(options.text, size, font) + options.pad * 2);
    return {
      width,
      art: `<g transform="${options.at}">${pill({ width, height: options.height, radius: options.height / 2, fill: options.fill, border: 5, drop: 8 })}${paintText(
        { text: options.text, font, size, x: 0, middle: 0, align: "center", fill: "#1A1A1A" },
      )}</g>`,
    };
  };
  const main = label({
    text: title,
    max: 104,
    pad: 62,
    minWidth: 600,
    height: 148,
    at: `translate(510 ${subtitle ? 644 : 700}) rotate(-1)`,
    fill: "#FFFEFA",
  });
  if (!subtitle) return main.art;
  const sub = label({
    text: subtitle,
    max: 62,
    pad: 56,
    minWidth: main.width * 0.86,
    height: 112,
    at: "translate(530 774) rotate(1.8)",
    fill: "#FFDC66",
  });
  return main.art + sub.art;
}

function memoLines({ subtitle, points }: Words) {
  return [subtitle, ...points].filter(Boolean).slice(0, 3);
}

const memoLineY = (index: number) => 384 + index * 92;

/** The photos start under the last ticked line, so a shorter list leaves no gap. */
function memoTiles(words: Words): Tile[] {
  const top = memoLineY(Math.max(1, memoLines(words).length) - 1) + 92;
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
  const title = paintText({
    text: words.title,
    font,
    size: fitTextSize([words.title], font, 92, 925),
    x: 64,
    middle: 276,
    fill: ink,
  });
  const lines = memoLines(words);
  const size = fitTextSize(lines, font, 48, 850);
  const list = lines
    .map((text, index) => {
      const y = memoLineY(index);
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

/** Page 9: four photos, cream title on the cross. */
function drawGridPlain({ title, subtitle }: Words, font: Font) {
  const corner = ["Share", "the Moment"]
    .map((text, index) => paintText({ text, font, size: 32, x: 41, middle: 54 + index * 35, fill: PALE_YELLOW }))
    .join("");
  return softly(
    paintText({ text: title, font, size: fitTextSize([title], font, 176, 960), x: MID_X, middle: 676, align: "center", fill: PALE_YELLOW }) +
      paintText({ text: subtitle, font, size: fitTextSize([subtitle], font, 68, 940), x: MID_X, middle: 830, align: "center", fill: PALE_YELLOW }) +
      corner +
      paintText({ text: "@What I eat today.", font, size: 42, x: 1009, middle: 1338, align: "right", fill: "#F7F2DD" }),
  );
}

/** Page 11: four photos, yellow and white titles with a thick black outline. */
function drawGridOutline({ title, subtitle }: Words, font: Font) {
  const tracking = 0.05;
  const size = fitTextSize([title], font, 140, 930, tracking);
  const subSize = fitTextSize([subtitle], font, 72, 930, tracking);
  const petal = (x: number, y: number, turn: number) =>
    `<path transform="translate(${x} ${y}) rotate(${turn})" d="M0 0 C-20 -14 -20 -46 0 -54 C20 -46 20 -14 0 0 Z" fill="#fff" fill-opacity="0.35" stroke="#fff" stroke-width="4"/>`;
  return (
    petal(918, 556, -14) +
    petal(944, 566, 28) +
    petal(958, 590, 66) +
    paintText({ text: title, font, size, x: MID_X, middle: 646, align: "center", tracking, fill: "#FFD84D", stroke: { color: "#000", width: size * 0.163 } }) +
    paintText({
      text: subtitle,
      font,
      size: subSize,
      x: MID_X,
      middle: 646 + size * 0.62 + subSize * 0.8,
      align: "center",
      tracking,
      fill: "#fff",
      stroke: { color: "#000", width: subSize * 0.163 },
    })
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
  const photos = await Promise.all(template.tiles(words).map((tile, index) => paintPhoto(sources, index, tile)));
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
