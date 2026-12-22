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
 * Saves a new guest: answers, photos and the first post. A regenerate with a known submissionId
 * adds the new post to the same guest instead, so one guest keeps one code.
 */
export async function saveGeneratedPost(input: {
  brand: BrandConfig;
  submissionId?: string;
  answers: BrandAnswers;
  photos: IncomingPhoto[];
  post: StoredPost;
}): Promise<{ submissionId: string; redeemCode: string }> {
  const db = await getBrandDb(input.brand.id);
  const submissions = db.collection<SubmissionDocument>(SUBMISSIONS_COLLECTION);
  const now = new Date();

  if (input.submissionId) {
    const updated = await submissions.findOneAndUpdate(
      { _id: input.submissionId, brandId: input.brand.id },
      {
        $push: { posts: input.post },
        $set: { latestPost: input.post, answers: input.answers, updatedAt: now },
      },
      { returnDocument: "after", projection: { redeemCode: 1 } },
    );
    if (updated) return { submissionId: updated._id, redeemCode: updated.redeemCode };
  }

  const submissionId = randomUUID();
  const photoDocs: PhotoDocument[] = input.photos.map((photo, index) => ({
    _id: randomUUID(),
    brandId: input.brand.id,
    submissionId,
    index,
    contentType: photo.contentType,
    size: photo.bytes.length,
    data: new Binary(photo.bytes),
    createdAt: now,
  }));
  if (photoDocs.length) {
    await db.collection<PhotoDocument>(PHOTOS_COLLECTION).insertMany(photoDocs);
  }

  for (let attempt = 0; attempt < 5; attempt += 1) {
    const redeemCode = newRedeemCode();
    try {
      await submissions.insertOne({
        _id: submissionId,
        brandId: input.brand.id,
        redeemCode,
        createdAt: now,
        updatedAt: now,
        answers: input.answers,
        reward: input.brand.reward,
        photoIds: photoDocs.map((photo) => photo._id),
        posts: [input.post],
        latestPost: input.post,
        redeemed: false,
      });
      return { submissionId, redeemCode };
    } catch (error) {
      if (!isDuplicateKey(error)) throw error;
    }
  }
  throw new Error("Could not create a unique redeem code");
}

export type StaffLookup = {
  submissionId: string;
  redeemCode: string;
  createdAt: Date;
  photoCount: number;
  post: { title: string; body: string; hashtags: string[] };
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
    post: {
      title: submission.latestPost.title,
      body: submission.latestPost.body,
      hashtags: submission.latestPost.hashtags,
    },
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
