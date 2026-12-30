import { COVER_MAIN_LIMIT, COVER_SUB_LIMIT } from "@/lib/cover/cover-length";
import { countCoverUnits } from "@/lib/cover/cover-rules";
import { headlineEvidenceLines } from "@/lib/evidence-priority";

const DISH_NAMES = [
  "河虾冬阴功汤",
  "酸甜酱炒河虾",
  "青柠蒸鲈鱼",
  "芒果糯米饭",
  "青咖喱牛肉",
  "咖喱蟹肉",
  "蒜炒虾仁",
  "菠萝炒饭",
  "炒空心菜",
  "滑蛋饭",
  "冬阴功",
  "粉红奶",
  "泰奶",
];

/** Dish-bound claims. Words in the same family are not synonyms unless listed together. */
const DISH_CLAIMS: ReadonlyArray<readonly [string, RegExp]> = [
  ["下饭", /下饭/],
  ["配料", /配料/],
  ["新鲜", /新鲜/],
  ["酸辣", /酸辣/],
  ["软糯", /软糯/],
  ["酥脆", /酥脆/],
  ["嫩", /嫩滑|很嫩|超嫩/],
  ["入味", /入味/],
  ["椰香", /椰香味?(?:是真的|真的|确实)?(?:很|特别|超)?足/],
  ["香", /香喷喷|超香|很香|特别香/],
  ["鲜", /鲜美|很鲜|超鲜/],
  ["甜", /很甜|超甜|甜甜/],
  ["辣", /很辣|超辣|辣辣/],
  ["酸", /很酸|酸酸/],
  ["正宗", /正宗/],
  ["再点", /回购|想再点|还会点/],
  ["好吃", /太好炫|好好炫|好炫|很好吃|超好吃|太好吃|好好吃|好吃/],
  ["喜欢", /喜欢/],
];

const VISIT_CLAIMS = new Set(["来店", "服务", "氛围"]);

type HeadlinePoint = { dish: string; claims: string[] };
type AlternatePrefer = "theme" | "dish" | "angle";

function plainLine(text: string) {
  return text.replace(/\p{Extended_Pictographic}/gu, "").replace(/^🇹🇭/u, "").replace(/这口/g, "").trim();
}

function dishIn(text: string) {
  return DISH_NAMES.find((name) => text.includes(name)) ?? "";
}

function sameDish(left: string, right: string) {
  return Boolean(left && right && (left === right || left.includes(right) || right.includes(left)));
}

function claimsOf(plain: string, dish: string) {
  const rest = dish ? plain.split(dish).join("") : plain;
  const claims = new Set<string>();
  for (const [id, pattern] of DISH_CLAIMS) {
    if (pattern.test(rest)) claims.add(id);
  }
  if (/朋友|介绍/.test(plain) || (/推荐/.test(rest) && !dish)) claims.add("来店");
  if (/服务|店员|热情|周到/.test(rest)) claims.add("服务");
  if (/温馨|氛围/.test(rest)) claims.add("氛围");
  return [...claims];
}

function pointOf(text: string): HeadlinePoint {
  const plain = plainLine(text);
  const dish = dishIn(plain);
  return { dish, claims: claimsOf(plain, dish) };
}

const ANGLE_FILLER = /是真的|真的|确实|非常|特别|十分|超级|很|挺|超|蛮|比较|这道|这口|这家|的/g;

/** Emoji, flags, punctuation, spacing, and degree fillers do not make a new angle. */
export function titleAngleKey(text: string) {
  return text
    .replace(/[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}\uFE0F\u200D]/gu, "")
    .replace(/[\p{P}\p{S}\s]/gu, "")
    .replace(ANGLE_FILLER, "")
    .toLowerCase();
}

export function sameTitleAngle(left: string, right: string) {
  const key = titleAngleKey(left);
  return key.length >= 2 && key === titleAngleKey(right);
}

function isThemeLine(text: string) {
  const point = pointOf(text);
  return !point.dish && point.claims.length === 0 && /商场|逛街|泰餐|这家店/.test(plainLine(text));
}

/**
 * Same dish plus the same confirmed claim. A different claim, a bare dish name,
 * or the same word on two different dishes is not a repeat.
 */
export function headlinesSharePoint(left: string, right: string) {
  if (sameTitleAngle(left, right)) return true;
  const a = pointOf(left);
  const b = pointOf(right);
  const dishesDiffer = Boolean(a.dish && b.dish && !sameDish(a.dish, b.dish));
  return a.claims.some((claim) => {
    if (!b.claims.includes(claim)) return false;
    if (VISIT_CLAIMS.has(claim)) return !dishesDiffer || claim === "来店";
    if (dishesDiffer) return false;
    if (a.dish && b.dish) return true;
    return !a.dish && !b.dish;
  });
}

/**
 * The cover's main line is a fixed search line, so the second line is the only one about this visit. When the model's
 * main line is about a dish the guest wrote about, or 配米饭吃刚刚好 is left without its dish, the second line becomes
 * what is said about that dish: the model's main line, or the guest's own point when that one is a bare label.
 */
