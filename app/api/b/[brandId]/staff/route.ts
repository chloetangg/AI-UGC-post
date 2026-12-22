import { brandForRequest } from "@/lib/brands/registry";
import { checkStaffPin, staffAuthResponse } from "@/lib/brands/staff-auth";
import { findSubmissionByCode, recordRedemption } from "@/lib/brands/submissions";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function dbError(error: unknown) {
  console.error("[brand-staff] database error:", error instanceof Error ? error.message : error);
  return Response.json({ error: "Database error. Please try again." }, { status: 500 });
}

/** Staff look up a guest by the 6-character code on the guest's page. */
export async function GET(request: Request, context: { params: Promise<{ brandId: string }> }) {
  const brand = brandForRequest((await context.params).brandId);
  if (!brand) return Response.json({ error: "Not found" }, { status: 404 });
  const auth = checkStaffPin(request);
  if (auth !== "ok") return staffAuthResponse(auth);
  const code = new URL(request.url).searchParams.get("code") ?? "";
  try {
    const found = await findSubmissionByCode(brand, code);
    if (!found) return Response.json({ error: "No guest with this code." }, { status: 404 });
    return Response.json({ submission: found });
  } catch (error) {
    return dbError(error);
  }
}

/** Staff confirm they saw the published post. Saved once per guest in brand_redemptions. */
export async function POST(request: Request, context: { params: Promise<{ brandId: string }> }) {
  const brand = brandForRequest((await context.params).brandId);
  if (!brand) return Response.json({ error: "Not found" }, { status: 404 });
  const auth = checkStaffPin(request);
  if (auth !== "ok") return staffAuthResponse(auth);
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return Response.json({ error: "Expected JSON" }, { status: 400 });
  }
  const str = (value: unknown, max: number) => (typeof value === "string" ? value.trim().slice(0, max) : "");
  const staffName = str(body.staffName, 60);
  const postUrl = str(body.postUrl, 500);
  if (!staffName) return Response.json({ error: "Staff name is required." }, { status: 400 });
  try {
    const result = await recordRedemption({
      brand,
      code: str(body.code, 12),
      staffName,
      postUrl,
      note: str(body.note, 300),
    });
    if (!result.ok) {
      return result.reason === "not_found"
        ? Response.json({ error: "No guest with this code." }, { status: 404 })
        : Response.json({ error: "This code was already redeemed." }, { status: 409 });
    }
    return Response.json({ ok: true, verifiedAt: result.verifiedAt });
  } catch (error) {
    return dbError(error);
  }
}
