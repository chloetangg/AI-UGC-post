import OpenAI from "openai";
import { runAfterResponse } from "@/lib/after-response";
import { resolveAiProvider } from "@/lib/ai-provider";
import { funnelId, generationCompleteEventId } from "@/lib/analytics/funnel";
import { resolveAnalyticsSession } from "@/lib/analytics/server";
import { GENERATE_ACTION_TYPES, type GenerateActionType } from "@/lib/analytics/types";
import { parseBrandAnswers } from "@/lib/brands/answers";
import { recordBrandEvent } from "@/lib/brands/events";
import { enforcePostRules, planPost, type BrandPost } from "@/lib/brands/post-rules";
import {
  BRAND_POST_SCHEMA,
  buildBrandPrompt,
  parseBrandPost,
  pickBrandHashtags,
  pickDishReasons,
  type PreviousPost,
} from "@/lib/brands/prompt";
import { brandForRequest } from "@/lib/brands/registry";
import { saveGeneration, saveSubmission } from "@/lib/brands/submissions";
import { shuffleDishes } from "@/lib/brands/variety";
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
/** `index` is the place in the guest's own list, in case a photo before it could not be read. */
type IncomingPhoto = { contentType: string; bytes: Buffer; index: number };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

function logSaveError(brandId: string) {
  return (error: unknown) =>
    console.error(`[brand-save] brand=${brandId} failed: ${error instanceof Error ? error.message : String(error)}`);
}

function previousPost(value: unknown): PreviousPost {
  const raw = (value && typeof value === "object" ? value : {}) as Record<string, unknown>;
  const text = (item: unknown, max: number) => (typeof item === "string" ? item.trim().slice(0, max) : "");
  return {
    titles: Array.isArray(raw.titles) ? raw.titles.slice(0, 3).map((title) => text(title, 100)) : [],
    caption: text(raw.caption, 3000),
    cover: text(raw.cover, 100),
    voice: text(raw.voice, 20),
  };
}

/** Photos the guest sent, resized for the model. They are not stored (same size rule as /api/generate). */
async function readPhotos(form: FormData): Promise<IncomingPhoto[]> {
  const files = form.getAll("photos").filter((item): item is File => item instanceof File).slice(0, MAX_PHOTOS);
  const photos: IncomingPhoto[] = [];
  for (const [index, file] of files.entries()) {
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
    photos.push({ contentType, bytes, index });
  }
  return photos;
}

function dataUrl(photo: IncomingPhoto) {
  return `data:${photo.contentType};base64,${photo.bytes.toString("base64")}`;
}

async function writeWithModelArk(prompt: string, photos: IncomingPhoto[]) {
  const content: ModelArkContentPart[] = [{ type: "input_text", text: prompt }];
  for (const photo of photos) content.push({ type: "input_image", image_url: dataUrl(photo) });
  // No response schema, as in app/api/generate: in strict json_schema mode this model often scrambles keys or drops a
  // title. The format is in the prompt, and the reply is parsed and checked below.
  const request = (hint = "") =>
    createModelArkResponse({
      label: "brand-generate",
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
      request("Your last reply was not valid JSON with 3 titles, a caption and cover words. Reply again with only the JSON object described above."),
    parseJson: (text) => parseBrandPost(parseModelArkJsonText(text), photos.length),
    log: (line) => console.info(line),
  });
  return {
    post: parseBrandPost(parseModelArkJsonText(result.text), photos.length),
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
    post: parseBrandPost(JSON.parse(text), photos.length),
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
  let payload: Record<string, unknown> = {};
  try {
    payload = typeof rawPayload === "string" ? JSON.parse(rawPayload) : {};
  } catch {
    return Response.json({ error: "Payload is not JSON" }, { status: 400 });
  }
  const parsed = parseBrandAnswers(brand, payload.answers);
  if (!parsed.ok) return Response.json({ error: parsed.error }, { status: 400 });
  // Both ids come from the browser: one per guest, one per tap on a generate button.
  const submissionId = typeof payload.submissionId === "string" ? payload.submissionId : "";
  const actionId = typeof payload.actionId === "string" ? payload.actionId : "";
  if (!UUID.test(submissionId) || !UUID.test(actionId)) {
    return Response.json({ error: "submissionId and actionId are required" }, { status: 400 });
  }
  const photos = await readPhotos(form);
  if (!photos.length) return Response.json({ error: "At least 1 photo is required" }, { status: 400 });

  const { answers } = parsed;
  const session = await resolveAnalyticsSession(
    typeof payload.analyticsSessionId === "string" ? payload.analyticsSessionId : "",
  );
  // Saved while the model writes. A failed save does not stop the guest from getting the post.
  const submissionSaved = saveSubmission(brand, submissionId, answers).catch(logSaveError(brand.id));

  const previous = previousPost(payload.previous);
  const dishReasons = pickDishReasons(brand, answers.q2, answers.q2Other, answers.q3);
  const plan = planPost(brand, { source: answers.q4, note: answers.q3, previous });
  const prompt = buildBrandPrompt({
    brand,
    answers: { ...answers, q2: shuffleDishes(brand, answers.q2, previous.caption) },
    plan,
    photoCount: photos.length,
    reasons: dishReasons,
    previous,
  });
  let written: { post: BrandPost; usages: OpenAICallUsage[]; model: string };
  try {
    written =
      resolveAiProvider() === "openai" ? await writeWithOpenAI(prompt, photos) : await writeWithModelArk(prompt, photos);
  } catch (error) {
    await submissionSaved;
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
  const post = {
    ...enforcePostRules(brand, plan, written.post, answers.q3),
    coverPhotoIndexes: written.post.coverPhotoIndexes.map((at) => photos[at].index),
    hashtags: pickBrandHashtags(brand),
    // Sent back with the next "regenerate", which then takes another voice.
    ...(plan.variety ? { voice: plan.variety.voice } : {}),
  };
  const durationMs = Date.now() - startedAt;
  await runAfterResponse(async () => {
    await submissionSaved;
    await saveGeneration({
      brand,
      generationId: actionId,
      submissionId,
      sessionId: session.sessionId,
      answers,
      post,
      dishReasons,
      cost,
      durationMs,
    }).catch(logSaveError(brand.id));
    const reviewId = funnelId(payload.reviewId);
    const actionType = payload.actionType as GenerateActionType;
    await recordBrandEvent(
      brand,
      "generation_complete",
      session,
      {
        source: "generate_api",
        campaignId: brand.id,
        branchId: brand.id,
        generationId: actionId,
        actionId,
        ...(reviewId ? { reviewId } : {}),
        ...(GENERATE_ACTION_TYPES.includes(actionType) ? { actionType } : {}),
      },
      generationCompleteEventId(actionId, actionId),
    );
  });
  return Response.json({ post, generationId: actionId });
}
