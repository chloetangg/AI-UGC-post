import type { BrandCoverStyle } from "@/lib/brands/types";

const W = 1080;
const H = 1440;

function wrap(ctx: CanvasRenderingContext2D, text: string, max: number) {
  const out: string[] = [];
  let line = "";
  for (const ch of [...text]) {
    if (ctx.measureText(line + ch).width > max && line) {
      out.push(line);
      line = ch;
    } else {
      line += ch;
    }
  }
  if (line) out.push(line);
  return out;
}

function loadImage(url: string) {
  return new Promise<HTMLImageElement | null>((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

/**
 * Temporary cover from the test pages: first photo, dark fade, brand badge, two cover lines and a footer.
 * The final cover templates are still with the designer.
 */
export async function drawBrandCover(input: {
  style: BrandCoverStyle;
  photoUrl: string | null;
  lines: string[];
  displayFont: string;
  textFont: string;
}): Promise<Blob | null> {
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const c = canvas.getContext("2d");
  if (!c) return null;
  try {
    await Promise.all([
      document.fonts.load(`700 104px ${input.textFont}`),
      document.fonts.load(`500 38px ${input.textFont}`),
      document.fonts.load(`700 34px ${input.displayFont}`),
    ]);
  } catch {
    // Draw with fallback fonts.
  }

  c.fillStyle = input.style.background;
  c.fillRect(0, 0, W, H);
  const img = input.photoUrl ? await loadImage(input.photoUrl) : null;
  if (img) {
    const s = Math.max(W / img.width, H / img.height);
    c.drawImage(img, (W - img.width * s) / 2, (H - img.height * s) / 2, img.width * s, img.height * s);
  }
  const g = c.createLinearGradient(0, H * 0.45, 0, H);
  g.addColorStop(0, "rgba(0,0,0,0)");
  g.addColorStop(1, `${input.style.background}eb`);
  c.fillStyle = g;
  c.fillRect(0, 0, W, H);

  c.font = `700 34px ${input.displayFont}`;
  const badgeWidth = c.measureText(input.style.badgeText).width + 56;
  c.fillStyle = input.style.badgeColor;
  c.beginPath();
  c.roundRect(56, 56, badgeWidth, 76, 38);
  c.fill();
  c.fillStyle = "#fff";
  c.textBaseline = "middle";
  c.fillText(input.style.badgeText, 84, 95);

  c.font = `700 104px ${input.textFont}`;
  c.textBaseline = "alphabetic";
  const all = input.lines.filter(Boolean).flatMap((line) => wrap(c, line, W - 140)).slice(0, 3);
  let y = H - 150 - (all.length - 1) * 124;
  all.forEach((line, i) => {
    c.lineWidth = 10;
    c.strokeStyle = "rgba(0,0,0,.25)";
    c.strokeText(line, 70, y);
    c.fillStyle = i === all.length - 1 ? input.style.accentLine : "#fff";
    c.fillText(line, 70, y);
    y += 124;
  });
  c.fillStyle = "#f6f3ec";
  c.font = `500 38px ${input.textFont}`;
  c.fillText(input.style.footer, 70, H - 70);

  return new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.9));
}
