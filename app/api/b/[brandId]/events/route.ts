import { NextResponse } from "next/server";
import {
  ANALYTICS_SESSION_COOKIE,
  analyticsCookieOptions,
  newAnalyticsSessionId,
  sanitizeQrCodeId,
} from "@/lib/analytics/cookie";
import { isFunnelEventType } from "@/lib/analytics/funnel";
import { readAnalyticsSession } from "@/lib/analytics/session";
import { ANALYTICS_EVENT_TYPES, sanitizeEventMetadata, type AnalyticsEventType } from "@/lib/analytics/types";
import { recordBrandEvent, recordBrandFunnelEvent } from "@/lib/brands/events";
import { brandForRequest } from "@/lib/brands/registry";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** The brand version of /api/analytics/events, which only accepts Baan Ying campaigns. */
export async function POST(request: Request, context: { params: Promise<{ brandId: string }> }) {
  const brand = brandForRequest((await context.params).brandId);
  if (!brand) return NextResponse.json({ ok: false, error: "Not found" }, { status: 404 });

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const eventType = body?.eventType as AnalyticsEventType;
  if (!body || !ANALYTICS_EVENT_TYPES.includes(eventType)) {
    return NextResponse.json({ ok: false, error: "Unknown event." }, { status: 400 });
  }
  const session = await readAnalyticsSession();
  const fromBody =
    typeof body.sessionId === "string" ? body.sessionId.trim().replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 80) : "";
  const sessionId = session.sessionId || fromBody || newAnalyticsSessionId();
  const who = { sessionId, qrCodeId: sanitizeQrCodeId(session.qrCodeId) };
  const metadata = sanitizeEventMetadata(body.metadata);
  // Read before sanitizing: a comment that is too long is refused, never cut.
  const feedback = (body.metadata as Record<string, unknown> | undefined)?.feedback;
  const result = isFunnelEventType(eventType)
    ? await recordBrandFunnelEvent(brand, eventType, metadata, feedback, who)
    : await recordBrandEvent(brand, eventType, who, metadata);
  const response = result.ok
    ? NextResponse.json({ ok: true, duplicate: result.duplicate })
    : NextResponse.json({ ok: false, error: result.error }, { status: result.status });
  if (!session.sessionId) {
    response.cookies.set(
      ANALYTICS_SESSION_COOKIE,
      sessionId,
      analyticsCookieOptions(new URL(request.url).protocol === "https:"),
    );
  }
  return response;
}
