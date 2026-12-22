import { brandForRequest } from "@/lib/brands/registry";
import { checkStaffPin, staffAuthResponse } from "@/lib/brands/staff-auth";
import { findSubmissionPhoto } from "@/lib/brands/submissions";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** One of the guest's photos, so staff can compare it with the published post. */
export async function GET(request: Request, context: { params: Promise<{ brandId: string }> }) {
  const brand = brandForRequest((await context.params).brandId);
  if (!brand) return Response.json({ error: "Not found" }, { status: 404 });
  const auth = checkStaffPin(request);
  if (auth !== "ok") return staffAuthResponse(auth);
  const url = new URL(request.url);
  const index = Number(url.searchParams.get("i") ?? "0");
  if (!Number.isInteger(index) || index < 0 || index > 4) {
    return Response.json({ error: "Bad photo index" }, { status: 400 });
  }
  try {
    const photo = await findSubmissionPhoto(brand, url.searchParams.get("code") ?? "", index);
    if (!photo) return Response.json({ error: "Not found" }, { status: 404 });
    return new Response(new Uint8Array(photo.data.buffer), {
      headers: { "Content-Type": photo.contentType, "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    console.error("[brand-staff] photo error:", error instanceof Error ? error.message : error);
    return Response.json({ error: "Database error" }, { status: 500 });
  }
}
