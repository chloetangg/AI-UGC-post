import { randomUUID } from "node:crypto";
import { Binary, MongoServerError } from "mongodb";
import type { BrandAnswers } from "@/lib/brands/answers";
import {
  getBrandDb,
  newRedeemCode,
  normalizeRedeemCode,
  PHOTOS_COLLECTION,
  REDEMPTIONS_COLLECTION,
  SUBMISSIONS_COLLECTION,
  type PhotoDocument,
  type RedemptionDocument,
  type StoredPost,
  type SubmissionDocument,
} from "@/lib/brands/db";
import type { BrandConfig } from "@/lib/brands/types";

export type IncomingPhoto = { contentType: string; bytes: Buffer };

function isDuplicateKey(error: unknown) {
  return error instanceof MongoServerError && error.code === 11000;
}

/**
 * Gives the guest a redeem code and stores their answers. The browser picks the submissionId and keeps it for
 * every regenerate and for the backup copy of a request (lib/fetch-with-backup.ts), so one guest keeps one code.
 * Runs while the model writes, so the reply only waits for this small write.
 */
export async function reserveSubmission(input: {
  brand: BrandConfig;
  submissionId: string;
  answers: BrandAnswers;
}): Promise<string> {
  const db = await getBrandDb(input.brand.id);
  const submissions = db.collection<SubmissionDocument>(SUBMISSIONS_COLLECTION);
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const now = new Date();
    try {
      const saved = await submissions.findOneAndUpdate(
        { _id: input.submissionId, brandId: input.brand.id },
        {
          $setOnInsert: {
            redeemCode: newRedeemCode(),
            createdAt: now,
            reward: input.brand.reward,
            photoIds: [],
            posts: [],
            redeemed: false,
          },
          $set: { answers: input.answers, updatedAt: now },
        },
        { upsert: true, returnDocument: "after", projection: { redeemCode: 1 } },
      );
      if (saved) return saved.redeemCode;
    } catch (error) {
      // A taken code, or the backup copy of this request inserting the same guest a moment earlier: try again.
      if (!isDuplicateKey(error)) throw error;
    }
  }
  throw new Error("Could not reserve a redeem code");
}

/**
 * Saves the photos and the new post once the reply has gone out (lib/after-response.ts).
 * Photo ids are fixed per guest and position, so the backup copy of a request overwrites instead of adding;
 * a post whose requestId is already saved is skipped.
 */
export async function attachPost(input: {
  brand: BrandConfig;
  submissionId: string;
  photos: IncomingPhoto[];
  post: StoredPost;
}) {
  const db = await getBrandDb(input.brand.id);
  const now = new Date();
  const photoDocs: PhotoDocument[] = input.photos.map((photo, index) => ({
    _id: `${input.submissionId}:${index}`,
    brandId: input.brand.id,
    submissionId: input.submissionId,
    index,
    contentType: photo.contentType,
    size: photo.bytes.length,
    data: new Binary(photo.bytes),
    createdAt: now,
  }));
  const photos = db.collection<PhotoDocument>(PHOTOS_COLLECTION);
  if (photoDocs.length) {
    await photos.bulkWrite(
      photoDocs.map((doc) => ({ replaceOne: { filter: { _id: doc._id }, replacement: doc, upsert: true } })),
    );
  }
  await photos.deleteMany({ submissionId: input.submissionId, index: { $gte: photoDocs.length } });
  await db.collection<SubmissionDocument>(SUBMISSIONS_COLLECTION).updateOne(
    { _id: input.submissionId, brandId: input.brand.id, "posts.requestId": { $ne: input.post.requestId } },
    {
      $push: { posts: input.post },
      $set: { latestPost: input.post, photoIds: photoDocs.map((doc) => doc._id), updatedAt: now },
    },
  );
}

export type StaffLookup = {
  submissionId: string;
  redeemCode: string;
  createdAt: Date;
  photoCount: number;
  /** null when the code was given out but the post never reached the database. */
  post: { title: string; body: string; hashtags: string[] } | null;
  answers: Pick<BrandAnswers, "q8" | "q6" | "postLanguage">;
  redemption: Pick<RedemptionDocument, "staffName" | "postUrl" | "note" | "verifiedAt"> | null;
};

export async function findSubmissionByCode(brand: BrandConfig, code: string): Promise<StaffLookup | null> {
  const redeemCode = normalizeRedeemCode(code);
  if (redeemCode.length !== 6) return null;
  const db = await getBrandDb(brand.id);
  const submission = await db
    .collection<SubmissionDocument>(SUBMISSIONS_COLLECTION)
    .findOne({ brandId: brand.id, redeemCode });
  if (!submission) return null;
  const redemption = await db
    .collection<RedemptionDocument>(REDEMPTIONS_COLLECTION)
    .findOne({ submissionId: submission._id });
  return {
    submissionId: submission._id,
    redeemCode: submission.redeemCode,
    createdAt: submission.createdAt,
    photoCount: submission.photoIds.length,
    post: submission.latestPost
      ? {
          title: submission.latestPost.title,
          body: submission.latestPost.body,
          hashtags: submission.latestPost.hashtags,
        }
      : null,
    answers: {
      q8: submission.answers.q8,
      q6: submission.answers.q6,
      postLanguage: submission.answers.postLanguage,
    },
    redemption: redemption
      ? {
          staffName: redemption.staffName,
          postUrl: redemption.postUrl,
          note: redemption.note,
          verifiedAt: redemption.verifiedAt,
        }
      : null,
  };
}

export async function findSubmissionPhoto(brand: BrandConfig, code: string, index: number) {
  const found = await findSubmissionByCode(brand, code);
  if (!found) return null;
  const db = await getBrandDb(brand.id);
  return db
    .collection<PhotoDocument>(PHOTOS_COLLECTION)
    .findOne({ brandId: brand.id, submissionId: found.submissionId, index });
}

/** Records that staff checked the published post. One record per guest. */
export async function recordRedemption(input: {
  brand: BrandConfig;
  code: string;
  staffName: string;
  postUrl: string;
  note: string;
}): Promise<{ ok: true; verifiedAt: Date } | { ok: false; reason: "not_found" | "already_redeemed" }> {
  const found = await findSubmissionByCode(input.brand, input.code);
  if (!found) return { ok: false, reason: "not_found" };
  if (found.redemption) return { ok: false, reason: "already_redeemed" };
  const db = await getBrandDb(input.brand.id);
  const verifiedAt = new Date();
  try {
    await db.collection<RedemptionDocument>(REDEMPTIONS_COLLECTION).insertOne({
      _id: randomUUID(),
      brandId: input.brand.id,
      submissionId: found.submissionId,
      redeemCode: found.redeemCode,
      staffName: input.staffName,
      postUrl: input.postUrl,
      note: input.note,
      verifiedAt,
    });
  } catch (error) {
    if (isDuplicateKey(error)) return { ok: false, reason: "already_redeemed" };
    throw error;
  }
  await db
    .collection<SubmissionDocument>(SUBMISSIONS_COLLECTION)
    .updateOne({ _id: found.submissionId }, { $set: { redeemed: true, updatedAt: verifiedAt } });
  return { ok: true, verifiedAt };
}
