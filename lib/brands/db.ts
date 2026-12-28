import { randomInt } from "node:crypto";
import { MongoClient, type Binary, type Db } from "mongodb";
import type { BrandAnswers } from "@/lib/brands/answers";
import type { BrandConfig } from "@/lib/brands/types";
import type { BrandPost } from "@/lib/brands/prompt";

/**
 * MongoDB for the /b brands. Kept apart from lib/mongodb.ts on purpose: that file falls back to the
 * Baan Ying database when MONGODB_DB_NAME is empty, and a brand must never write there.
 *
 * Database name rule: MONGODB_DB_NAME must be the brand id, or the brand id plus -preview or -dev,
 * e.g. fatt-chicken, fatt-chicken-preview, fatt-chicken-dev.
 */

export const SUBMISSIONS_COLLECTION = "brand_submissions";
export const PHOTOS_COLLECTION = "brand_photos";
export const REDEMPTIONS_COLLECTION = "brand_redemptions";

export type StoredPost = BrandPost & {
  /** One per tap on the generate button. A backup copy of the same request carries the same id, so it is saved once. */
  requestId: string;
  hashtags: string[];
  /** The approved reason given to the model for each recommended dish. Not typed by the guest. */
  dishReasons: { dish: string; reason: string }[];
  /** How this post was asked to say where the guest heard about the restaurant, or null when it was not. */
  sourceMention: string | null;
  provider: string;
  model: string;
  costUsd: number | null;
  durationMs: number;
  createdAt: Date;
};

export type SubmissionDocument = {
  _id: string;
  brandId: string;
  redeemCode: string;
  createdAt: Date;
  updatedAt: Date;
  answers: BrandAnswers;
  /** The offer that was live when the guest took part. */
  reward: BrandConfig["reward"];
  photoIds: string[];
  /** Every version the guest generated, oldest first. Empty until the first post is saved. */
  posts: StoredPost[];
  /** Same as the last item of posts. Missing until the first post is saved. */
  latestPost?: StoredPost;
  redeemed: boolean;
};

export type PhotoDocument = {
  _id: string;
  brandId: string;
  submissionId: string;
  index: number;
  contentType: string;
  size: number;
  data: Binary;
  createdAt: Date;
};

export type RedemptionDocument = {
  _id: string;
  brandId: string;
  submissionId: string;
  redeemCode: string;
  staffName: string;
  postUrl: string;
  note: string;
  verifiedAt: Date;
};

const globalForBrandMongo = globalThis as typeof globalThis & {
  _brandMongoClientPromise?: Promise<MongoClient>;
  _brandIndexesReady?: Set<string>;
};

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

function getClient() {
  const uri = process.env.MONGODB_URI?.trim();
  if (!uri) throw new BrandDatabaseConfigError("Missing MONGODB_URI");
  if (!globalForBrandMongo._brandMongoClientPromise) {
    globalForBrandMongo._brandMongoClientPromise = new MongoClient(uri, {
      tls: true,
      serverSelectionTimeoutMS: 10_000,
      connectTimeoutMS: 10_000,
      socketTimeoutMS: 20_000,
      maxPoolSize: 5,
    })
      .connect()
      .catch((error) => {
        globalForBrandMongo._brandMongoClientPromise = undefined;
        throw error;
      });
  }
  return globalForBrandMongo._brandMongoClientPromise;
}

export async function getBrandDb(brandId: string): Promise<Db> {
  const dbName = resolveBrandDbName(brandId);
  const db = (await getClient()).db(dbName);
  const ready = (globalForBrandMongo._brandIndexesReady ??= new Set());
  if (!ready.has(dbName)) {
    await Promise.all([
      db.collection(SUBMISSIONS_COLLECTION).createIndex({ brandId: 1, redeemCode: 1 }, { unique: true }),
      db.collection(SUBMISSIONS_COLLECTION).createIndex({ brandId: 1, createdAt: -1 }),
      db.collection(PHOTOS_COLLECTION).createIndex({ submissionId: 1, index: 1 }),
      db.collection(REDEMPTIONS_COLLECTION).createIndex({ submissionId: 1 }, { unique: true }),
    ]);
    ready.add(dbName);
  }
  return db;
}

/** 6 characters, no 0/O/1/I/L so staff can read it out loud. */
const CODE_ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";

export function newRedeemCode() {
  let code = "";
  for (let i = 0; i < 6; i += 1) code += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
  return code;
}

export function normalizeRedeemCode(value: string) {
  return value.toUpperCase().replace(/[^0-9A-Z]/g, "").slice(0, 6);
}
