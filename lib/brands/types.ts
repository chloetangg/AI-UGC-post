/**
 * Settings for one SeedAI brand that runs on the /b/[brandId] pages.
 *
 * These brands are separate from Baan Ying: they do not use lib/deployment, lib/branches,
 * lib/brand or types/content.ts, and the Baan Ying pages never read this folder.
 */

export const UI_LANGUAGES = ["zh", "en", "th"] as const;
export type UiLanguage = (typeof UI_LANGUAGES)[number];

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

/** A dish that is not a Q2 option but is recognised when the guest types it under Others. */
export type UnlistedDish = BrandOption & {
  /** The typed dish is this one when it contains one of these. Case and spaces do not matter. */
  match: string[];
  /** ...and none of these, such as "pasta" for squid ink pasta. */
  except?: string[];
};

/** The only emoji a brand's posts may use (📍, ⏰ and 小🍠 are added by the server). */
export type BrandEmojis = {
  list: string[];
  /** Which emoji fits which words. Regex source; the first row that matches wins. */
  match: Array<{ words: string; emoji: string }>;
  /** When no row matches. */
  fallback: string;
};

export type BrandUiText = {
  /** Goes where the Baan Ying texts in lib/i18n.ts say "Baan Ying". */
  name: string;
  fail: string;
  limit: string;
  removePhoto: string;
  /** Link under the Dianping dialog, in case the app did not open. */
  dianpingFallback: string;
};

/** A Baan Ying text from lib/i18n.ts with this brand's name in it. Chinese names take no spaces around them. */
export function withBrandName(text: string, name: string) {
  return /^[\x00-\x7f]+$/.test(name) ? text.replace("Baan Ying", name) : text.replace(/ ?Baan Ying ?/, name);
}

/** Used in lib/brands/post-rules.ts and in the prompt. */
export type BrandPostRules = {
  /** The brand's version of the Baan Ying "mall" place word. One title always names it. */
  area: string;
  /** Every title and the cover contain one of these. */
  titleWords: string[];
  /** The caption contains one of nameWords and one of placeWords; otherwise a 📍 block is added at the end. */
  nameWords: string[];
  placeWords: string[];
  /** Name in the 📍 block. */
  name: string;
  /** Chinese address in the 📍 block, with the floor written as in `floor`. */
  address: string;
  /** e.g. "4楼"; some posts write 4F instead. */
  floor?: string;
  hours: string;
  /**
   * Leave out to let the model write the cover's main line. With it, the line is 曼谷 + place + food word
   * (lib/cover/search-title.ts). The drawn station spelling is one more place.
   */
  coverSearch?: {
    /** One group is drawn, then one spelling in it. */
    places: string[][];
    /** Every spelling in `places` comes up equally often, written as it is here, and the station is not added. */
    even?: boolean;
    /** Food words on top of the shared ones. */
    foods: string[];
  };
  /**
   * Regex source for the area, station or street in a title, however the model wrote it. With it, the title that names
   * the place uses one of coverSearch.places, each equally often and drawn apart from the cover.
   */
  titlePlace?: string;
};

/** Ways the brand wants its name, address and station written. One of each is drawn per post. */
export type BrandSpellings = {
  name: { words: string; list: string[] };
  /** Used as written, in the 📍 block or in the story. */
  address: string[];
  /** Regex source for an address the model wrote in its own way; it becomes the drawn one. */
  addressWords: string;
  station: { words: string; list: string[] };
};

export type BrandTheme = {
  /** Light-mode colours. The pages are light only, like the Baan Ying pages. */
  bg: string;
  card: string;
  ink: string;
  mute: string;
  line: string;
  deep: string;
  accentSoft: string;
};

export type BrandConfig = {
  id: string;
  /** Shown in the header. */
  displayName: string;
  /** Second header line. */
  headerSub: string;
  /** After the brand name on the rating page, as "Baan Ying · Siam Center". */
  storeName: string;
  defaultUiLanguage: UiLanguage;
  /** Leave out for the Baan Ying colours. */
  theme?: BrandTheme;
  /** Client logo in public/brands/, trimmed. Shown in the page header. */
  logo: {
    src: string;
    width: number;
    height: number;
    /** A square logo with its own background colour, shown in the Baan Ying header circle. */
    round?: boolean;
  };
  postRules: BrandPostRules;
  /** `words` is a regex source for every spelling, in any case. Leave out to always use postRules. */
  spellings?: BrandSpellings;
  ui: Record<UiLanguage, BrandUiText>;
  /** Q1 What do you like the most (multi). An option with en "Others" opens a text box, as in Q2. */
  q1: BrandOption[];
  /** Q2 Most recommended dish (multi). The option with en "Others" means "see their own words". */
  q2: BrandOption[];
  q2Unlisted?: UnlistedDish[];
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
  /** Dianping shop id, from the shop link in the brand sheet. "" while the brand has not given one. */
  dianpingShopId: string;
  hashtags: {
    fixed: string[];
    pool: string[];
    /** How many to pick at random from the pool for each post. */
    pickFromPool: number;
  };
  /** Draws an opening, an order and a voice for every post (lib/brands/variety.ts). */
  variety?: boolean;
  /** Leave out for the Baan Ying list. */
  emojis?: BrandEmojis;
  /**
   * Complaints that lib/compliance/negative-feedback.ts does not know, and their neutral wording in the caption.
   * Regex source, because these settings are also sent to the page.
   */
  softenComplaints?: Array<{ from: string; to: string }>;
  /** Wording the model keeps using although the rules forbid it, and what it becomes. Regex source, for every text of the post. */
  rewrites?: Array<{ from: string; to: string }>;
  /** Tone of voice from the brand sheet. */
  promptTone: string;
  /**
   * Brand facts and DO NOT rules given to the model, from the client-approved brand sheet.
   * Each line is written to the prompt as is.
   */
  promptFacts: string[];
  promptDoNot: string[];
};
