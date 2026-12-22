import { Inter, Noto_Sans_SC, Noto_Sans_Thai, Space_Grotesk } from "next/font/google";

/** Same fonts as the brand test pages. */
export const spaceGrotesk = Space_Grotesk({ subsets: ["latin"], weight: ["500", "700"], variable: "--font-brand-display" });
export const inter = Inter({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--font-brand-text" });
export const notoSansSc = Noto_Sans_SC({ weight: ["400", "500", "700"], preload: false, variable: "--font-brand-sc" });
export const notoSansThai = Noto_Sans_Thai({ subsets: ["thai"], weight: ["400", "500", "700"], variable: "--font-brand-thai" });

export const brandFontVariables = [spaceGrotesk, inter, notoSansSc, notoSansThai].map((font) => font.variable).join(" ");
