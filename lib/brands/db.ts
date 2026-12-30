import type { Db } from "mongodb";
import { ensureAnalyticsIndexes } from "@/lib/analytics/events";
import { GENERATIONS_COLLECTION } from "@/lib/generations";
import { getDb } from "@/lib/mongodb";
import { SUBMISSIONS_COLLECTION } from "@/lib/submissions";

/**
 * MongoDB for the /b brands: the Baan Ying connection and collections, in the brand's own database.
 * lib/mongodb.ts falls back to the Baan Ying database when MONGODB_DB_NAME is empty, and a brand must never write
 * there, so the name is checked here first. It must be the brand id, or the brand id plus -preview or -dev.
 */
export class BrandDatabaseConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "BrandDatabaseConfigError";
  }
}

export function resolveBrandDbName(brandId: string) {
  const configured = process.env.MONGODB_DB_NAME?.trim() || "";
  const allowed = [brandId, `${brandId}-preview`, `${brandId}-dev`];
  if (!allowed.includes(configured)) {
    throw new BrandDatabaseConfigError(
      `MONGODB_DB_NAME must be one of ${allowed.join(", ")} for brand ${brandId}`,
    );
  }
  return configured;
}

const indexesReady = new Set<string>();

export async function getBrandDb(brandId: string): Promise<Db> {
  const dbName = resolveBrandDbName(brandId);
  const db = await getDb();
  if (db.databaseName !== dbName) throw new BrandDatabaseConfigError(`Connected to ${db.databaseName}, not ${dbName}`);
  if (!indexesReady.has(dbName)) {
    await Promise.all([
      ensureAnalyticsIndexes(db),
      db.collection(SUBMISSIONS_COLLECTION).createIndex({ submissionId: 1 }, { unique: true }),
      db.collection(GENERATIONS_COLLECTION).createIndex({ generationId: 1 }, { unique: true }),
    ]);
    indexesReady.add(dbName);
  }
  return db;
}

export function isDuplicateKey(error: unknown) {
  return Boolean(error && typeof error === "object" && "code" in error && error.code === 11000);
}
