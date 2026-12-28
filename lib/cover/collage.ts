/** Keep in step with the most photos any cover shows. */
const MAX_COVER_PHOTOS = 4;

export function normalizePhotoIndexes(
  indexes: number[],
  primary: number,
  photoCount: number,
) {
  const maxIndex = Math.max(photoCount - 1, 0);
  const wanted = Math.min(MAX_COVER_PHOTOS, Math.max(photoCount, 1));
  const unique: number[] = [];
  const candidates = [
    ...indexes,
    primary,
    ...Array.from({ length: photoCount }, (_, index) => index),
  ];
  for (const value of candidates) {
    if (!Number.isInteger(value) || value < 0 || value > maxIndex) continue;
    if (unique.includes(value)) continue;
    unique.push(value);
    if (unique.length >= wanted) break;
  }
  return unique.length > 0 ? unique : [0];
}

export function pickCoverSources<T>(items: T[], indexes: number[], count: number) {
  const chosen: T[] = [];
  const seen = new Set<number>();
  const candidates = [...indexes, ...items.map((_, index) => index)];
  for (const index of candidates) {
    if (!Number.isInteger(index) || seen.has(index) || items[index] == null) continue;
    seen.add(index);
    chosen.push(items[index]);
    if (chosen.length === count) break;
  }
  return chosen;
}
