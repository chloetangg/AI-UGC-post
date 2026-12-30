import type { Font } from "fontkit";
import { FULL, layoutText, pencil, softly, type Template, type TextBox, type Tile, type Words } from "./draw";
import type { AltCoverTemplateId } from "./post-layout";
import { ART_HEIGHT, ART_WIDTH } from "./types";
import { measureTextWidth, paintText } from "./typography";

/*
 * Pages 3, 4, 6, 7, 10 and 12 of the Canva file "SeedAI 小红书封面模板", in its own 1050×1400 units.
 * The slogans on those pages (让打工人回血的一顿饭, 慢慢吃，慢慢聊, a slow lunch in the garden, No.01) are left out:
 * the guest did not say them. The second line is the guest's own point.
 */

const MID_X = ART_WIDTH / 2;
const TAN = "#A5855F";
const INK = "#2C2A26";
const WINE = "#57121C";
const WINE_CREAM = "#FBE9CF";
const FRAME_BROWN = "#523012";

export const ALT_TITLE_BOX: Record<AltCoverTemplateId, TextBox> = {
  "doodle-title": { maxSize: 158, minSize: 92, width: 750, cityWithPlace: true },
  "top-block": { maxSize: 116, minSize: 84, width: 860, cityWithPlace: true },
  "middle-band": { maxSize: 106, minSize: 80, width: 850, cityWithPlace: true },
  magazine: { maxSize: 100, minSize: 84, width: 900, cityWithPlace: true },
  "framed-grid": { maxSize: 78, minSize: 66, width: 690, cityWithPlace: true },
  "wine-strip": { maxSize: 106, minSize: 80, width: 850, cityWithPlace: true },
};

type Lines = { lines: string[]; size: number };

/** Centred lines; `middle` is the middle of the first one. */
function centred(text: Lines, font: Font, middle: number, step: number, fill: string, x = MID_X) {
  return text.lines
    .map((line, index) => paintText({ text: line, font, size: text.size, x, middle: middle + index * step, align: "center", fill }))
    .join("");
}

const heightOf = (text: Lines, step: number) => (text.lines.length - 1) * step + text.size;

/** A small loop with three ticks, like the ones around the plate on page 3. */
function curl(x: number, y: number, turn: number) {
  return `<g transform="translate(${x} ${y}) rotate(${turn})">${pencil(
    "M0 62 C14 26 62 18 62 48 C62 68 36 66 42 46 C50 22 92 36 88 84",
    "#fff",
    7,
  )}${pencil("M14 14 L6 -6 M44 6 L46 -16 M74 14 L86 -4", "#fff", 7)}</g>`;
}

/** Page 3: white title between a spoon and a fork, on one photo. */
function drawDoodleTitle({ title, subtitle, noPraise, foodCentred }: Words, font: Font) {
  const main = layoutText(title, font, ALT_TITLE_BOX["doodle-title"]);
  const step = main.size * 1.12;
  const first = 256;
  const last = first + (main.lines.length - 1) * step;
  const half = Math.max(290, ...main.lines.map((line) => measureTextWidth(line, main.size, font) / 2));
  const middle = (first + last) / 2;
  const spoon = `<g transform="translate(${MID_X - half - 52} ${middle})">${pencil(
    "M2 -4 C-22 -10 -32 -34 -22 -48 C-10 -62 16 -56 20 -36 C24 -20 16 -6 2 -4 Z M2 -4 C4 14 10 32 14 54",
    "#fff",
    6,
  )}</g>`;
  const fork = `<g transform="translate(${MID_X + half + 52} ${middle})">${pencil(
    "M-14 -54 L-18 -26 C-18 -8 14 0 20 -18 L26 -46 M2 -52 L-2 -14 M0 -8 C-4 14 -8 34 -14 54",
    "#fff",
    6,
  )}</g>`;
  const word = [..."DELICIOUS"];
  const arc = word
    .map((letter, index) => {
      const turn = (index - (word.length - 1) / 2) * 6.6;
      const angle = (turn * Math.PI) / 180;
      return `<g transform="translate(${MID_X + Math.sin(angle) * 296} ${first - main.size / 2 - 56 + (1 - Math.cos(angle)) * 296}) rotate(${turn})">${paintText(
        { text: letter, font, size: 44, x: 0, middle: 0, align: "center", fill: "#fff" },
      )}</g>`;
    })
    .join("");
  // A title of three lines reaches the bubble.
  const bubble =
    last + main.size / 2 < 520
      ? pencil("M262 640 C214 646 186 624 186 592 C186 560 222 540 266 540 C314 540 342 562 340 592 C338 612 326 624 306 632 L312 654 L284 639", "#fff", 5) +
        paintText({ text: "Good", font, size: 44, x: 263, middle: 590, align: "center", fill: "#fff" })
      : "";
  const sub = layoutText(subtitle, font, { maxSize: 60, minSize: 50, width: 900 });
  const subStep = sub.size * 1.2;
  return softly(
    centred(main, font, first, step, "#fff") +
      spoon +
      fork +
      (noPraise ? "" : arc + bubble) +
      // They stand around the plate, so without one in the middle they would point at nothing.
      (foodCentred ? curl(838, 640, 28) + curl(108, 1096, -24) : "") +
      centred(sub, font, 1290 - (sub.lines.length - 1) * subStep, subStep, "#fff"),
  );
}

