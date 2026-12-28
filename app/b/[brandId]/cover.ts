import type { CoverGlyphs } from "@/lib/brands/cover-glyphs";

/** Size of the designer's cover templates (3:4). */
const W = 1050;
const H = 1400;

/**
 * Covers from the designer's Canva file "SeedAI 小红书封面模板": pages 2 and 4 (one photo), 5 and 6 (two), 10 and 11
 * (four), then the photo alone. Texts printed on the templates are replaced by the guest's cover lines, the location
 * and the restaurant name.
 */
export const COVER_TEMPLATES = [
  { id: "stickers", photos: 1 },
  { id: "top-band", photos: 1 },
  { id: "two-stickers", photos: 2 },
  { id: "two-band", photos: 2 },
  { id: "four-frame", photos: 4 },
  { id: "four-title", photos: 4 },
  { id: "photo-only", photos: 1 },
] as const;

export type CoverTemplateId = (typeof COVER_TEMPLATES)[number]["id"];

/** A random template this guest has enough photos for. The plain photo is only used when the guest picks it. */
export function pickCoverTemplate(photoCount: number): CoverTemplateId {
  const fits = COVER_TEMPLATES.filter((item) => item.photos <= photoCount && item.id !== "photo-only");
  return (fits[Math.floor(Math.random() * fits.length)] ?? COVER_TEMPLATES[0]).id;
}

type Ink = { fill: string; stroke?: string; strokeWidth?: number; shadow?: boolean };

/** Draws text with the template font's outlines, and with `fallbackFont` for characters it does not have. */
function textPainter(c: CanvasRenderingContext2D, font: CoverGlyphs, fallbackFont: string) {
  type Run = { width: number; path?: Path2D; text?: string };
  const paths = new Map<string, Path2D>();

  function runs(text: string, size: number): Run[] {
    const out: Run[] = [];
    for (const char of text) {
      const glyph = font.glyphs[char];
      const last = out.at(-1);
      if (glyph) {
        let path = paths.get(char);
        if (!path) paths.set(char, (path = new Path2D(glyph[1])));
        out.push({ width: (glyph[0] / font.unitsPerEm) * size, path });
      } else if (last?.text != null) last.text += char;
      else out.push({ width: 0, text: char });
    }
    c.font = `700 ${size}px ${fallbackFont}`;
    for (const run of out) if (run.text != null) run.width = c.measureText(run.text).width;
    return out;
  }

  const widthOf = (text: string, size: number) => runs(text, size).reduce((sum, run) => sum + run.width, 0);
  const fit = (text: string, size: number, maxWidth: number) => Math.min(size, (size * maxWidth) / widthOf(text, size));

  /** Centred on (x, y). */
  function draw(text: string, x: number, y: number, size: number, ink: Ink) {
    const line = runs(text, size);
    const left = x - line.reduce((sum, run) => sum + run.width, 0) / 2;
    const baseline = y + size * 0.36;
    const scale = size / font.unitsPerEm;
    const pass = (stroke: boolean) => {
      let at = left;
      for (const run of line) {
        c.save();
        c.fillStyle = ink.fill;
        c.strokeStyle = ink.stroke ?? ink.fill;
        c.lineJoin = "round";
        if (ink.shadow) {
          c.shadowColor = "rgba(0,0,0,.55)";
          c.shadowBlur = 14;
          c.shadowOffsetY = 3;
        }
        c.translate(at, baseline);
        if (run.path) {
          c.scale(scale, -scale);
          c.lineWidth = (ink.strokeWidth ?? 0) / scale;
          if (stroke) c.stroke(run.path);
          else c.fill(run.path);
        } else {
          c.font = `700 ${size}px ${fallbackFont}`;
          c.lineWidth = ink.strokeWidth ?? 0;
          if (stroke) c.strokeText(run.text!, 0, 0);
          else c.fillText(run.text!, 0, 0);
        }
        c.restore();
        at += run.width;
      }
    };
    if (ink.stroke) pass(true);
    pass(false);
  }

  return { widthOf, fit, draw };
}

function loadImage(url: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Photo could not be read"));
    img.src = url;
  });
}

