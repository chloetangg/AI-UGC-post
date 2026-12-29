import type { BrandConfig } from "@/lib/brands/types";

/**
 * The /b pages use the same components, fonts and spacing as the Baan Ying pages (app/globals.css); only the colour
 * tokens change. `html:root` wins over the `:root` block in globals.css and is only on the page under /b.
 */
export function brandThemeCss(brand: BrandConfig) {
  const t = brand.theme;
  if (!t) return "";
  const tokens: Record<string, string> = {
    background: t.bg,
    foreground: t.ink,
    card: t.card,
    "card-foreground": t.ink,
    popover: t.card,
    "popover-foreground": t.ink,
    primary: t.deep,
    "primary-foreground": "#ffffff",
    secondary: t.line,
    "secondary-foreground": t.deep,
    muted: `color-mix(in srgb, ${t.line} 60%, ${t.bg})`,
    "muted-foreground": t.mute,
    accent: t.accentSoft,
    "accent-foreground": t.deep,
    border: t.line,
    input: t.line,
    ring: t.deep,
  };
  return `html:root{${Object.entries(tokens).map(([name, value]) => `--${name}:${value}`).join(";")}}`;
}