/** The guest's line, then the title, in a block as tall as the words need. */
function blockText({ title, subtitle }: Words, font: Font, box: TextBox, subMax: number, gap: number) {
  const main = layoutText(title, font, box);
  const sub = layoutText(subtitle, font, { maxSize: subMax, minSize: 42, width: 880 });
  const step = main.size * 1.1;
  const subStep = sub.size * 1.2;
  const subHeight = subtitle ? heightOf(sub, subStep) + gap : 0;
  const paint = (top: number, fill: string) =>
    (subtitle ? centred(sub, font, top + sub.size / 2, subStep, fill) : "") +
    centred(main, font, top + subHeight + main.size / 2, step, fill);
  return { main, step, subHeight, height: subHeight + heightOf(main, step), paint };
}

function topBlock(words: Words, font: Font) {
  const text = blockText(words, font, ALT_TITLE_BOX["top-block"], 50, 32);
  const height = Math.max(280, text.height + 100);
  return { ...text, blockHeight: height, top: (height - text.height) / 2 };
}

/** Page 4: a tan block over one photo. */
function drawTopBlock(words: Words, font: Font) {
  const block = topBlock(words, font);
  const { main, step, top, subHeight } = block;
  const widest = Math.max(...main.lines.map((line) => measureTextWidth(line, main.size, font)));
  const middle = top + subHeight + main.size / 2 + ((main.lines.length - 1) * step) / 2;
  // The dashes beside a short title.
  const room = MID_X - widest / 2;
  const dash = (x: number) => `<rect x="${x}" y="${middle - 12}" width="65" height="25" fill="#fff"/>`;
  const dashes = room >= 150 ? dash(room - 105) + dash(ART_WIDTH - room + 40) : "";
  return `<rect width="${ART_WIDTH}" height="${block.blockHeight}" fill="${TAN}"/>${block.paint(top, "#fff")}${dashes}`;
}

function middleBand(words: Words, font: Font) {
  const text = blockText(words, font, ALT_TITLE_BOX["middle-band"], 48, 26);
  const height = Math.max(220, text.height + 72);
  return { ...text, y: 705 - height / 2, bandHeight: height };
}

/** Page 6: a tan band between two photos. */
function drawMiddleBand(words: Words, font: Font) {
  const { y, bandHeight, height, paint } = middleBand(words, font);
  return `<rect y="${y}" width="${ART_WIDTH}" height="${bandHeight}" fill="${TAN}"/>${paint(y + (bandHeight - height) / 2, "#fff")}`;
}

function magazineText({ title, subtitle }: Words, font: Font) {
  const main = layoutText(title, font, ALT_TITLE_BOX.magazine);
  const sub = layoutText(subtitle, font, { maxSize: 44, minSize: 40, width: 880 });
  const step = main.size * 1.14;
  const height = heightOf(main, step) + (subtitle ? 26 + heightOf(sub, sub.size * 1.2) : 0);
  // More words take their room from the two photos alike.
  const extra = Math.max(0, height + 68 - 220);
  const top = 710 - extra / 2;
  const bottom = 930 + extra / 2;
  return { main, sub, step, height, top, bottom };
}

/** Page 7: a magazine page with two photos. */
function drawMagazine(words: Words, font: Font) {
  const { main, sub, step, height, top, bottom } = magazineText(words, font);
  const first = (top + bottom - height) / 2 + main.size / 2;
  const subFirst = first + (main.lines.length - 1) * step + main.size / 2 + 26 + sub.size / 2;
  return (
    paintText({ text: "BANGKOK TABLE", font, size: 30, x: 70, middle: 76, tracking: 0.12, fill: INK }) +
    centred(main, font, first, step, INK) +
    (words.subtitle ? centred(sub, font, subFirst, sub.size * 1.2, "#7B705E") : "")
  );
}

