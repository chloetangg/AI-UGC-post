import { createHash, timingSafeEqual } from "node:crypto";

export const STAFF_PIN_HEADER = "x-staff-pin";

/**
 * Staff pages check a shared PIN from BRAND_STAFF_PIN (set in Vercel, never in code).
 * Returns "unset" when the deployment has no PIN, so the staff check stays closed.
 */
export function checkStaffPin(request: Request): "ok" | "wrong" | "unset" {
  const expected = process.env.BRAND_STAFF_PIN?.trim() || "";
  if (!expected) return "unset";
  const given = request.headers.get(STAFF_PIN_HEADER)?.trim() || "";
  const a = createHash("sha256").update(given).digest();
  const b = createHash("sha256").update(expected).digest();
  return timingSafeEqual(a, b) ? "ok" : "wrong";
}

export function staffAuthResponse(result: "wrong" | "unset") {
  return result === "unset"
    ? Response.json({ error: "Staff check is not set up on this site." }, { status: 503 })
    : Response.json({ error: "Wrong staff PIN." }, { status: 401 });
}
