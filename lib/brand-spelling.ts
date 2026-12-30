import type { BranchConfig } from "@/lib/branches/types";

export const MALL_SPELLINGS = ["Centralworld", "centralworld"] as const;
/** The client's list, 30 Dec 2026. */
export const RESTAURANT_SPELLINGS = ["Baan Ying", "baan ying", "Baanying", "Baan ying", "baanying", "BaanYing"] as const;

export type MallSpelling = string;
export type RestaurantSpelling = (typeof RESTAURANT_SPELLINGS)[number];

export type BrandSpelling = {
  mall: MallSpelling;
  restaurant: RestaurantSpelling;
  mallPattern: RegExp;
  /** asok or Asok. Empty for a store without an area name. */
  area?: string;
};

const AREA_PATTERN = /asoke?(?![a-z])/gi;

function pickOne<T>(options: readonly T[]) {
  return options[Math.floor(Math.random() * options.length)] ?? options[0];
}

/** One pair per generation. Mall spellings come from the current branch. */
export function pickBrandSpelling(branch?: BranchConfig | null): BrandSpelling {
  const malls = branch?.mallSpellings?.length ? branch.mallSpellings : MALL_SPELLINGS;
  return {
    mall: pickOne(malls),
    restaurant: pickOne(RESTAURANT_SPELLINGS),
    // Drawn for every store, so the later random choices do not depend on the store.
    area: pickOne(branch?.areaSpellings.length ? branch.areaSpellings : [""]),
    mallPattern: branch?.mallPattern ?? /central\s*world/gi,
  };
}

/**
 * The place names in the model's reply or an earlier post, back in the one spelling the wording rules know.
 * applyBrandSpelling() writes this post's own spelling at the end. Hashtags are left alone.
 */
export function canonicalPlaces(text: string, branch: BranchConfig) {
  const outsideTag = (pattern: RegExp) => new RegExp(`(?<!#[^\\s#]*)(?:${pattern.source})`, "gi");
  const named = text.replace(outsideTag(branch.mallPattern), branch.name);
  const [area] = branch.areaSpellings;
  return area ? named.replace(outsideTag(AREA_PATTERN), area.toLowerCase()) : named;
}

/** The hashtag has two forms only: #BaanYing曼谷 and #baanying曼谷. */
function tightRestaurant(spelling: RestaurantSpelling) {
  return spelling.startsWith("B") ? "BaanYing" : "baanying";
}

/**
 * Force every mall and restaurant mention onto this generation's spelling.
 * In the text the name is written as drawn. A hashtag never has a space.
 * The social app is 小红薯 in consumer copy.
 */
export function applyBrandSpelling(text: string, spelling: BrandSpelling) {
  if (!text) return text;
  const tight = tightRestaurant(spelling.restaurant);
  const pattern = new RegExp(spelling.mallPattern.source, "gi");
  const inTag = (offset: number, full: string) => {
    const before = full.slice(0, offset);
    const hash = before.lastIndexOf("#");
    return hash >= 0 && !/[\s#]/.test(before.slice(hash + 1));
  };
  const withMall = text.replace(pattern, (match, offset: number, full: string) =>
    inTag(offset, full) ? spelling.mall.replace(/\s+/g, "") : spelling.mall,
  );
  const withArea = spelling.area ? withMall.replace(AREA_PATTERN, spelling.area) : withMall;
  const withRestaurant = withArea.replace(/baan\s*ying/gi, (match, offset: number, full: string) =>
    inTag(offset, full) ? tight : spelling.restaurant,
  );
  return withRestaurant.replaceAll("小红书", "小红薯");
}

export function formatPlatformNicknameRule() {
  return `PLATFORM NAME: when the diner names the app, write 小红薯. Do not write 小红书 in titles, caption, cover, or hashtags.`;
}

export function formatBrandSpellingRules(spelling: BrandSpelling) {
  const tight = tightRestaurant(spelling.restaurant);
  return `BRAND SPELLING — this generation only. Mall and restaurant are independent.
Mall, every time: ${spelling.mall}
Restaurant, every time: ${spelling.restaurant}${spelling.area ? `\nArea, every time: ${spelling.area}` : ""}
Use that same spelling in titles, caption, cover, and Location. Do not switch case mid-post, and do not name another branch's mall.
Hashtags have no space: #${spelling.mall.replace(/\s+/g, "")} and #${tight}曼谷.`;
}
