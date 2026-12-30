import { FATT_CHICKEN } from "@/lib/brands/fatt-chicken";
import { KINNUA } from "@/lib/brands/kinnua";
import { ORANUCH } from "@/lib/brands/oranuch";
import type { BrandConfig } from "@/lib/brands/types";

const BRANDS: Record<string, BrandConfig> = {
  [FATT_CHICKEN.id]: FATT_CHICKEN,
  [ORANUCH.id]: ORANUCH,
  [KINNUA.id]: KINNUA,
};

export function listBrandIds() {
  return Object.keys(BRANDS);
}

export function getBrandConfig(brandId: string): BrandConfig | null {
  return BRANDS[brandId] ?? null;
}

/**
 * The brand this deployment serves, from BRAND_ID. Every deployment serves at most one brand.
 * Baan Ying deployments do not set BRAND_ID, so the /b pages and APIs stay closed there.
 */
export function deploymentBrandId() {
  return process.env.BRAND_ID?.trim() || "";
}

/** Where this deployment's guests start, or "" on a Baan Ying deployment. */
export function brandHomePath() {
  const brand = getBrandConfig(deploymentBrandId());
  return brand ? `/b/${brand.id}` : "";
}

/** The brand for a /b/[brandId] request, or null when this deployment does not serve it. */
export function brandForRequest(brandId: string): BrandConfig | null {
  const id = brandId.trim();
  if (!id || id !== deploymentBrandId()) return null;
  return getBrandConfig(id);
}
