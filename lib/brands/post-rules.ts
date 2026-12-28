import type { BrandConfig, PostLanguage } from "@/lib/brands/types";
import { ensureCaptionEmojis } from "@/lib/caption-emoji";
import { fitCoverLength } from "@/lib/cover/cover-length";
import { ensureDiscoveryMention, finishDiscoveryMention, pickDiscoveryMention } from "@/lib/discovery-mention";
import { stripAllHashtagsFromCaption } from "@/lib/hashtags";
import { ensureCoverPlaceKeyword, ensurePlaceKeyword } from "@/lib/place-keyword";

export type BrandPost = {
  titles: [string, string, string];
  caption: string;
  coverTitle: string;
  coverSubtitle: string;
};

/** The brand sheets spell two of the sources differently from lib/discovery-mention.ts. */
const BAAN_YING_SOURCE: Record<string, string> = { RedNote: "Rednote", "Walk in": "Walk-in" };

/** The Baan Ying rule: about one Chinese post in three says how the guest came, never two in a row. */
export function pickBrandDiscoveryMention(
  input: { source: string; note: string; previousCaption: string; language: PostLanguage },
  random?: () => number,
) {
  if (input.language !== "zh") return "";
  return pickDiscoveryMention({ ...input, source: BAAN_YING_SOURCE[input.source] ?? input.source }, random);
}

function includesAny(text: string, words: string[]) {
  const lower = text.toLowerCase();
  return words.some((word) => lower.includes(word.toLowerCase()));
}

/**
 * Last check after the model, with the Baan Ying functions: every title and the cover name 泰餐, 曼谷 or the area, one
 * title names the area, the caption has its emoji, and the restaurant's name and place are in it. They work on Chinese;
 * an English or Thai post only gets the location line.
 */
export function enforcePostRules(
  brand: BrandConfig,
  language: PostLanguage,
  post: BrandPost,
  input: { discoveryMention?: string; note?: string } = {},
): BrandPost {
  const { titleWords, nameWords, placeWords, area, locationLine } = brand.postRules;
  let { titles, coverTitle, coverSubtitle } = post;
  let caption = stripAllHashtagsFromCaption(post.caption);

  if (language === "zh") {
    titles = titles.map((title) => (includesAny(title, titleWords) ? title : ensurePlaceKeyword(title))) as typeof titles;
    if (!titles.some((title) => includesAny(title, placeWords))) titles = [titles[0], titles[1], `在${area}吃的这顿泰餐`];
    const cover = { title: coverTitle, subtitle: coverSubtitle };
    const placed = includesAny(`${coverTitle} ${coverSubtitle}`, titleWords);
    ({ title: coverTitle, subtitle: coverSubtitle } = placed ? fitCoverLength(cover) : ensureCoverPlaceKeyword(cover));
    const mention = input.discoveryMention ?? "";
    caption = finishDiscoveryMention(
      ensureCaptionEmojis(ensureDiscoveryMention(caption, mention), undefined, input.note),
      mention,
    );
  }
  if (!includesAny(caption, nameWords) || !includesAny(caption, placeWords)) {
    caption = `${caption}\n\n${locationLine[language]}`;
  }
  return { titles, caption, coverTitle, coverSubtitle };
}
