import { Noto_Sans_SC, Noto_Sans_Thai } from "next/font/google";

/** Only for the cover drawn in the browser. The pages use the Baan Ying fonts from app/layout.tsx. */
export const notoSansSc = Noto_Sans_SC({ weight: ["500", "700"], preload: false });
export const notoSansThai = Noto_Sans_Thai({ subsets: ["thai"], weight: ["500", "700"], preload: false });
