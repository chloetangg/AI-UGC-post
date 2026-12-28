import OpenAI from "openai";
import { runAfterResponse } from "@/lib/after-response";
import { resolveAiProvider } from "@/lib/ai-provider";
import { parseBrandAnswers } from "@/lib/brands/answers";
import { coverGlyphs } from "@/lib/brands/cover-glyphs";
import { BrandDatabaseConfigError, type StoredPost } from "@/lib/brands/db";
import { enforcePostRules, pickSourceMention } from "@/lib/brands/post-rules";
import {
  BRAND_POST_SCHEMA,
  buildBrandPrompt,
  parseBrandPost,
  pickBrandHashtags,
  pickDishReasons,
  type BrandPost,
} from "@/lib/brands/prompt";
import { brandForRequest } from "@/lib/brands/registry";
import { attachPost, reserveSubmission, type IncomingPhoto } from "@/lib/brands/submissions";
import { withModelArkJsonRetry } from "@/lib/modelark/json-retry";
import {
  createModelArkResponse,
  ModelArkError,
  parseModelArkJsonText,
  type ModelArkContentPart,
} from "@/lib/modelark/responses";
import { DEFAULT_OPENAI_MODEL } from "@/lib/openai-pricing";
import {
  aggregateGenerationCost,
  logGenerationCost,
  usageFromCompletion,
  type OpenAICallUsage,
} from "@/lib/openai-usage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const MAX_PHOTOS = 5;
const MAX_PHOTO_BYTES = 4_000_000;
const PHOTO_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

function saveError(error: unknown) {
  return error instanceof BrandDatabaseConfigError || error instanceof Error ? error.message : String(error);
}

/** Photos the guest sent, resized for storage and for the model (same size rule as /api/generate). */
async function readPhotos(form: FormData): Promise<IncomingPhoto[]> {
  const files = form.getAll("photos").filter((item): item is File => item instanceof File).slice(0, MAX_PHOTOS);
  const photos: IncomingPhoto[] = [];
  for (const file of files) {
    if (!PHOTO_TYPES.has(file.type) || file.size > MAX_PHOTO_BYTES) continue;
    let bytes: Buffer = Buffer.from(await file.arrayBuffer());
    let contentType = file.type;
    if (!bytes.length) continue;
    if (bytes.length > 300_000) {
      try {
        const sharp = (await import("sharp")).default;
        bytes = await sharp(bytes)
          .rotate()
          .resize(720, 720, { fit: "inside", withoutEnlargement: true })
          .jpeg({ quality: 70 })
          .toBuffer();
        contentType = "image/jpeg";
      } catch {
        // Keep the original bytes if the photo cannot be re-encoded.
      }
    }
    photos.push({ contentType, bytes });
  }
  return photos;
}

function dataUrl(photo: IncomingPhoto) {
  return `data:${photo.contentType};base64,${photo.bytes.toString("base64")}`;
}

async function writeWithModelArk(prompt: string, photos: IncomingPhoto[]) {
  const content: ModelArkContentPart[] = [{ type: "input_text", text: prompt }];
  for (const photo of photos) content.push({ type: "input_image", image_url: dataUrl(photo) });
  const request = (hint = "") =>
    createModelArkResponse({
      label: "brand-generate",
      schema: BRAND_POST_SCHEMA,
      messages: [
        {
          role: "user",
          content: hint ? [...content, { type: "input_text", text: hint }] : content,
        },
      ],
    });
  const result = await withModelArkJsonRetry({
    first: await request(),
    requestRetry: () =>
      request("Your last reply was not valid JSON. Reply again with only the JSON object described above."),
    parseJson: parseModelArkJsonText,
    log: (line) => console.info(line),
  });
  return {
    post: parseBrandPost(parseModelArkJsonText(result.text)),
    usages: result.usages,
    model: result.usages.at(-1)?.model || process.env.MODELARK_MODEL?.trim() || "",
  };
}

async function writeWithOpenAI(prompt: string, photos: IncomingPhoto[]) {
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey) throw new Error("OpenAI is not configured: OPENAI_API_KEY is missing on the server.");
  const model = process.env.OPENAI_MODEL?.trim() || DEFAULT_OPENAI_MODEL;
  const client = new OpenAI({ apiKey, maxRetries: 1, timeout: 55_000 });
  const completion = await client.chat.completions.create({
    model,
    temperature: 0.9,
    response_format: { type: "json_schema", json_schema: { ...BRAND_POST_SCHEMA, schema: { ...BRAND_POST_SCHEMA.schema } } },
    messages: [
      {
        role: "user",
        content: [
          { type: "text", text: prompt },
          ...photos.map((photo) => ({
            type: "image_url" as const,
            image_url: { url: dataUrl(photo), detail: "low" as const },
          })),
        ],
      },
    ],
  });
  const text = completion.choices[0]?.message?.content ?? "";
  return {
    post: parseBrandPost(JSON.parse(text)),
    usages: [usageFromCompletion(completion, model, "brand-generate")],
    model: completion.model || model,
  };
}

