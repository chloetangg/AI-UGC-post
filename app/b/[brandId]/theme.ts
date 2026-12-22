import type { CSSProperties } from "react";
import type { BrandConfig } from "@/lib/brands/types";

/** Brand colours as CSS variables for brand.module.css. Plain module, so server pages can use it too. */
export function brandThemeStyle(brand: BrandConfig): CSSProperties {
  const t = brand.theme;
  return {
    "--bg": t.bg,
    "--card": t.card,
    "--ink": t.ink,
    "--mute": t.mute,
    "--line": t.line,
    "--deep": t.deep,
    "--accent": t.accent,
    "--accentSoft": t.accentSoft,
    "--done": t.done,
  } as CSSProperties;
}
