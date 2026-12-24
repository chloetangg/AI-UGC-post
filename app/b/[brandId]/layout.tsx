import type { ReactNode } from "react";
import { brandForRequest } from "@/lib/brands/registry";
import { brandThemeCss } from "./theme";

export default async function BrandLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ brandId: string }>;
}) {
  const brand = brandForRequest((await params).brandId);
  return (
    <>
      {brand ? <style>{brandThemeCss(brand)}</style> : null}
      {children}
    </>
  );
}