export function coverPointAlone(cover: { title: string; subtitle: string }, note: string, guestLines: string[]) {
  const { dish } = pointOf(cover.title);
  if (!dish || dishIn(plainLine(cover.subtitle))) return cover.subtitle;
  const needsItsDish = /吃|饭|口|味|酸|辣|甜|香|嫩|脆/.test(cover.subtitle) && !/服务|店员|氛围/.test(cover.subtitle);
  if (!needsItsDish && !plainLine(note).includes(dish)) return cover.subtitle;
  const says = (line: string) => {
    const point = pointOf(line);
    return sameDish(point.dish, dish) && point.claims.length > 0;
  };
  return [cover.title, ...guestLines].find(says) ?? cover.subtitle;
}

/** Names a dish another headline already carries, and says nothing new about it. */
export function addsNoNewPoint(line: string, others: string[]) {
  const point = pointOf(line);
  if (!point.dish || point.claims.length > 0) return false;
  return others.some((other) => sameDish(pointOf(other).dish, point.dish));
}

function evidenceLines(input: { note?: string; recommendTo?: string[]; enjoyMost?: string[] }) {
  return headlineEvidenceLines(input).filter((item) => item.length >= 2);
}

function usableLine(text: string) {
  const point = pointOf(text);
  if (point.claims.includes("来店") || point.claims.includes("氛围")) return true;
  if (point.dish && point.claims.some((claim) => !VISIT_CLAIMS.has(claim))) return true;
  if (point.claims.includes("服务") && /服务|店员/.test(text)) return true;
  return isThemeLine(text);
}

function alternateRank(text: string, prefer: AlternatePrefer) {
  const point = pointOf(text);
  const theme = point.claims.includes("来店") || point.claims.includes("氛围") || isThemeLine(text);
  const dishEval = Boolean(point.dish && point.claims.some((claim) => !VISIT_CLAIMS.has(claim)));
  if (prefer === "dish") return dishEval ? 0 : theme ? 1 : 2;
  return theme ? 0 : dishEval ? 1 : 2;
}

export function keepDecoration(previous: string, next: string) {
  const flag = previous.trimStart().startsWith("🇹🇭") ? "🇹🇭" : "";
  const body = next.replace(/\p{Extended_Pictographic}/gu, "").replace(/^🇹🇭/u, "").trim();
  const emoji = previous.replace(/^🇹🇭/u, "").match(/\p{Extended_Pictographic}/u)?.[0] ?? "";
  if (!emoji || !sameDish(dishIn(plainLine(previous)), dishIn(body))) return `${flag}${body}`;
  return previous.trim().endsWith(emoji) ? `${flag}${body}${emoji}` : `${flag}${emoji}${body}`;
}

/** A room line too long for the cover, such as 店里是满满的家庭温馨感, said short with the customer's own word. */
function shortRoomLine(line: string, limit: number) {
  if (countCoverUnits(line) <= limit) return line;
  const feeling = /店里|环境|氛围|餐厅/.test(line) ? line.match(/温馨|舒服|放松|安静/)?.[0] : undefined;
  return feeling ? `店里氛围很${feeling}` : line;
}

function pickAlternate(current: string, blocked: string[], lines: string[], prefer: AlternatePrefer) {
  const used = blocked.filter(Boolean);
  // Only the cover main line asks for a theme, and it has the shorter limit.
  const limit = prefer === "theme" ? COVER_MAIN_LIMIT : COVER_SUB_LIMIT;
  return (
    lines
      .map((line) => shortRoomLine(line, limit))
      .filter((line) => countCoverUnits(line) <= limit)
      .filter((line) => usableLine(line) && plainLine(line) !== plainLine(current))
      .filter((line) => !used.some((item) => headlinesSharePoint(line, item) || plainLine(line) === plainLine(item)))
      .sort((left, right) => alternateRank(left, prefer) - alternateRank(right, prefer))[0] ?? ""
  );
}

/**
 * The cover gives way. Post titles are never rewritten here: a cover line must not
 * replace a title with a raw note fragment or strip the batch's only title emoji.
 */
export function separateOverlappingHeadlines(input: {
  titles: [string, string, string];
  coverTitle: string;
  coverSubtitle: string;
  note?: string;
  recommendTo?: string[];
  enjoyMost?: string[];
}) {
  const lines = evidenceLines(input);
  const titles: [string, string, string] = [...input.titles];
  let coverTitle = input.coverTitle;
  let coverSubtitle = input.coverSubtitle;
  let coverLocked = false;
  let subtitleLocked = false;

  if (headlinesSharePoint(coverTitle, coverSubtitle)) {
    const nextCover = pickAlternate(coverTitle, [coverSubtitle, ...titles], lines, "theme");
    if (nextCover) {
      coverTitle = keepDecoration(coverTitle, nextCover);
      coverLocked = true;
    } else {
      const nextSubtitle = pickAlternate(coverSubtitle, [coverTitle, ...titles], lines, "dish");
      if (nextSubtitle) {
        coverSubtitle = keepDecoration(coverSubtitle, nextSubtitle);
        subtitleLocked = true;
      }
    }
  }

  if (!coverLocked && headlinesSharePoint(coverTitle, titles[0])) {
    const nextCover = pickAlternate(coverTitle, [coverSubtitle, ...titles], lines, "theme");
    if (nextCover) coverTitle = keepDecoration(coverTitle, nextCover);
  }

  if (!subtitleLocked && headlinesSharePoint(coverSubtitle, titles[0])) {
    const nextSubtitle = pickAlternate(coverSubtitle, [coverTitle, ...titles], lines, "dish");
    if (nextSubtitle) coverSubtitle = keepDecoration(coverSubtitle, nextSubtitle);
  }

  return { titles, coverTitle, coverSubtitle };
}
