/**
 * Settings for one SeedAI brand that runs on the /b/[brandId] pages.
 *
 * These brands are separate from Baan Ying: they do not use lib/deployment, lib/branches,
 * lib/brand or types/content.ts, and the Baan Ying pages never read this folder.
 */

export const UI_LANGUAGES = ["zh", "en", "th"] as const;
export type UiLanguage = (typeof UI_LANGUAGES)[number];

export const POST_LANGUAGES = ["zh", "en", "th"] as const;
export type PostLanguage = (typeof POST_LANGUAGES)[number];

/** One answer option: the stored value is `en`, the page shows the label in the chosen language. */
export type BrandOption = {
  en: string;
  th: string;
  zh: string;
  /** Chinese name given to the model next to the English value (dishes). */
  promptZh?: string;
  /** Short Chinese name(s) for the cover (dishes). */
  coverZh?: string;
  /** Approved reasons to recommend the dish, from the brand sheet. One is picked at random per post. */
  reasonsZh?: string[];
};

export type BrandUiText = {
  h1: string;
  sub: string;
  rewardLine: string;
  steps: [string, string, string, string];
  one: string;
  many: string;
  next: string;
  back: string;
  otherCountry: string;
  q4: string;
  q5: string;
  q6: string;
  q1: string;
  q2: string;
  q3: string;
  q3Hint: string;
  q3Placeholder: string;
  words: string;
  q7: string;
  q7Hint: string;
  addPhotos: string;
  addPhotosSub: string;
  coverTag: string;
  q8: string;
  q8Hint: string;
  q8Placeholder: string;
  postLanguage: string;
  generate: string;
  needAnswer: string;
  needPhoto: string;
  maxPhotos: string;
  writing: string;
  copy: string;
  copied: string;
  again: string;
  saveCover: string;
  openRednote: string;
  openDianping: string;
  dianpingHint: string;
  howTitle: string;
  redeem1: string;
  redeem2: string;
  redeem3: string;
  editAnswers: string;
  fail: string;
  limit: string;
  coverNote: string;
  saved: string;
  longPressToSave: string;
  removePhoto: string;
  redeemCode: string;
  redeemCodeHint: string;
  notSaved: string;
};

export type BrandCoverStyle = {
  /** Background when the photo is missing. */
  background: string;
  /** Rounded badge colour and text. */
  badgeColor: string;
  badgeText: string;
  /** Colour of the last cover line. */
  accentLine: string;
  /** Line printed at the bottom of the cover. */
  footer: string;
  /** Used when saving the cover file. */
  fileName: string;
};

export type BrandTheme = {
  /** Light-mode colours. The pages are light only, like the Baan Ying pages. */
  bg: string;
  card: string;
  ink: string;
  mute: string;
  line: string;
  deep: string;
  accent: string;
  accentSoft: string;
  done: string;
};

export type BrandConfig = {
  id: string;
  /** Shown in the header. */
  displayName: string;
  /** Second header line. */
  headerSub: string;
  /** Big text on the reward card, e.g. "10%" or "฿100". */
  rewardBadge: string;
  /** Stored with each submission so the dashboard can tell which offer was live. */
  reward: {
    summary: string;
    minSpendThb: number;
    discountPercent?: number;
    discountThb?: number;
  };
  defaultUiLanguage: UiLanguage;
  defaultPostLanguage: PostLanguage;
  theme: BrandTheme;
  cover: BrandCoverStyle;
  ui: Record<UiLanguage, BrandUiText>;
  /** Q1 What do you like the most (multi). */
  q1: BrandOption[];
  /** Q2 Most recommended dish (multi). The option with en "Others" means "see their own words". */
  q2: BrandOption[];
  /** Q4 How do you know about us (single). */
  q4: BrandOption[];
  /** Q5 quick-pick ISO country codes. */
  q5QuickPicks: string[];
  /** Q5 other countries in the dropdown (ISO codes). */
  q5Others: string[];
  /** Q6 spend ranges (single). */
  q6: string[];
  /** Q3 minimum words (Chinese counted by characters). */
  q3MinWords: number;
  /** Q8 maximum characters. */
  q8MaxLength: number;
  /** Dianping shop id, from the shop link in the brand sheet. */
  dianpingShopId: string;
  hashtags: {
    fixed: string[];
    pool: string[];
    /** How many to pick at random from the pool for each post. */
    pickFromPool: number;
  };
  /** Tone of voice from the brand sheet. */
  promptTone: string;
  /**
   * Brand facts and DO NOT rules given to the model, from the client-approved brand sheet.
   * Each line is written to the prompt as is.
   */
  promptFacts: string[];
  promptDoNot: string[];
};