export async function drawBrandCover(input: {
  template: CoverTemplateId;
  photoUrls: string[];
  /** Cover line 1 and 2 from the post. */
  lines: string[];
  place: string;
  name: string;
  font: CoverGlyphs;
  fallbackFont: string;
}): Promise<Blob | null> {
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const c = canvas.getContext("2d");
  if (!c) return null;
  const { template, place, name } = input;
  const count = COVER_TEMPLATES.find((item) => item.id === template)!.photos;
  const main = input.lines[0] || name;
  const sub = input.lines[1] || place;
  const [photos] = await Promise.all([
    Promise.all(input.photoUrls.slice(0, count).map(loadImage)),
    // The text is passed so the browser fetches the parts of the font that hold these characters.
    document.fonts.load(`700 80px ${input.fallbackFont}`, `${main}${sub}${place}${name}`).catch(() => []),
  ]);
  const type = textPainter(c, input.font, input.fallbackFont);

  /** Fills the box with the photo, cropped around its centre. */
  const photo = (index: number, x: number, y: number, w: number, h: number) => {
    const img = photos[index % photos.length];
    const s = Math.max(w / img.width, h / img.height);
    c.drawImage(img, (img.width - w / s) / 2, (img.height - h / s) / 2, w / s, h / s, x, y, w, h);
  };
  const box = (x: number, y: number, w: number, h: number, r: number, fill: string, outline?: string) => {
    c.beginPath();
    c.roundRect(x, y, w, h, r);
    c.fillStyle = fill;
    c.fill();
    if (outline) {
      c.lineWidth = 7;
      c.strokeStyle = outline;
      c.stroke();
    }
  };
  const sticker = (
    text: string,
    x: number,
    y: number,
    size: number,
    look: { fill: string; color: string; radius: number; angle: number; outline?: string },
  ) => {
    const px = type.fit(text, size, 860);
    const w = type.widthOf(text, px) + 90;
    const half = w / 2 + 25;
    c.save();
    c.translate(Math.min(Math.max(x, half), W - half), y);
    c.rotate((look.angle * Math.PI) / 180);
    box(-w / 2, -size * 0.8, w, size * 1.6, look.radius, look.fill, look.outline);
    type.draw(text, 0, 0, px, { fill: look.color });
    c.restore();
  };
  const strokes = (color: string, width: number, paths: string[]) => {
    c.save();
    c.strokeStyle = color;
    c.lineWidth = width;
    c.lineCap = "round";
    for (const path of paths) c.stroke(new Path2D(path));
    c.restore();
  };

  const cream = "#fdf0cf";
  const brown = "#a5835c";
  switch (template) {
    case "stickers": {
      photo(0, 0, 0, W, H);
      sticker(main, 440, 172, 122, { fill: cream, color: "#8c1c13", radius: 48, angle: -3 });
      sticker(sub, 610, 350, 108, { fill: cream, color: "#8c1c13", radius: 48, angle: -3 });
      strokes("#ffffff", 7, ["M905 515q15 -25 5 -45", "M945 540q30 -20 45 -55", "M965 580q30 -5 50 5"]);
      strokes("#8c1c13", 11, ["M60 425q15 -18 30 0t30 0", "M75 458q15 -18 30 0t30 0"]);
      const line = `> ${place} <`;
      type.draw(line, W / 2, 1262, type.fit(line, 64, 940), { fill: cream, shadow: true });
      type.draw(name, W / 2, 1335, type.fit(name, 42, 900), { fill: cream, shadow: true });
      break;
    }
    case "top-band": {
      photo(0, 0, 433, W, H - 433);
      c.fillStyle = brown;
      c.fillRect(0, 0, W, 433);
      type.draw(place, W / 2, 72, type.fit(place, 58, 900), { fill: "#fff" });
      const px = type.fit(main, 180, 850);
      const w = type.widthOf(main, px);
      type.draw(main, W / 2, 224, px, { fill: "#fff" });
      box(W / 2 - w / 2 - 75, 216, 50, 16, 3, "#fff");
      box(W / 2 + w / 2 + 25, 216, 50, 16, 3, "#fff");
      type.draw(`···· ${sub} ····`, W / 2, 372, type.fit(`···· ${sub} ····`, 52, 900), { fill: "#fff" });
      type.draw(name, W / 2, 1335, type.fit(name, 68, 940), { fill: "#fff", shadow: true });
      break;
    }
    case "two-stickers":
      photo(0, 0, 0, W, H / 2);
      photo(1, 0, H / 2, W, H / 2);
      sticker(main, W / 2 - 15, 632, 102, { fill: "#fff", color: "#111", radius: 82, angle: -1.5, outline: "#111" });
      sticker(sub, W / 2 + 10, 782, 74, { fill: "#ffd44a", color: "#111", radius: 60, angle: 2, outline: "#111" });
      break;
    case "two-band":
      photo(0, 0, 0, W, 550);
      photo(1, 0, 862, W, H - 862);
      c.fillStyle = brown;
      c.fillRect(0, 550, W, 312);
      type.draw(place, W / 2, 602, type.fit(place, 54, 900), { fill: "#fff" });
      type.draw(main, W / 2, 712, type.fit(main, 138, 950), { fill: "#fff" });
      type.draw(`···· ${sub} ····`, W / 2, 822, type.fit(`···· ${sub} ····`, 46, 900), { fill: "#fff" });
      break;
    case "four-frame": {
      c.fillStyle = "#4e2c12";
      c.fillRect(0, 0, W, H);
      photo(0, 35, 35, 476, 633);
      photo(1, 539, 35, 476, 633);
      photo(2, 35, 731, 476, 633);
      photo(3, 539, 731, 476, 633);
      const px = type.fit(main, 82, 700);
      const w = Math.max(type.widthOf(main, px) + 90, 480);
      const left = (W - w - 135) / 2;
      box(left, 640, w, 120, 60, "#f3efe6");
      type.draw(main, left + w / 2, 700, px, { fill: "#111" });
      c.beginPath();
      c.arc(left + w + 75, 700, 60, 0, Math.PI * 2);
      c.fillStyle = "#f2902b";
      c.fill();
      const ax = left + w + 75;
      strokes("#111", 9, [`M${ax - 22} 722L${ax + 22} 678`, `M${ax - 14} 678H${ax + 22}V714`]);
      box(90, 1232, 870, 92, 46, "#fff");
      type.draw(sub, W / 2, 1278, type.fit(sub, 52, 780), { fill: "#111" });
      break;
    }
    case "four-title":
      photo(0, 0, 0, W / 2, H / 2);
      photo(1, W / 2, 0, W / 2, H / 2);
      photo(2, 0, H / 2, W / 2, H / 2);
      photo(3, W / 2, H / 2, W / 2, H / 2);
      type.draw(main, W / 2, 650, type.fit(main, 132, 930), { fill: "#f9d13f", stroke: "#111", strokeWidth: 30 });
      type.draw(sub, W / 2, 775, type.fit(sub, 74, 880), { fill: "#fff", stroke: "#111", strokeWidth: 20 });
      break;
    case "photo-only":
      photo(0, 0, 0, W, H);
  }

  return new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.92));
}