/** Page 10: four photos in a brown frame, with a label on the cross and one at the bottom. */
function drawFramedGrid({ title, subtitle }: Words, font: Font) {
  const main = layoutText(title, font, ALT_TITLE_BOX["framed-grid"]);
  const step = main.size * 1.14;
  const width = Math.max(560, ...main.lines.map((line) => measureTextWidth(line, main.size, font) + 110));
  const height = 120 + (main.lines.length - 1) * step;
  // The label and the round arrow are centred on the page together.
  const left = (ART_WIDTH - (width + 22 + 120)) / 2;
  const arrowX = left + width + 22 + 60;
  const label = `<rect x="${left}" y="${700 - height / 2}" width="${width}" height="${height}" rx="60" fill="#F1EFEA"/>${centred(
    main,
    font,
    700 - ((main.lines.length - 1) * step) / 2,
    step,
    "#1A1A1A",
    left + width / 2,
  )}`;
  const arrow = `<circle cx="${arrowX}" cy="700" r="60" fill="#F0922B"/>${pencil(
    `M${arrowX - 26} 726 L${arrowX + 26} 674 M${arrowX - 14} 673 L${arrowX + 27} 673 L${arrowX + 27} 714`,
    "#2A2A2A",
    9,
  )}`;
  if (!subtitle) return label + arrow;
  const sub = layoutText(subtitle, font, { maxSize: 54, minSize: 46, width: 780 });
  const subStep = sub.size * 1.2;
  const subHeight = 92 + (sub.lines.length - 1) * subStep;
  return (
    label +
    arrow +
    `<rect x="90" y="${1322 - subHeight}" width="870" height="${subHeight}" rx="46" fill="#fff"/>` +
    centred(sub, font, 1322 - subHeight + 46, subStep, "#333")
  );
}

function wineText({ title, subtitle }: Words, font: Font) {
  const main = layoutText(title, font, ALT_TITLE_BOX["wine-strip"]);
  const sub = layoutText(subtitle, font, { maxSize: 46, minSize: 42, width: 880 });
  const step = main.size * 1.1;
  const height = heightOf(main, step) + (subtitle ? 26 + heightOf(sub, sub.size * 1.2) : 0);
  // The band ends at the small photos, so more words shorten the large one.
  const top = Math.min(870, 1070 - height - 64);
  return { main, sub, step, height, top };
}

/** Page 12: one large photo, a wine red band, three small photos. */
function drawWineStrip(words: Words, font: Font) {
  const { main, sub, step, height, top } = wineText(words, font);
  const first = (top + 1070 - height) / 2 + main.size / 2;
  const subFirst = first + (main.lines.length - 1) * step + main.size / 2 + 26 + sub.size / 2;
  return centred(main, font, first, step, WINE_CREAM) + (words.subtitle ? centred(sub, font, subFirst, sub.size * 1.2, WINE_CREAM) : "");
}

const FRAMES: Tile[] = [36, 730].flatMap((y) => [36, 539].map((x) => ({ x, y, width: 475, height: 634 })));

export const ALT_TEMPLATES: Record<AltCoverTemplateId, Template> = {
  "doodle-title": { titleFont: "jingnabobohei", background: "#000", tiles: () => FULL, draw: drawDoodleTitle },
  "top-block": {
    titleFont: "jingnabobohei",
    background: TAN,
    tiles: (words, font) => {
      const y = topBlock(words, font).blockHeight - 1;
      return [{ x: 0, y, width: ART_WIDTH, height: ART_HEIGHT - y }];
    },
    draw: drawTopBlock,
  },
  "middle-band": {
    titleFont: "jingnabobohei",
    background: TAN,
    tiles: (words, font) => {
      const { y, bandHeight } = middleBand(words, font);
      const below = y + bandHeight - 1;
      return [
        { x: 0, y: 0, width: ART_WIDTH, height: y + 1 },
        { x: 0, y: below, width: ART_WIDTH, height: ART_HEIGHT - below },
      ];
    },
    draw: drawMiddleBand,
  },
  magazine: {
    titleFont: "jiangchengheiti",
    background: "#F6F2EA",
    tiles: (words, font) => {
      const { top, bottom } = magazineText(words, font);
      return [
        { x: 70, y: 120, width: 910, height: top - 120 },
        { x: 70, y: bottom, width: 910, height: 1330 - bottom },
      ];
    },
    draw: drawMagazine,
  },
  "framed-grid": { titleFont: "jingnabobohei", background: FRAME_BROWN, tiles: () => FRAMES, draw: drawFramedGrid },
  "wine-strip": {
    titleFont: "jingnabobohei",
    background: WINE,
    tiles: (words, font) => [
      { x: 0, y: 0, width: ART_WIDTH, height: wineText(words, font).top },
      ...[30, 367, 704].map((x) => ({ x, y: 1070, width: 316, height: 300 })),
    ],
    draw: drawWineStrip,
  },
};
