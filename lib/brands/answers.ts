import { UI_LANGUAGES, type BrandConfig, type UiLanguage } from "@/lib/brands/types";
import { DISCOVERY_SOURCES } from "@/types/content";

/** What the guest answered. Values are the English option values. */
export type BrandAnswers = {
  uiLanguage: UiLanguage;
  /** Q4 How do you know about us. */
  q4: string;
  /** Q4 text when "Others" is picked. */
  q4Other: string;
  /** Q5 ISO country code. */
  q5: string;
  /** Q6 spend range. */
  q6: string;
  /** Q6 amount in baht, asked for ฿2,000+. */
  q6Amount: number | null;
  /** Q1 liked most. */
  q1: string[];
  /** Q1 text when "Others" is picked. */
  q1Other: string;
  /** Q2 recommended dishes. */
  q2: string[];
  /** Q2 text when "Others" is picked. */
  q2Other: string;
  /** Q3 own words. */
  q3: string;
  /** Q8 staff name, optional. */
  q8: string;
};

export const Q3_MAX_LENGTH = 1500;
export const OTHER_MAX_LENGTH = 100;
/** The open-ended spend range: the guest types the amount, as on the Baan Ying form. */
export const OVER_RANGE = "฿2,000+";

/** Words for English and Thai; characters for Chinese text. Same rule as the test page. */
export function countWords(text: string, uiLanguage: UiLanguage) {
  const value = text.trim();
  if (!value) return 0;
  if (uiLanguage === "zh" || (/[\u4e00-\u9fff]/.test(value) && !/[a-zA-Z]{3}/.test(value))) {
    return value.replace(/\s/g, "").length;
  }
  try {
    const segmenter = new Intl.Segmenter(uiLanguage, { granularity: "word" });
    return [...segmenter.segment(value)].filter((part) => part.isWordLike).length;
  } catch {
    return value.split(/\s+/).length;
  }
}

function oneOf<T extends string>(value: unknown, allowed: readonly T[]): T | null {
  return typeof value === "string" && (allowed as readonly string[]).includes(value) ? (value as T) : null;
}

function text(value: unknown, max: number) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

/**
 * Checks answers sent to the server against this brand's options.
 * Returns the cleaned answers, or the first problem found.
 */
export function parseBrandAnswers(
  brand: BrandConfig,
  raw: unknown,
): { ok: true; answers: BrandAnswers } | { ok: false; error: string } {
  if (!raw || typeof raw !== "object") return { ok: false, error: "Missing answers" };
  const input = raw as Record<string, unknown>;
  const uiLanguage = oneOf(input.uiLanguage, UI_LANGUAGES) ?? brand.defaultUiLanguage;

  const q4 = oneOf(input.q4, DISCOVERY_SOURCES);
  if (!q4) return { ok: false, error: "Q4 is required" };
  const q4Other = q4 === "Others" ? text(input.q4Other, OTHER_MAX_LENGTH) : "";
  if (q4 === "Others" && !q4Other) return { ok: false, error: "Q4 Others needs text" };
  const q5 = oneOf(input.q5, [...brand.q5QuickPicks, ...brand.q5Others]);
  if (!q5) return { ok: false, error: "Q5 is required" };
  const q6 = oneOf(input.q6, brand.q6);
  if (!q6) return { ok: false, error: "Q6 is required" };
  const q6Amount = q6 === OVER_RANGE && typeof input.q6Amount === "number" && input.q6Amount > 0 ? input.q6Amount : null;
  if (q6 === OVER_RANGE && q6Amount == null) return { ok: false, error: "Q6 needs the amount" };

  const q1Values = brand.q1.map((option) => option.en);
  const q1 = Array.isArray(input.q1) ? [...new Set(input.q1.filter((v) => q1Values.includes(v)))] : [];
  if (!q1.length) return { ok: false, error: "Q1 is required" };
  const q1Other = q1.includes("Others") ? text(input.q1Other, OTHER_MAX_LENGTH) : "";
  if (q1.includes("Others") && !q1Other) return { ok: false, error: "Q1 Others needs text" };
  const q2Values = brand.q2.map((option) => option.en);
  const q2 = Array.isArray(input.q2) ? [...new Set(input.q2.filter((v) => q2Values.includes(v)))] : [];
  if (!q2.length) return { ok: false, error: "Q2 is required" };
  const q2Other = q2.includes("Others") ? text(input.q2Other, OTHER_MAX_LENGTH) : "";
  if (q2.includes("Others") && !q2Other) return { ok: false, error: "Q2 Others needs text" };

  const q3 = text(input.q3, Q3_MAX_LENGTH);
  if (countWords(q3, uiLanguage) < brand.q3MinWords) {
    return { ok: false, error: `Q3 needs at least ${brand.q3MinWords} words` };
  }
  const q8 = text(input.q8, brand.q8MaxLength);

  return {
    ok: true,
    answers: {
      uiLanguage, q4, q4Other, q5, q6, q6Amount, q1: q1 as string[], q1Other, q2: q2 as string[], q2Other, q3, q8,
    },
  };
}
