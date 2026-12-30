import { after } from "next/server";
import { analyticsEventId } from "@/lib/analytics/events";
import {
  formSubmitEventId,
  funnelId,
  generateEventId,
  isFunnelEventType,
  lowRatingFeedback,
  ratingSubmittedEventId,
} from "@/lib/analytics/funnel";
import { persistAnalyticsEvent } from "@/lib/analytics/persist";
import {
  ANALYTICS_COLLECTION,
  FORM_SUBMIT_SOURCE,
  GENERATE_ACTION_TYPES,
  parseStarRating,
  type AnalyticsEventDocument,
  type AnalyticsEventType,
  type GenerateActionType,
} from "@/lib/analytics/types";
import { getBrandDb, isDuplicateKey } from "@/lib/brands/db";
import type { BrandConfig } from "@/lib/brands/types";

export type EventSession = { sessionId: string; qrCodeId: string };
export type EventResult = { ok: true; duplicate: boolean } | { ok: false; status: 400 | 409 | 503; error: string };

const NOT_SAVED: EventResult = { ok: false, status: 503, error: "Could not save. Please try again." };

/** The same row as recordAnalyticsEvent() in lib/analytics/events.ts, which always writes brandId "baan-ying". */
export async function recordBrandEvent(
  brand: BrandConfig,
  eventType: AnalyticsEventType,
  session: EventSession,
  metadata: Record<string, string>,
  eventId?: string,
): Promise<EventResult> {
  try {
    const db = await getBrandDb(brand.id);
    const document: AnalyticsEventDocument = {
      eventId: analyticsEventId(eventType, session.sessionId, eventId, metadata.platform),
      eventType,
      sessionId: session.sessionId,
      qrCodeId: session.qrCodeId,
      campaign: `${brand.id}-ugc`,
      brandId: brand.id,
      timestamp: new Date(),
      metadata,
    };
    await db.collection(ANALYTICS_COLLECTION).insertOne(document);
    const persist = () =>
      persistAnalyticsEvent({ brandId: brand.id, eventType, timestamp: document.timestamp, document });
    try {
      after(persist);
    } catch {
      await persist();
    }
    return { ok: true, duplicate: false };
  } catch (error) {
    if (isDuplicateKey(error)) return { ok: true, duplicate: true };
    console.error(`[analytics] ${eventType} was not saved:`, error instanceof Error ? error.message : error);
    return NOT_SAVED;
  }
}

function reject(error: string, status: 400 | 409 = 400): EventResult {
  return { ok: false, status, error };
}

/** `rating_submitted`, `form_submit` and `generate`, with the rules of recordFunnelEvent() in lib/analytics/funnel.ts. */
export async function recordBrandFunnelEvent(
  brand: BrandConfig,
  eventType: string,
  raw: Record<string, string>,
  feedback: unknown,
  session: EventSession,
): Promise<EventResult> {
  if (!isFunnelEventType(eventType)) return reject("Unknown event.");
  const base = { campaignId: brand.id, branchId: brand.id };
  const reviewId = funnelId(raw.reviewId);

  if (eventType === "generate") {
    const actionId = funnelId(raw.actionId);
    if (!actionId) return reject("Missing actionId.");
    if (!GENERATE_ACTION_TYPES.includes(raw.actionType as GenerateActionType)) return reject("Unknown actionType.");
    const previousGenerationId = funnelId(raw.previousGenerationId);
    return recordBrandEvent(brand, "generate", session, {
      ...base,
      reviewId,
      actionId,
      actionType: raw.actionType,
      ...(previousGenerationId ? { previousGenerationId } : {}),
    }, generateEventId(actionId));
  }

  if (!reviewId) return reject("Missing reviewId.");
  if (eventType === "rating_submitted") {
    const rating = parseStarRating(raw.rating);
    if (rating == null) return reject("Rating must be a whole number from 1 to 5.");
    const low = rating <= 2;
    const checked = low ? lowRatingFeedback(feedback) : null;
    if (checked && "error" in checked) return reject(checked.error);
    const rated = await recordBrandEvent(brand, "rating_submitted", session, {
      ...base,
      reviewId,
      rating: String(rating),
      band: low ? "rating_low" : "rating_positive",
      ...(checked ? { feedback: checked.feedback } : {}),
    }, ratingSubmittedEventId(reviewId));
    if (!rated.ok || low || raw.openForm !== "1") return rated;
  }
  // 3–5 stars open the form. A form start without a saved positive rating is refused.
  try {
    const db = await getBrandDb(brand.id);
    const rating = await db.collection(ANALYTICS_COLLECTION).findOne({ eventId: ratingSubmittedEventId(reviewId) });
    if ((rating?.metadata as Record<string, unknown> | undefined)?.band !== "rating_positive") {
      return reject("form_submit needs a recorded 3–5 star rating for this review.", 409);
    }
  } catch (error) {
    console.error("[analytics] form_submit rating lookup failed:", error instanceof Error ? error.message : error);
    return NOT_SAVED;
  }
  return recordBrandEvent(
    brand,
    "form_submit",
    session,
    { ...base, reviewId, source: FORM_SUBMIT_SOURCE },
    formSubmitEventId(reviewId),
  );
}