export async function POST(request: Request, context: { params: Promise<{ brandId: string }> }) {
  const { brandId } = await context.params;
  const brand = brandForRequest(brandId);
  if (!brand) return Response.json({ error: "Not found" }, { status: 404 });

  const startedAt = Date.now();
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return Response.json({ error: "Expected form data" }, { status: 400 });
  }
  const rawPayload = form.get("payload");
  let payload: { answers?: unknown; submissionId?: unknown; requestId?: unknown } = {};
  try {
    payload = typeof rawPayload === "string" ? JSON.parse(rawPayload) : {};
  } catch {
    return Response.json({ error: "Payload is not JSON" }, { status: 400 });
  }
  const parsed = parseBrandAnswers(brand, payload.answers);
  if (!parsed.ok) return Response.json({ error: parsed.error }, { status: 400 });
  // Both ids come from the browser: one per guest, one per tap on the generate button.
  const submissionId = typeof payload.submissionId === "string" ? payload.submissionId : "";
  const requestId = typeof payload.requestId === "string" ? payload.requestId : "";
  if (!UUID.test(submissionId) || !UUID.test(requestId)) {
    return Response.json({ error: "submissionId and requestId are required" }, { status: 400 });
  }
  const photos = await readPhotos(form);
  if (!photos.length) return Response.json({ error: "At least 1 photo is required" }, { status: 400 });

  // The code is reserved while the model writes. A failed save does not stop the guest from getting the post.
  const reserved = reserveSubmission({ brand, submissionId, answers: parsed.answers }).catch((error) => {
    console.error(`[brand-submissions] brand=${brand.id} reserve failed: ${saveError(error)}`);
    return null;
  });

  const dishReasons = pickDishReasons(brand, parsed.answers.q2);
  const { postLanguage } = parsed.answers;
  const sourceMention = pickSourceMention(parsed.answers.q4, postLanguage);
  const prompt = buildBrandPrompt(brand, parsed.answers, photos.length, dishReasons, sourceMention);
  let provider: "modelark" | "openai";
  let written: { post: BrandPost; usages: OpenAICallUsage[]; model: string };
  try {
    provider = resolveAiProvider();
    written = provider === "openai" ? await writeWithOpenAI(prompt, photos) : await writeWithModelArk(prompt, photos);
  } catch (error) {
    const rateLimited =
      (error instanceof ModelArkError && error.status === 429) ||
      (error instanceof OpenAI.APIError && error.status === 429);
    console.error(`[brand-generate] brand=${brand.id} failed:`, error instanceof Error ? error.message : error);
    return Response.json(
      { error: rateLimited ? "rate_limited" : "generation_failed" },
      { status: rateLimited ? 429 : 502 },
    );
  }

  const cost = aggregateGenerationCost(written.usages);
  logGenerationCost(cost);
  const post: StoredPost = {
    ...enforcePostRules(brand, postLanguage, written.post),
    requestId,
    hashtags: pickBrandHashtags(brand),
    dishReasons,
    sourceMention,
    provider,
    model: written.model,
    costUsd: cost.costKnown ? cost.totalCost : null,
    durationMs: Date.now() - startedAt,
    createdAt: new Date(),
  };

  // Without the outlines the browser still draws the cover, in Noto Sans.
  const coverFont = await coverGlyphs([...post.cover, brand.cover.name, brand.cover.place[postLanguage], "><· "]).catch((error) => {
    console.error("[brand-generate] cover font failed:", error instanceof Error ? error.message : error);
    return { unitsPerEm: 1000, glyphs: {} };
  });
  const redeemCode = await reserved;
  if (redeemCode) {
    await runAfterResponse(async () => {
      try {
        await attachPost({ brand, submissionId, photos, post });
      } catch (error) {
        console.error(`[brand-submissions] brand=${brand.id} save failed: ${saveError(error)}`);
      }
    });
  }

  return Response.json({
    post: { title: post.title, body: post.body, cover: post.cover, hashtags: post.hashtags },
    coverFont,
    redeemCode,
  });
}
