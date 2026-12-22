import type { ReactNode } from "react";
import { brandFontVariables } from "./fonts";

export default function BrandLayout({ children }: { children: ReactNode }) {
  return <div className={`${brandFontVariables} w-full flex-1`}>{children}</div>;
}
