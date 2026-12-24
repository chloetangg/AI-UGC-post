import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { brandForRequest } from "@/lib/brands/registry";
import { BrandFlowClient } from "./brand-flow-client";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ brandId: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const brand = brandForRequest((await params).brandId);
  return brand ? { title: `${brand.displayName} · SeedAI`, robots: { index: false } } : {};
}

export async function generateViewport({ params }: Props): Promise<Viewport> {
  const brand = brandForRequest((await params).brandId);
  return brand ? { themeColor: brand.theme.bg } : {};
}

/** Guest page that the table QR code opens: /b/<brandId>. Only on the deployment whose BRAND_ID matches. */
export default async function BrandPage({ params }: Props) {
  const brand = brandForRequest((await params).brandId);
  if (!brand) notFound();
  return <BrandFlowClient brand={brand} />;
}
