import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { brandForRequest } from "@/lib/brands/registry";
import { StaffClient } from "./staff-client";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ brandId: string }> };

export const metadata: Metadata = { title: "Staff check · SeedAI", robots: { index: false } };

/** Staff page: /b/<brandId>/staff. The data behind it needs BRAND_STAFF_PIN. */
export default async function StaffPage({ params }: Props) {
  const brand = brandForRequest((await params).brandId);
  if (!brand) notFound();
  return <StaffClient brand={brand} />;
}
