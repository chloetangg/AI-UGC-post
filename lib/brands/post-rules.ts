import type { BrandConfig, PostLanguage } from "@/lib/brands/types";

/** One post in three says where the guest heard about the restaurant. */
export const SOURCE_MENTION_RATE = 1 / 3;

/**
 * How a post may say where the guest found the restaurant. Chinese posts never spell out 小红书, 大众点评 or 谷歌地图.
 * Walk-ins and "Others" have nothing to mention.
 */
const SOURCE_WORDING: Record<string, { zh: string; other: string }> = {
  RedNote: { zh: "在小🍠看到的（只写「小🍠」）", other: "saw it on RedNote" },
  Dianping: { zh: "「网上评分高」或「网上推荐」（不写平台名字）", other: "saw it recommended online" },
  "Google Maps": { zh: "「网上评分高」或「网上推荐」（不写平台名字）", other: "saw it recommended online" },
  Instagram: { zh: "「网上推荐」（不写平台名字）", other: "saw it recommended online" },
  Facebook: { zh: "「网上推荐」（不写平台名字）", other: "saw it recommended online" },
  TikTok: { zh: "「网上推荐」（不写平台名字）", other: "saw it recommended online" },
  Douyin: { zh: "「网上推荐」（不写平台名字）", other: "saw it recommended online" },
  "Friend recommendation": { zh: "朋友推荐来的", other: "a friend recommended it" },
};

/** The wording for this post, or null when it should not mention the source. */
export function pickSourceMention(source: string, language: PostLanguage, random: () => number = Math.random) {
  const wording = SOURCE_WORDING[source];
  if (!wording || random() >= SOURCE_MENTION_RATE) return null;
  return language === "zh" ? wording.zh : wording.other;
}

function includesAny(text: string, words: string[]) {
  const lower = text.toLowerCase();
  return words.some((word) => lower.includes(word.toLowerCase()));
}

/**
 * Last check after the model: the title and the first cover line name the area (or 曼谷 / 泰餐), and the body names the
 * restaurant and where it is and has an emoji. What is missing is added; the model's own sentences are not changed.
 */
export function enforcePostRules<T extends { title: string; body: string; cover: string[] }>(
  brand: BrandConfig,
  language: PostLanguage,
  post: T,
): T {
  const { titleWords, titlePrefix, nameWords, placeWords, placeLine } = brand.postRules;
  const withPlace = (line: string) => (includesAny(line, titleWords) ? line : `${titlePrefix[language]}${line}`);
  const title = withPlace(post.title || post.cover[0] || nameWords[0]);
  const [first, ...rest] = post.cover.length ? post.cover : [post.title || nameWords[0]];
  const complete =
    includesAny(post.body, nameWords) &&
    includesAny(post.body, placeWords) &&
    /\p{Extended_Pictographic}/u.test(post.body);
  return {
    ...post,
    title,
    cover: [withPlace(first), ...rest],
    body: complete ? post.body : `${post.body}\n\n${placeLine[language]}`,
  };
}
