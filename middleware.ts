import { NextResponse, type NextRequest } from "next/server";
import {
  ANALYTICS_SESSION_COOKIE,
  analyticsCookieOptions,
  newAnalyticsSessionId,
} from "@/lib/analytics/cookie";
import { ANALYTICS_SESSION_HEADER } from "@/lib/analytics/types";

/** All a brand site (one with BRAND_ID) serves. The rest is Baan Ying's: its guest pages and its dashboard, which reads its live data. */
const BRAND_SITE_PATHS = /^\/(?:b\/|api\/b\/|api\/compose-cover\/?$)/;

function closedOnBrandSite(request: NextRequest) {
  const brandId = process.env.BRAND_ID?.trim();
  const { pathname } = request.nextUrl;
  if (!brandId || BRAND_SITE_PATHS.test(pathname)) return null;
  if (pathname === "/") return NextResponse.redirect(new URL(`/b/${brandId}`, request.url));
  return new NextResponse("Not found", { status: 404 });
}

export function middleware(request: NextRequest) {
  const closed = closedOnBrandSite(request);
  if (closed) return closed;
  const existing = request.cookies.get(ANALYTICS_SESSION_COOKIE)?.value?.trim();
  const sessionId = existing || newAnalyticsSessionId();
  const headers = new Headers(request.headers);
  headers.set(ANALYTICS_SESSION_HEADER, sessionId);
  const response = NextResponse.next({ request: { headers } });
  if (!existing) {
    const secure = request.nextUrl.protocol === "https:";
    response.cookies.set(ANALYTICS_SESSION_COOKIE, sessionId, analyticsCookieOptions(secure));
  }
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\..*).*)"],
};
