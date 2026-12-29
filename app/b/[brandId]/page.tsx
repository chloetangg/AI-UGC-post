import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { brandForRequest } from "@/lib/brands/registry";
import { newAnalyticsSessionId, sanitizeQrCodeId } from "@/lib/analytics/cookie";
import { readAnalyticsSession } from "@/lib/analytics/session";
import { recordBrandEvent } from "@/lib/brands/events";
import { BrandFlowClient } from "./brand-flow-client";

export const dynamic = "force-dynamic";

type Props = {
  params: Promise<{ brandId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const brand = brandForRequest((await params).brandId);
  return brand ? { title: `${brand.displayName} · SeedAI`, robots: { index: false } } : {};
}

export async function generateViewport({ params }: Props): Promise<Viewport> {
  const brand = brandForRequest((await params).brandId);
  return brand?.theme ? { themeColor: brand.theme.bg } : {};
}

/** Guest page that the table QR code opens: /b/<brandId>. Only on the deployment whose BRAND_ID matches. */
export default async function BrandPage({ params, searchParams }: Props) {
  const brand = brandForRequest((await params).brandId);
  if (!brand) notFound();
  const { qr } = await searchParams;
  const session = await readAnalyticsSession();
  await recordBrandEvent(
    brand,
    "qr_scan",
    {
      sessionId: session.sessionId || newAnalyticsSessionId(),
      qrCodeId: sanitizeQrCodeId(typeof qr === "string" ? qr : session.qrCodeId),
    },
    { source: "rating-page" },
  );
  return <BrandFlowClient brand={brand} />;
}
