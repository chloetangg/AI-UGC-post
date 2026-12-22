import OpenAI from "openai";
import { resolveAiProvider } from "@/lib/ai-provider";
import { parseBrandAnswers } from "@/lib/brands/answers";
import { BrandDatabaseConfigError, type StoredPost } from "@/lib/brands/db";
import {
  BRAND_POST_SCHEMA,
  buildBrandPrompt,
  parseBrandPost,
  pickBrandHashtags,
  type BrandPost,
} from "@/lib/brands/prompt";
import { brandForRequest } from "@/lib/brands/registry";
import { saveGeneratedPost, type IncomingPhoto } from "@/lib/brands/submissions";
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
  let payload: { answers?: unknown; submissionId?: unknown } = {};
  try {
    payload = typeof rawPayload === "string" ? JSON.parse(rawPayload) : {};
  } catch {
    return Response.json({ error: "Payload is not JSON" }, { status: 400 });
  }
  const parsed = parseBrandAnswers(brand, payload.answers);
  if (!parsed.ok) return Response.json({ error: parsed.error }, { status: 400 });
  const photos = await readPhotos(form);
  if (!photos.length) return Response.json({ error: "At least 1 photo is required" }, { status: 400 });
  const submissionId =
    typeof payload.submissionId === "string" && /^[0-9a-f-]{36}$/.test(payload.submissionId)
      ? payload.submissionId
      : undefined;

  const prompt = buildBrandPrompt(brand, parsed.answers, photos.length);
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
    ...written.post,
    hashtags: pickBrandHashtags(brand),
    provider,
    model: written.model,
    costUsd: cost.costKnown ? cost.totalCost : null,
    durationMs: Date.now() - startedAt,
    createdAt: new Date(),
  };

  let saved: { submissionId: string; redeemCode: string } | null = null;
  try {
    saved = await saveGeneratedPost({ brand, submissionId, answers: parsed.answers, photos, post });
  } catch (error) {
    // Like /api/generate: a failed save does not stop the guest from getting the post.
    const reason = error instanceof BrandDatabaseConfigError ? error.message : error instanceof Error ? error.message : String(error);
    console.error(`[brand-submissions] brand=${brand.id} save failed: ${reason}`);
  }

  return Response.json({
    post: { title: post.title, body: post.body, cover: post.cover, hashtags: post.hashtags },
    submissionId: saved?.submissionId ?? null,
    redeemCode: saved?.redeemCode ?? null,
  });
}
