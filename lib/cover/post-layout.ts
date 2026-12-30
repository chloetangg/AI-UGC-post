import { DEFAULT_COVER_TEMPLATE_ID } from "@/types/content";

/** The first six follow pages 1, 2, 5, 8, 9 and 11 of the Canva template file; the last is the photo with no words. `photos` is how many photos each one shows. */
export const COVER_TEMPLATE_OPTIONS = [
  { id: "big-title", photos: 1 },
  { id: "tilted-stickers", photos: 1 },
  { id: "stacked-pills", photos: 2 },
  { id: "memo-note", photos: 2 },
  { id: "grid-plain", photos: 4 },
  { id: "grid-outline", photos: 4 },
  { id: "photo-only", photos: 1 },
] as const;

/** Pages 3, 4, 6, 7, 10 and 12 of the same file, for a brand with coverSet "alt". */
export const ALT_COVER_TEMPLATE_OPTIONS = [
  { id: "doodle-title", photos: 1 },
  { id: "top-block", photos: 1 },
  { id: "middle-band", photos: 2 },
  { id: "magazine", photos: 2 },
  { id: "framed-grid", photos: 4 },
  { id: "wine-strip", photos: 4 },
  { id: "photo-only", photos: 1 },
] as const;

export type AltCoverTemplateId = Exclude<(typeof ALT_COVER_TEMPLATE_OPTIONS)[number]["id"], "photo-only">;
export type CoverTemplateOptionId = (typeof COVER_TEMPLATE_OPTIONS)[number]["id"] | AltCoverTemplateId;
export type CoverSet = "standard" | "alt";

const ALL_COVER_TEMPLATES: ReadonlyArray<{ id: CoverTemplateOptionId; photos: number }> = [
  ...COVER_TEMPLATE_OPTIONS,
  ...ALT_COVER_TEMPLATE_OPTIONS,
];

export function isCoverTemplateId(value: string): value is CoverTemplateOptionId {
  return ALL_COVER_TEMPLATES.some((item) => item.id === value);
}

export function coverPhotoSlots(templateId: string) {
  return ALL_COVER_TEMPLATES.find((item) => item.id === templateId)?.photos ?? 1;
}

/** 1 photo: the one-photo covers. 2–3 photos: also the two-photo covers. 4 or more: all. The wordless cover is always in. */
export function coverTemplatesForPhotos(
  photoCount: number,
  set: CoverSet = "standard",
): Array<{ id: CoverTemplateOptionId; photos: number }> {
  const options = set === "alt" ? ALT_COVER_TEMPLATE_OPTIONS : COVER_TEMPLATE_OPTIONS;
  return options.filter((item) => item.photos <= Math.max(1, photoCount));
}

/** The cover shows several photos at once, so the post keeps all the originals after it. */
export function isMultiPhotoCover(photoCount: number, templateId: string) {
  const slots = coverPhotoSlots(templateId);
  return slots > 1 && photoCount >= slots;
}

export const REMAINING_ORDER_PATTERNS = ["1", "2", "3", "4", "5", "6"] as const;
export type RemainingOrderPattern = (typeof REMAINING_ORDER_PATTERNS)[number];

function randomIndex(length: number) {
  if (length <= 1) return 0;
  const cryptoObj = globalThis.crypto;
  if (typeof cryptoObj?.getRandomValues === "function") {
    const span = 256 - (256 % length);
    const bytes = new Uint8Array(1);
    let value = 255;
    do {
      cryptoObj.getRandomValues(bytes);
      value = bytes[0];
    } while (value >= span);
    return value % length;
  }
  return Math.floor(Math.random() * length);
}

/** Covers that show the most photos get this many tickets in the draw; the others get one. */
const PREFERRED_WEIGHT = 3;

/**
 * Random cover for the number of photos uploaded, favouring the covers that show the most of them:
 * 2–3 photos favour the two-photo covers, 4 or more favour the four-photo grids.
 * The previous cover is avoided so a second generation looks different.
 * Manual taps do not call this.
 */
export function autoMatchTemplate(input: {
  previousTemplateId?: string | null;
  photoCount?: number;
  set?: CoverSet;
}): CoverTemplateOptionId {
  const allowed = coverTemplatesForPhotos(Number(input.photoCount) || 1, input.set);
  const most = Math.max(...allowed.map((item) => item.photos));
  const tickets = allowed
    .filter((item) => item.id !== input.previousTemplateId)
    .flatMap((item) => Array.from({ length: item.photos === most ? PREFERRED_WEIGHT : 1 }, () => item.id));
  return tickets[randomIndex(tickets.length)];
}

function uniqueAllowedIndexes(value: unknown, allowed: Set<number>) {
  const seen = new Set<number>();
  const ordered: number[] = [];
  const raw = Array.isArray(value) ? value : [];
  for (const item of raw) {
    const index = typeof item === "number" ? item : Number.parseInt(String(item ?? ""), 10);
    if (!allowed.has(index) || seen.has(index)) continue;
    seen.add(index);
    ordered.push(index);
  }
  return ordered;
}

