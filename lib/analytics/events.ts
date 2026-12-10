import { randomUUID } from "node:crypto";
import type { Db } from "mongodb";
import { after } from "next/server";
import { getDb } from "@/lib/mongodb";
import { persistAnalyticsEvent } from "@/lib/analytics/persist";
import {
  ANALYTICS_CAMPAIGN,
  ANALYTICS_COLLECTION,
  type AnalyticsEventDocument,
  type AnalyticsEventType,
  type RecordAnalyticsInput,
} from "@/lib/analytics/types";

const ONCE_PER_SESSION: AnalyticsEventType[] = [
  "xhs_copy_content",
  "dianping_copy_content",
];

const indexesReady = new Map<string, Promise<void>>();

function isDuplicateKey(error: unknown) {
  return Boolean(error && typeof error === "object" && "code" in error && error.code === 11000);
}

export function analyticsEventId(
  eventType: AnalyticsEventType,
  sessionId: string,
  explicit?: string,
  platform?: string,
) {
  const custom = explicit?.trim();
  if (custom) return custom.slice(0, 120);
  if (eventType === "publish_click") {
    const key = platform?.trim() || "unknown";
    return `publish_click:${key}:${sessionId}`;
  }
  if (eventType === "publish_platform_selected") {
    const key = platform?.trim() || "unknown";
    return `publish_platform_selected:${key}:${sessionId}`;
  }
  if (ONCE_PER_SESSION.includes(eventType)) return `${eventType}:${sessionId}`;
  return `${eventType}:${sessionId}:${Date.now()}:${randomUUID()}`;
}

export async function ensureAnalyticsIndexes(db?: Db) {
  const database = db ?? (await getDb());
  const key = database.databaseName;
  let pending = indexesReady.get(key);
  if (!pending) {
    pending = (async () => {
      const collection = database.collection(ANALYTICS_COLLECTION);
      await Promise.all([
        collection.createIndex({ eventId: 1 }, { unique: true, name: "eventId_unique" }),
        collection.createIndex({ eventType: 1, timestamp: 1 }, { name: "eventType_timestamp" }),
        collection.createIndex({ sessionId: 1, eventType: 1 }, { name: "sessionId_eventType" }),
        collection.createIndex({ qrCodeId: 1, timestamp: 1 }, { name: "qrCodeId_timestamp" }),
        collection.createIndex({ timestamp: 1 }, { name: "timestamp" }),
      ]);
    })().catch((error) => {
      indexesReady.delete(key);
      throw error;
    });
    indexesReady.set(key, pending);
  }
  await pending;
}

export async function recordAnalyticsEvent(input: RecordAnalyticsInput) {
  const sessionId = input.sessionId.trim();
  if (!sessionId) return { recorded: false, duplicate: false };
  try {
    await ensureAnalyticsIndexes();
    const timestamp = new Date();
    const document: AnalyticsEventDocument = {
      eventId: analyticsEventId(
        input.eventType,
        sessionId,
        input.eventId,
        input.metadata?.platform,
      ),
      eventType: input.eventType,
      sessionId,
      qrCodeId: input.qrCodeId?.trim() || "",
      campaign: input.campaign?.trim() || ANALYTICS_CAMPAIGN,
      brandId: "baan-ying",
      timestamp,
      metadata: input.metadata ?? {},
    };
    const db = await getDb();
    await db.collection(ANALYTICS_COLLECTION).insertOne(document);
    // The event row above is the record; the daily counter and monthly archive are bookkeeping, so they run
    // after the response and the customer does not wait for them. Outside a request, they run inline.
    const persist = () =>
      persistAnalyticsEvent({
        brandId: document.brandId,
        eventType: document.eventType,
        timestamp,
        document,
      });
    try {
      after(persist);
    } catch {
      await persist();
    }
    return { recorded: true, duplicate: false };
  } catch (error) {
    if (isDuplicateKey(error)) return { recorded: false, duplicate: true };
    console.error("[analytics] record failed");
    const detail = error instanceof Error ? error.message : "";
    if (detail) console.error("[analytics]", detail);
    return { recorded: false, duplicate: false };
  }
}