function remainingPhotoPool(photoCount: number, coverSourceIndex: number, templateId: string) {
  const all = Array.from({ length: Math.max(photoCount, 0) }, (_, index) => index);
  if (isMultiPhotoCover(photoCount, templateId)) return all;
  return all.filter((index) => index !== coverSourceIndex);
}

function usesFourGridCoverOrder(ordered: number[], coverPhotoIndexes: number[], pool: number[]) {
  const allowed = new Set(pool);
  const grid = uniqueAllowedIndexes(coverPhotoIndexes, allowed);
  if (grid.length < Math.min(4, pool.length) || ordered.length < grid.length) return false;
  return grid.every((index, position) => ordered[position] === index);
}

/**
 * Body-carousel originals after the composed cover.
 * Cover with several photos: keep ALL original uploads and re-sort them. Never drop cover photos.
 * Single-photo cover: exclude the cover source original. Never reuse that photo in the body.
 * The composed cover JPG is never part of this list.
 */
export function parseRemainingPhotoIndexes(
  value: unknown,
  coverSourceIndex: number,
  photoCount: number,
  templateId: string,
  coverPhotoIndexes: number[] = [],
) {
  const pool = remainingPhotoPool(photoCount, coverSourceIndex, templateId);
  const allowed = new Set(pool);
  let ordered = uniqueAllowedIndexes(value, allowed);
  if (isMultiPhotoCover(photoCount, templateId) && usesFourGridCoverOrder(ordered, coverPhotoIndexes, pool)) {
    ordered = [];
  }
  const seen = new Set(ordered);
  for (const index of pool) {
    if (seen.has(index)) continue;
    seen.add(index);
    ordered.push(index);
  }
  return ordered;
}

export function photosInIndexOrder<T>(photos: T[], indexes: number[]) {
  const ordered: T[] = [];
  const seen = new Set<number>();
  for (const index of indexes) {
    if (!Number.isInteger(index) || seen.has(index) || !photos[index]) continue;
    seen.add(index);
    ordered.push(photos[index]);
  }
  return ordered;
}

export function remainingPostPhotoIndexes(
  photoCount: number,
  coverSourceIndex: number,
  templateId: string,
  remainingOrder: unknown = [],
  coverPhotoIndexes: number[] = [],
) {
  return parseRemainingPhotoIndexes(
    remainingOrder,
    coverSourceIndex,
    photoCount,
    templateId,
    coverPhotoIndexes,
  );
}

export function remainingPostPhotos<T extends { id: string }>(
  photos: T[],
  templateId: string,
  coverSource: {
    id?: string | null;
    index?: number;
    remainingOrder?: unknown;
    coverPhotoIndexes?: number[];
  },
) {
  const ordered = photosInIndexOrder(
    photos,
    parseRemainingPhotoIndexes(
      coverSource.remainingOrder,
      coverSource.index ?? 0,
      photos.length,
      templateId,
      coverSource.coverPhotoIndexes ?? [],
    ),
  );
  if (isMultiPhotoCover(photos.length, templateId)) return ordered;
  const sourceId = coverSource.id || photos[coverSource.index ?? 0]?.id;
  if (!sourceId) return ordered;
  return ordered.filter((photo) => photo.id !== sourceId);
}

export type FinalSlide = {
  id: string;
  src: string;
  kind: "cover" | "photo";
};

export function buildFinalSlides(
  photos: Array<{ id: string; previewUrl: string }>,
  cover: {
    generatedCoverImageUrl: string | null;
    selectedPhotoIndex: number;
    selectedPhotoIndexes?: number[];
    selectedCoverTemplateId?: string;
    coverSourcePhotoId?: string | null;
    remainingPhotoIds?: string[] | null;
  } | null,
): FinalSlide[] {
  const templateId = cover?.selectedCoverTemplateId || DEFAULT_COVER_TEMPLATE_ID;
  const slides: FinalSlide[] = [];
  if (cover?.generatedCoverImageUrl) {
    slides.push({
      id: "generated-cover",
      src: cover.generatedCoverImageUrl,
      kind: "cover",
    });
  }
  if (!cover) {
    return photos.map((photo) => ({
      id: photo.id,
      src: photo.previewUrl,
      kind: "photo" as const,
    }));
  }
  const orderFromIds = (cover.remainingPhotoIds ?? [])
    .map((id) => photos.findIndex((photo) => photo.id === id))
    .filter((index) => index >= 0);
  const remaining = remainingPostPhotos(photos, templateId, {
    id: cover.coverSourcePhotoId,
    index: cover.selectedPhotoIndex,
    remainingOrder: orderFromIds,
    coverPhotoIndexes: cover.selectedPhotoIndexes ?? [],
  });
  for (const photo of remaining) {
    slides.push({
      id: photo.id,
      src: photo.previewUrl,
      kind: "photo",
    });
  }
  return slides;
}
