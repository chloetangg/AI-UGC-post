import { stripTrailingHashtagBlock } from "@/lib/hashtags";
import { DeploymentMismatchError, getDeploymentConfig } from "@/lib/deployment/config";

export const BAAN_YING_BRANCHES = [
  "Baan Ying (centralwOrld, 3rd Floor)",
  "Baan Ying (Siam Center, 2nd Floor)",
  "Baan Ying (terminal 21, 5th Floor)",
  "Baan Ying (one bangkok, 3rd Floor)",
  "Baan Ying",
] as const;

export type BaanYingBranch = (typeof BAAN_YING_BRANCHES)[number];

/** System-assigned dining location. Customers no longer select a branch. */
export const DEFAULT_BAAN_YING_BRANCH: BaanYingBranch = "Baan Ying (centralwOrld, 3rd Floor)";

export function resolveDiningBranch(branch?: string | null): BaanYingBranch {
  const deployment = getDeploymentConfig();
  const own = OFFICIAL_LOCATIONS[deployment.locationId];
  const key = branch ? branchKey(branch) : "";
  if (key && key !== own.id) {
    throw new DeploymentMismatchError(`Deployment ${deployment.deploymentId} cannot use ${key}`);
  }
  return own.surveyValue;
}

const LEGACY_BAAN_YING_BRANCHES: Record<string, BaanYingBranch> = {
  "Baan Ying (CentralWorld, 5th Floor)": "Baan Ying (centralwOrld, 3rd Floor)",
  "Baan Ying (One Bangkok)": "Baan Ying (one bangkok, 3rd Floor)",
  "Baan Ying (Siam Center)": "Baan Ying (Siam Center, 2nd Floor)",
};

export type BaanYingLocationId = "centralworld" | "siam" | "terminal21" | "onebangkok";

export type OfficialLocation = {
  id: BaanYingLocationId;
  englishName: string;
  /**
   * Explicitly provided Chinese mall name, or null if none exists.
   * null means: use the English mall name only. NEVER invent or translate one.
   */
  chineseName: string | null;
  floorEn: string;
  floorZh: string;
  officialLine: string;
  hours: string;
  hoursDisplay: string;
  surveyValue: BaanYingBranch;
};

export const OFFICIAL_LOCATIONS: Record<BaanYingLocationId, OfficialLocation> = {
  centralworld: {
    id: "centralworld",
    englishName: "centralwOrld",
    chineseName: "尚泰世界购物中心",
    floorEn: "3rd Floor",
    floorZh: "3楼",
    officialLine: "尚泰世界购物中心（centralwOrld）3楼",
    hours: "10:00–22:00",
    hoursDisplay: "10:00–22:00",
    surveyValue: "Baan Ying (centralwOrld, 3rd Floor)",
  },
  siam: {
    id: "siam",
    englishName: "Siam Center",
    // A guest may still write 暹罗中心. Posts do not: it is not in the client's list (lib/branches/registry.ts).
    chineseName: null,
    floorEn: "2nd Floor",
    floorZh: "2楼",
    officialLine: "Siam Center 2楼",
    hours: "10:30–21:00",
    hoursDisplay: "10:30–21:00",
    surveyValue: "Baan Ying (Siam Center, 2nd Floor)",
  },
  terminal21: {
    id: "terminal21",
    englishName: "terminal 21",
    chineseName: null,
    floorEn: "5th Floor",
    floorZh: "5楼",
    officialLine: "terminal 21 5楼",
    hours: "10:00–22:00",
    hoursDisplay: "10:00–22:00",
    surveyValue: "Baan Ying (terminal 21, 5th Floor)",
  },
  onebangkok: {
    id: "onebangkok",
    englishName: "one bangkok",
    chineseName: null,
    floorEn: "3rd Floor",
    floorZh: "3楼",
    officialLine: "one bangkok 3楼",
    hours:
      "Monday–Saturday 10:30–21:30; Sunday 10:30–21:00. If visit day is unknown, write 周一至周六 10:30–21:30｜周日 10:30–21:00. Do not claim the visit was on Sunday.",
    hoursDisplay: "周一至周六 10:30–21:30｜周日 10:30–21:00",
    surveyValue: "Baan Ying (one bangkok, 3rd Floor)",
  },
};

export function branchKey(branch: string): BaanYingLocationId | "" {
  const value = branch.toLowerCase();
  if (
    value.includes("centralworld") ||
    value.includes("central world") ||
    value.includes("centralwOrld".toLowerCase()) ||
    branch.includes("尚泰世界购物中心") ||
    branch.includes("尚泰世界")
  ) {
    return "centralworld";
  }
  if (value.includes("siam center") || value.includes("siamcenter") || branch.includes("暹罗中心")) {
    return "siam";
  }
  if (value.includes("one bangkok") || value.includes("onebangkok")) return "onebangkok";
  if (
    value.includes("terminal 21") ||
    value.includes("terminal21") ||
    branch.includes("终端21") ||
    branch.includes("终点21")
  ) {
    return "terminal21";
  }
  return "";
}

/**
 * STRICT Mall Chinese Name Rules.
 * Injected into AI prompts. No Chinese mall name unless explicitly provided here.
 */
export const STRICT_MALL_CHINESE_NAME_RULES = `【STRICT Mall Chinese Name Rules — NO EXCEPTIONS】

Chinese mall names MUST NOT be invented, translated, guessed, or generated.
A Chinese caption does NOT authorize translating an English mall name into Chinese.
No Chinese name provided ≠ permission to translate.

ONLY these Chinese mall names are approved (from fixed location data):
- Mall English is Centralworld or centralworld for the whole generation. Write 尚泰世界购物中心（that spelling）3楼
  The ONLY approved Chinese name is 尚泰世界购物中心. Never invent another one.
  PROHIBITED: 中央世界, 中央世界购物中心, 尚泰中央世界, 尚泰世界 (without 购物中心), 尚泰世界中心, or any other translation.

For every other mall, if no Chinese name is explicitly provided: English mall name ONLY. Do not write any Chinese mall name.

Siam Center: English only. Write Siam Center 2楼

terminal 21 MUST ALWAYS remain "terminal 21". NEVER translate, localize, or replace it.
PROHIBITED: 终端21, 终点21, terminal 21购物中心, 曼谷terminal 21购物中心, or any other invented Chinese name.
Correct: terminal 21 5楼
Incorrect: 终端21 5楼

one bangkok MUST ALWAYS remain "one bangkok". No Chinese mall name has been provided. Do not create or translate one.
Correct: one bangkok 3楼
Do not generate any Chinese translation or localized name.

If the system does not have an explicitly provided Chinese mall name: English mall name only. NEVER translate the English mall name into Chinese just because the caption is Simplified Chinese.`;

export function locationFactsForPrompt(branch?: string) {
  const key = branch ? branchKey(branch) : "";
  const current = key ? OFFICIAL_LOCATIONS[key] : null;
  if (!current) {
    return {
      chineseNameRules: "Use only the current branch's official mall name. Do not invent a Chinese mall name.",
      branchRules: "No branch was resolved. Do not invent a mall, floor, or hours.",
      hours: "Do not invent hours.",
      examples: "",
    };
  }
  const chinese = current.chineseName
    ? `Approved Chinese name: ${current.chineseName}. Write ${current.officialLine}.`
    : `No Chinese mall name. Write ${current.officialLine}. Do not translate the English name.`;
  return {
    chineseNameRules: `Chinese mall names MUST NOT be invented. ${chinese} Do not mention any other mall.`,
    branchRules: `- This branch only: ${current.officialLine}. Floor: ${current.floorZh} / ${current.floorEn}. ${chinese}`,
    hours: `- ${current.officialLine}: ${current.hoursDisplay}. Do not use another branch's hours.`,
    examples: `📍 ${current.officialLine}`,
  };
}

export function verifiedHoursForBranch(branch: string) {
  const key = branchKey(branch);
  return key ? OFFICIAL_LOCATIONS[key].hours : "";
}

export function officialLocationLine(branch: string) {
  const key = branchKey(branch);
  return key ? OFFICIAL_LOCATIONS[key].officialLine : "";
}

/** Hours a post may show. One Bangkok posts never show hours, by the store's request. */
export function captionHoursForBranch(branch: string) {
  const key = branchKey(branch);
  if (key === "onebangkok") return "";
  return key ? OFFICIAL_LOCATIONS[key].hoursDisplay : "";
}

export const LOCATION_TIME_FORMAT_IDS = ["A", "B", "C", "D", "E", "F"] as const;
export type LocationTimeFormatId = (typeof LOCATION_TIME_FORMAT_IDS)[number];

/** Internal A–F = Version 1–6. Do not invent a 7th template. */
export const LOCATION_TIME_VERSION: Record<LocationTimeFormatId, 1 | 2 | 3 | 4 | 5 | 6> = {
  A: 1,
  B: 2,
  C: 3,
  D: 4,
  E: 5,
  F: 6,
};

/** Version 2 / 5 require official hours. Version 1 / 6 may omit hours. Version 3 / 4 never output hours. */
export const FORMATS_NEEDING_HOURS: readonly LocationTimeFormatId[] = ["B", "E"];
export const FORMATS_SHOWING_HOURS: readonly LocationTimeFormatId[] = ["A", "B", "E", "F"];

const FORBIDDEN_LOCATION_REWRITES = [
  "CentralWorld",
  "Centralworld",
  "Central World",
  "CENTRALWORLD",
  "中央世界",
  "尚泰中央世界",
  "尚泰世界中心",
  "终端21",
  "终点21",
  "Terminal 21",
  "terminal 21 Bangkok",
  "One Bangkok",
  "one bangkok 曼谷",
] as const;

const INVENTED_CENTRALWORLD_ZH = [
  "尚泰中央世界购物中心",
  "中央世界购物中心",
  "中环世界购物中心",
  "尚泰中央世界",
  "中央世界广场",
  "尚泰世界中心",
  "中环世界",
  "中央世界",
] as const;

/** Replace invented Chinese names for centralwOrld with 尚泰世界购物中心. */
export function sanitizeOfficialMallNames(text: string) {
  if (!text) return text;
  const official = OFFICIAL_LOCATIONS.centralworld.chineseName;
  if (!official) return text;
  let next = text;
  const invented = [...INVENTED_CENTRALWORLD_ZH].sort((a, b) => b.length - a.length);
  for (const name of invented) {
    next = next.split(name).join(official);
  }
  next = next.replace(/尚泰世界(?!购物中心)/g, official);
  return next;
}

export const LOCATION_PLACEMENTS = ["standalone", "inline"] as const;
export type LocationPlacement = (typeof LOCATION_PLACEMENTS)[number];

export const INLINE_LOCATION_STYLES = ["location", "location-hours"] as const;
export type InlineLocationStyle = (typeof INLINE_LOCATION_STYLES)[number];

export const INLINE_LOCATION_SLOTS = ["opening", "later"] as const;
export type InlineLocationSlot = (typeof INLINE_LOCATION_SLOTS)[number];

export type LocationTimePlan = {
  placement: LocationPlacement;
  format: LocationTimeFormatId | "";
  inlineStyle: InlineLocationStyle | "";
  inlineSlot: InlineLocationSlot | "";
};

export const LOCATION_TIME_FORMAT_POOL = `【Location & Time — 6 LOCKED TEMPLATES — STANDALONE ONLY】

These 6 templates are for standalone Location & Time. The system appends one after the caption in standalone mode.
Do NOT invent a 7th format. Do NOT rewrite the 6 template sentences.
Official 地点 / 时间 facts never change. Version only changes presentation.

Version 1
📍 地点
⏰ 时间

Version 2
就在 📍 地点，营业时间是 ⏰ 时间

Version 3 — location only, even when hours exist
这家分店就在📍 地点

Version 4 — location only, even when hours exist
喜欢泰餐的快来📍 地点 试试吧！

Version 5
赶紧码住📍 地点， ⏰ 时间， 下次来曼谷直接冲！

Version 6
Baan Ying
📍 地点
⏰ 时间

If official hours are missing: Version 1 and 6 omit ⏰; Version 2 and 5 cannot be used; Version 3 and 4 are allowed.
Never invent hours. Never change this branch's mall spelling, floor, or official hours.`;

export function isLocationTimeFormatId(value: unknown): value is LocationTimeFormatId {
  return LOCATION_TIME_FORMAT_IDS.includes(value as LocationTimeFormatId);
}

export function isLocationTimeSection(section: string) {
  return classifyLocationTimeSection(section) !== "";
}

function classifyLocationTimeSection(section: string): LocationTimeFormatId | "" {
  const text = section.trim();
  if (!text) return "";
  if (/^赶紧码住📍/.test(text)) return "E";
  if (/^喜欢泰餐的快来📍/.test(text)) return "D";
  if (/^这家分店就在📍/.test(text)) return "C";
  if (/^就在\s*📍/.test(text) && /营业时间/.test(text)) return "B";
  const lines = text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
  if (/^baan ?ying$/i.test(lines[0] ?? "") && lines.some((line) => line.startsWith("📍"))) return "F";
  if (lines[0]?.startsWith("📍") && lines.some((line) => line.startsWith("⏰"))) return "A";
  if (lines.length === 1 && lines[0]?.startsWith("📍")) return "A";
  return "";
}

const TRAILING_LOCATION_PATTERNS = [
  /\n*赶紧码住📍[^\n]+，\s*⏰[^\n]+，\s*下次来曼谷直接冲！\s*$/u,
  /\n*喜欢泰餐的快来📍[^\n]+试试吧！\s*$/u,
  /\n*这家分店就在📍[^\n]+\s*$/u,
  /\n*就在\s*📍[^\n]+，营业时间是\s*⏰[^\n]+\s*$/u,
  /\n*Baan ?Ying\n+\s*📍[^\n]+\n+\s*⏰[^\n]+\s*$/iu,
  /\n*Baan ?Ying\n+\s*📍[^\n]+\s*$/iu,
  /\n*📍[^\n]+\n+\s*⏰[^\n]+\s*$/u,
  /\n*📍[^\n]+\s*$/u,
];

function peelTrailingLocationTime(caption: string) {
  let text = stripTrailingHashtagBlock(caption).trimEnd();
  for (let i = 0; i < 4; i += 1) {
    const matched = TRAILING_LOCATION_PATTERNS.find((pattern) => pattern.test(text));
    if (!matched) break;
    text = text.replace(matched, "").trimEnd();
  }
  const parts = text.split(/\n\s*\n/);
  if (parts.length >= 2 && isLocationTimeSection(parts[parts.length - 1] ?? "")) {
    return parts.slice(0, -1).join("\n\n").trim();
  }
  return text.trim();
}

export function stripGeneratedLocationTime(caption: string) {
  return peelTrailingLocationTime(caption);
}

export function detectLocationTimeFormat(caption: string): LocationTimeFormatId | "" {
  const withoutHashtags = stripTrailingHashtagBlock(caption).trimEnd();
  const parts = withoutHashtags.split(/\n\s*\n/);
  return classifyLocationTimeSection(parts[parts.length - 1] ?? "");
}

function allowedLocationTimeFormats(hasHours: boolean) {
  return LOCATION_TIME_FORMAT_IDS.filter((id) => hasHours || !FORMATS_NEEDING_HOURS.includes(id));
}

export function pickNextLocationTimeFormat(
  previous: LocationTimeFormatId | "" = "",
  recent: LocationTimeFormatId[] = [],
  hasHours = true,
): LocationTimeFormatId {
  const allowed = allowedLocationTimeFormats(hasHours);
  const notPrevious =
    previous && isLocationTimeFormatId(previous) ? allowed.filter((id) => id !== previous) : allowed;
  const pool = notPrevious.length > 0 ? notPrevious : allowed;
  const unused = pool.filter((id) => !recent.includes(id));
  const prefer = unused.length > 0 ? unused : pool;
  return prefer[Math.floor(Math.random() * prefer.length)] ?? "C";
}

export function captionLocationLine(branch: string) {
  return officialLocationLine(branch) || "Baan Ying";
}

export function resolveLocationTimeFormat(
  format: LocationTimeFormatId | "" | undefined,
  hasHours: boolean,
  previous: LocationTimeFormatId | "" = "",
  recent: LocationTimeFormatId[] = [],
): LocationTimeFormatId {
  const allowed = allowedLocationTimeFormats(hasHours);
  if (
    format &&
    isLocationTimeFormatId(format) &&
    allowed.includes(format) &&
    format !== previous
  ) {
    return format;
  }
  return pickNextLocationTimeFormat(previous, recent, hasHours);
}

export function renderLocationTimeSection(
  format: LocationTimeFormatId,
  locationLine: string,
  hoursDisplay: string,
): string {
  switch (format) {
    case "A":
      return hoursDisplay ? `📍 ${locationLine}\n⏰ ${hoursDisplay}` : `📍 ${locationLine}`;
    case "B":
      return hoursDisplay
        ? `就在 📍 ${locationLine}，营业时间是 ⏰ ${hoursDisplay}`
        : renderLocationTimeSection("C", locationLine, "");
    case "C":
      return `这家分店就在📍 ${locationLine}`;
    case "D":
      return `喜欢泰餐的快来📍 ${locationLine} 试试吧！`;
    case "E":
      return hoursDisplay
        ? `赶紧码住📍 ${locationLine}， ⏰ ${hoursDisplay}， 下次来曼谷直接冲！`
        : renderLocationTimeSection("C", locationLine, "");
    case "F":
      return hoursDisplay
        ? `Baan Ying\n📍 ${locationLine}\n⏰ ${hoursDisplay}`
        : `Baan Ying\n📍 ${locationLine}`;
  }
}

function formatShowsHours(format: LocationTimeFormatId, hoursDisplay: string) {
  return Boolean(hoursDisplay) && FORMATS_SHOWING_HOURS.includes(format);
}

export function locationTimePassesSelfCheck(
  caption: string,
  branch: string,
  previous: LocationTimeFormatId | "" = "",
  expectedFormat?: LocationTimeFormatId,
) {
  const locationLine = captionLocationLine(branch);
  const hoursDisplay = captionHoursForBranch(branch);
  const detected = detectLocationTimeFormat(caption);
  if (!detected) return false;
  if (expectedFormat && detected !== expectedFormat) return false;
  if (previous && detected === previous) return false;
  if (!hoursDisplay && FORMATS_NEEDING_HOURS.includes(detected)) return false;

  const section = renderLocationTimeSection(detected, locationLine, hoursDisplay);
  if (!caption.trimEnd().endsWith(section)) return false;
  if (!section.includes(locationLine)) return false;
  if (FORBIDDEN_LOCATION_REWRITES.some((item) => section.includes(item))) return false;
  if (/#/.test(section)) return false;

  if (formatShowsHours(detected, hoursDisplay) && !section.includes(`⏰ ${hoursDisplay}`)) return false;
  if ((detected === "C" || detected === "D") && /⏰/.test(section)) return false;
  if (!hoursDisplay && /⏰/.test(section)) return false;

  const key = branchKey(branch);
  if (key === "centralworld" && !section.includes("centralwOrld")) return false;
  if (key === "siam" && !section.includes("Siam Center")) return false;
  if (key === "terminal21" && !section.includes("terminal 21")) return false;
  if (key === "onebangkok" && !section.includes("one bangkok")) return false;
  if (key === "onebangkok" && /⏰|\d{1,2}:\d{2}/.test(section)) return false;
  return true;
}

export function attachOfficialLocationTime(
  caption: string,
  branch: string,
  format: LocationTimeFormatId | "" | undefined = "",
  previous: LocationTimeFormatId | "" = "",
  recent: LocationTimeFormatId[] = [],
) {
  const story = sanitizeOfficialMallNames(stripGeneratedLocationTime(caption)).trim();
  const locationLine = captionLocationLine(branch);
  const hoursDisplay = captionHoursForBranch(branch);
  const hasHours = Boolean(hoursDisplay);

  const build = (id: LocationTimeFormatId) => {
    const section = renderLocationTimeSection(id, locationLine, hoursDisplay);
    return {
      caption: story ? `${story}\n\n${section}` : section,
      format: id,
      placement: "standalone" as const,
    };
  };

  let resolved = resolveLocationTimeFormat(format, hasHours, previous, recent);
  let result = build(resolved);
  if (!locationTimePassesSelfCheck(result.caption, branch, previous, resolved)) {
    resolved = pickNextLocationTimeFormat(previous, recent, hasHours);
    result = build(resolved);
  }
  return result;
}

export function isLocationPlacement(value: unknown): value is LocationPlacement {
  return LOCATION_PLACEMENTS.includes(value as LocationPlacement);
}

export function isInlineLocationStyle(value: unknown): value is InlineLocationStyle {
  return INLINE_LOCATION_STYLES.includes(value as InlineLocationStyle);
}

export function isInlineLocationSlot(value: unknown): value is InlineLocationSlot {
  return INLINE_LOCATION_SLOTS.includes(value as InlineLocationSlot);
}

export function officialLocationForBranch(branch: string) {
  const key = branchKey(resolveDiningBranch(branch));
  return key ? OFFICIAL_LOCATIONS[key] : null;
}

export function pickNextLocationPlacement(previous: LocationPlacement | "" = ""): LocationPlacement {
  if (previous === "standalone") return "inline";
  if (previous === "inline") return "standalone";
  return Math.random() < 0.5 ? "standalone" : "inline";
}

export function resolveLocationPlacement(
  requested?: LocationPlacement | "",
  previous: LocationPlacement | "" = "",
): LocationPlacement {
  if (isLocationPlacement(requested) && requested !== previous) return requested;
  return pickNextLocationPlacement(previous);
}

export function detectLocationPlacement(caption: string, branch: string): LocationPlacement | "" {
  if (detectLocationTimeFormat(caption)) return "standalone";
  if (captionMentionsRestaurantName(caption) || captionMentionsOfficialLocation(caption, branch)) {
    return "inline";
  }
  return "";
}

export const OFFICIAL_RESTAURANT_NAME = "Baan Ying";

export function captionMentionsRestaurantName(caption: string) {
  return /Baan\s*Ying/i.test(stripGeneratedLocationTime(caption));
}

export function normalizeRestaurantNameCasing(text: string) {
  return text.replace(/baan\s*ying/gi, OFFICIAL_RESTAURANT_NAME);
}

export function captionMentionsOfficialLocation(caption: string, branch: string) {
  const story = stripGeneratedLocationTime(caption);
  const location = officialLocationForBranch(branch);
  if (!location) return captionMentionsRestaurantName(story);
  return (
    story.includes(location.englishName) ||
    Boolean(location.chineseName && story.includes(location.chineseName)) ||
    story.includes(location.officialLine)
  );
}

const GENERIC_RESTAURANT_RE = [
  /一家泰式餐厅/,
  /一家泰餐馆/,
  /一家泰餐厅/,
  /这家泰餐餐厅/,
  /这家泰式餐厅/,
  /这家泰餐馆/,
  /这家泰餐厅/,
  /这家泰餐(?!厅|馆)/,
  /这家餐厅/,
];

const MEAL_TO_RESTAURANT_RE: Array<[RegExp, string]> = [
  [/来吃泰餐/, `来${OFFICIAL_RESTAURANT_NAME}吃泰餐`],
  [/去吃泰餐/, `去${OFFICIAL_RESTAURANT_NAME}吃泰餐`],
  [/来吃饭/, `来${OFFICIAL_RESTAURANT_NAME}吃饭`],
  [/去吃饭/, `去${OFFICIAL_RESTAURANT_NAME}吃饭`],
  [/来试试这家/, `来试试${OFFICIAL_RESTAURANT_NAME}`],
  [/发现这家/, `发现${OFFICIAL_RESTAURANT_NAME}`],
];

function replaceFirst(text: string, pattern: RegExp, value: string) {
  return text.replace(pattern, value);
}

const LOCATION_DISH =
  /芒果糯米饭|蒜炒虾仁|咖喱蟹肉|青咖喱牛肉|菠萝炒饭|滑蛋饭|河虾冬阴功汤|冬阴功|青柠蒸鲈鱼|炒空心菜|酸甜酱炒河虾|粉红奶|泰奶/;
const LOCATION_EXPERIENCE = /老板|服务|店员|氛围|环境|温馨|家庭|好吃|好喝|满意|舒服|放松|合口味|喜欢/;

function mallPattern(location: ReturnType<typeof officialLocationForBranch>) {
  if (!location || location.id === "centralworld") {
    return /central\s*world|尚泰世界购物中心/i;
  }
  const parts = [location.englishName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/ /g, "\\s*")];
  if (location.chineseName) parts.push(location.chineseName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  return new RegExp(parts.join("|"), "i");
}

function splitLocationClauses(sentence: string) {
  return sentence
    .replace(/[。！？!?]+$/g, "")
    .split(/[，,]/)
    .map((clause) => clause.trim())
    .filter(Boolean);
}

function finishLocationSentence(text: string) {
  const trimmed = text.trim().replace(/[，、]+$/g, "").replace(/\s{2,}/g, " ");
  if (!trimmed) return "";
  if (/[。！？!?]$/.test(trimmed) || /\p{Extended_Pictographic}\uFE0F?$/u.test(trimmed)) return trimmed;
  return `${trimmed}。`;
}

function hasSentenceBoundary(text: string) {
  const trimmed = text.trimEnd();
  return /[。！？!?]$/.test(trimmed) || /\p{Extended_Pictographic}\uFE0F?$/u.test(trimmed);
}

/** Sentences split from separate lines still need a boundary before they are joined. */
function joinSentencePieces(pieces: string[]) {
  return pieces.filter(Boolean).reduce((joined, piece) => {
    if (!joined) return piece;
    if (hasSentenceBoundary(joined)) return `${joined}${piece}`;
    return `${joined.replace(/[，,]\s*$/u, "")}。${piece}`;
  }, "");
}

function mentionsRestaurantName(text: string) {
  return /baan\s*ying/i.test(text);
}

/** A clause that only restates where this meal happened. Experience and dishes are not location facts. */
function isPureLocationClause(clause: string, mallRe: RegExp) {
  if (LOCATION_DISH.test(clause) || LOCATION_EXPERIENCE.test(clause)) return false;
  if (/\d{1,2}:\d{2}\s*[–\-到至]\s*\d{1,2}:\d{2}|10点到22点|营业时间/.test(clause)) return true;
  if (mallRe.test(clause) || mentionsRestaurantName(clause)) return true;
  if (/来吃饭|去吃饭|吃一顿饭|吃了一顿/.test(clause)) return true;
  if (/刚好在|刚好来|想吃泰餐|吃泰餐[^。]{0,8}方便|来吃[^。]{0,6}方便/.test(clause)) return true;
  return /这家店|这家餐厅|这家分店|这家泰餐|位于|位置很方便|位置很好找|很好找|在商场|商场里|商场内|商场里面|购物商场|来到这家|这里就在|想吃泰餐的时候|吃泰餐很方便|吃饭也很方便|用餐很方便|来吃很方便|吃起来很方便|逛街的时候|又回到|继续逛|分店位于/.test(
    clause,
  );
}

function stripLocationWords(clause: string, mallRe: RegExp) {
  return clause
    .replace(/尚泰世界购物中心（[^）]*）/g, "")
    .replace(new RegExp(mallRe.source, "gi"), "")
    .replace(/baan\s*ying/gi, "")
    .replace(/这家店就在|这家分店就在|这家店位于|位于这里|就在这里|这家店的位置很方便/g, "")
    .replace(/这家(?:泰式|泰餐)?(?:餐厅|餐馆|分店|店)/g, "")
    .replace(/[0-9０-９]+楼/g, "")
    .replace(/^(?:刚好)?(?:在|来到|去了|选择了|选了)?/g, "")
    .replace(/^[的了，,\s]+/g, "")
    .replace(/[的了，,\s]+$/g, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

function hasLocationSubstance(text: string) {
  const plain = text.replace(/[\s。！？!?，,、的了在和与]/g, "");
  return /[\u4e00-\u9fff]{2,}/.test(plain);
}

function collapseRepeatedMall(sentence: string, mallRe: RegExp) {
  let seen = false;
  return sentence.replace(new RegExp(mallRe.source, "gi"), (match) => {
    if (!seen) {
      seen = true;
      return match;
    }
    return "";
  });
}

function collapseRepeatedRestaurant(sentence: string) {
  let seen = false;
  return sentence.replace(/baan\s*ying/gi, (match) => {
    if (!seen) {
      seen = true;
      return match;
    }
    return "";
  });
}

function tidyLocationSentence(sentence: string, mallName: string, mallRe: RegExp, chineseName: string | null) {
  let next = collapseRepeatedRestaurant(collapseRepeatedMall(sentence, mallRe));
  if (chineseName && mallRe.test(next)) next = next.replace(new RegExp(chineseName, "g"), "");
  next = next
    .replace(/来\s*的/g, "刚好来")
    .replace(/的{2,}/g, "的")
    .replace(/[，,]\s*[，,]/g, "，")
    .replace(/\s{2,}/g, " ")
    .replace(/^[，,\s]+/g, "")
    .replace(/[，,\s]+$/g, "");
  return finishLocationSentence(next);
}

function attachRestaurantOnce(sentence: string) {
  if (mentionsRestaurantName(sentence)) return sentence;
  if (/吃一顿/.test(sentence)) return sentence.replace(/吃一顿/, `${OFFICIAL_RESTAURANT_NAME}吃一顿`);
  if (/来吃饭/.test(sentence)) return sentence.replace(/来吃饭/, `来${OFFICIAL_RESTAURANT_NAME}吃饭`);
  if (/去吃饭/.test(sentence)) return sentence.replace(/去吃饭/, `去${OFFICIAL_RESTAURANT_NAME}吃饭`);
  const body = sentence.replace(/[。！？!?]+$/u, "");
  if (/逛完|逛街|逛了|购物/.test(sentence)) return `${body}，来了${OFFICIAL_RESTAURANT_NAME}`;
  if (/central\s*world|siam\s*center|terminal\s*21|one\s*bangkok|尚泰世界购物中心|暹罗中心/i.test(sentence)) {
    return sentence.replace(
      /central\s*world|siam\s*center|terminal\s*21|one\s*bangkok|尚泰世界购物中心|暹罗中心/i,
      (match) => `${match}的${OFFICIAL_RESTAURANT_NAME}`,
    );
  }
  if (/约上|过来|提过|推荐|朋友|同事|老婆|家人|喜欢|好吃/.test(sentence)) return sentence;
  return `${body}，来了${OFFICIAL_RESTAURANT_NAME}`;
}

function attachMallOnce(sentence: string, mallName: string, mallRe: RegExp) {
  if (!mallName || mallRe.test(sentence)) return sentence;
  if (/逛完/.test(sentence)) return sentence.replace(/逛完/, `逛完${mallName}`);
  if (/逛街/.test(sentence)) return sentence.replace(/逛街/, `在${mallName}逛街`);
  if (mentionsRestaurantName(sentence)) {
    return sentence.replace(/baan\s*ying/i, `${mallName}的${OFFICIAL_RESTAURANT_NAME}`);
  }
  const body = sentence.replace(/[。！？!?]+$/u, "");
  return `在${mallName}，${body}`;
}

function splitCaptionParagraphs(caption: string) {
  return caption
    .split(/\n\s*\n/)
    .map((block) =>
      block
        .split(/\n+/)
        .flatMap((line) => line.split(/(?<=[。！？!?])/u))
        .map((sentence) => sentence.trim())
        .filter(Boolean)
        .reduce<string[]>((group, sentence) => {
          const previous = group.at(-1);
          if (previous && /^[\p{Extended_Pictographic}\uFE0F]+$/u.test(sentence)) {
            group[group.length - 1] = `${previous}${sentence}`;
            return group;
          }
          if (sentence.replace(/[。！？!?\s]/g, "").length < 1) return group;
          group.push(sentence);
          return group;
        }, []),
    )
    .filter((group) => group.length > 0);
}

/**
 * What a clause still says once the place and generic arrival words are gone.
 * An address, floor, hours, or "came here to eat" leaves nothing. Convenience, shopping, or a feeling remains.
 */
function experienceBeyondPlace(clause: string, mallRe: RegExp) {
  return stripLocationWords(clause, mallRe)
    .replace(/\d{1,2}:\d{2}\s*[–\-到至]\s*\d{1,2}:\d{2}|10点到22点|营业时间(?:是|为)?/g, "")
    .replace(/位于|就在|这里|里面|商场里?|购物中心|分店|刚好|来到|过来|吃一顿饭?|吃了一顿饭?|吃饭|用餐|一顿|泰餐|[来去到在了的也很就是]/g, "")
    .replace(/[\s。！？!?，,、]/g, "");
}

/** Drop the place only when it was a leading phrase. Otherwise the clause keeps its own words. */
function withoutLeadingPlace(clause: string, mallRe: RegExp) {
  const stripped = stripLocationWords(clause, mallRe);
  return stripped && clause.endsWith(stripped) ? stripped : clause;
}

function stripLaterLocationSentence(sentence: string, mallRe: RegExp) {
  const kept = splitLocationClauses(sentence).flatMap((clause) => {
    if (/朋友|同事|听说|约上|终于|之前提过|推荐/.test(clause)) {
      const next = mallRe.test(clause) || mentionsRestaurantName(clause) ? stripLocationWords(clause, mallRe) : clause;
      return hasLocationSubstance(next) ? [next] : [];
    }
    if (isPureLocationClause(clause, mallRe)) {
      return experienceBeyondPlace(clause, mallRe).length >= 2 ? [withoutLeadingPlace(clause, mallRe)] : [];
    }
    if (/喜欢/.test(clause)) return hasLocationSubstance(clause) ? [clause] : [];
    const next =
      mallRe.test(clause) ||
      mentionsRestaurantName(clause) ||
      /这家店|这家餐厅|这家分店|这家泰餐|商场|位于|[0-9０-９]+楼/.test(clause)
        ? withoutLeadingPlace(clause, mallRe)
        : clause;
    return hasLocationSubstance(next) ? [next] : [];
  });
  return finishLocationSentence(kept.join("，"));
}

/** "在centralwOrld的Baan Ying。" is a repeated opener. A sentence that also tells the visit is not. */
function isBareStoreOpener(sentence: string, mallRe: RegExp) {
  if (!mallRe.test(sentence) && !mentionsRestaurantName(sentence)) return false;
  const rest = sentence
    .replace(/[。！？!?\s]/g, "")
    .replace(new RegExp(mallRe.source, "gi"), "")
    .replace(/baan\s*ying/gi, "")
    .replace(/[在的里]/g, "");
  return rest.length === 0;
}

/**
 * Inline captions may express "where I ate" once.
 * Later mall names, restaurant names, and paraphrases of the same place are removed.
 * Dishes, service, and the room stay, without the place name attached again.
 */
export function lockInlineLocationFact(caption: string, branch: string) {
  const location = officialLocationForBranch(branch);
  const mallName = location?.englishName ?? "";
  const mallRe = mallPattern(location);
  const source = scrubForeignBranchFacts(caption, branch).trim();
  if (!source) return source;

  let normalized = source;
  for (const pattern of GENERIC_RESTAURANT_RE) {
    if (pattern.test(normalized)) {
      normalized = normalized.replace(pattern, OFFICIAL_RESTAURANT_NAME);
      break;
    }
  }

  const paragraphs = splitCaptionParagraphs(normalized);
  const flat = paragraphs.flatMap((group, paragraph) => group.map((text) => ({ text, paragraph })));
  if (flat.length === 0) return source;

  const alreadyNamesStore = flat.some(
    (item) => (mallRe.test(item.text) || mentionsRestaurantName(item.text)) && !isBareStoreOpener(item.text, mallRe),
  );
  if (alreadyNamesStore) {
    const kept = new Map<number, string[]>();
    for (const item of flat) {
      if (isBareStoreOpener(item.text, mallRe)) continue;
      const group = kept.get(item.paragraph) ?? [];
      group.push(item.text);
      kept.set(item.paragraph, group);
    }
    return [...kept.entries()]
      .sort((left, right) => left[0] - right[0])
      .map(([, sentences]) => joinSentencePieces(sentences))
      .filter((block) => block.replace(/[。！？!?\s]/g, "").length >= 1)
      .join("\n\n");
  }

  const mallAt = flat.findIndex((item) => mallRe.test(item.text));
  const restaurantAt = flat.findIndex((item) => mentionsRestaurantName(item.text));
  const relationAt = flat.findIndex((item) =>
    splitLocationClauses(item.text).some((clause) => isPureLocationClause(clause, mallRe)),
  );
  const anchor =
    mallAt >= 0 && restaurantAt >= 0
      ? Math.min(mallAt, restaurantAt)
      : mallAt >= 0
        ? mallAt
        : restaurantAt >= 0
          ? restaurantAt
          : relationAt;

  const donor =
    anchor >= 0 && !mentionsRestaurantName(flat[anchor]?.text ?? "")
      ? flat
          .filter((_, index) => index !== anchor)
          .flatMap((item) => splitLocationClauses(item.text))
          .find((clause) => mentionsRestaurantName(clause) && isPureLocationClause(clause, mallRe)) ?? ""
      : "";

  let place = "";
  const extras: string[] = [];
  const firstText = flat[0]?.text ?? "";
  const firstIsMeal =
    LOCATION_DISH.test(firstText) || LOCATION_EXPERIENCE.test(firstText);
  if (anchor < 0) {
    // A dish line is not a place to hang the store. The standalone block carries the address.
    if (firstText && !firstIsMeal) {
      const embedded = attachMallOnce(attachRestaurantOnce(firstText), mallName, mallRe);
      const tidy = tidyLocationSentence(embedded, mallName, mallRe, location?.chineseName ?? null);
      place = isBareStoreOpener(tidy, mallRe) ? "" : tidy;
    }
  } else {
    const clauses = splitLocationClauses(flat[anchor].text);
    const placeClauses: string[] = [];
    for (const clause of clauses) {
      if (isPureLocationClause(clause, mallRe)) {
        placeClauses.push(clause);
        continue;
      }
      const rest =
        mallRe.test(clause) || mentionsRestaurantName(clause) ? stripLocationWords(clause, mallRe) : clause;
      if (hasLocationSubstance(rest)) extras.push(rest);
    }
    let placeText = placeClauses.join("，");
    if (donor && !mentionsRestaurantName(placeText)) {
      placeText = placeText ? `${placeText}，${donor}` : donor;
    }
    if (!placeText) {
      const story = extras.splice(0, extras.length).join("，");
      placeText = story
        ? attachMallOnce(attachRestaurantOnce(story), mallName, mallRe)
        : mallName
          ? `这次在${mallName}的${OFFICIAL_RESTAURANT_NAME}吃了一顿饭`
          : `这次来${OFFICIAL_RESTAURANT_NAME}吃了一顿饭`;
    } else {
      placeText = attachRestaurantOnce(placeText);
      placeText = attachMallOnce(placeText, mallName, mallRe);
    }
    place = tidyLocationSentence(placeText, mallName, mallRe, location?.chineseName ?? null);
  }

  const kept = new Map<number, string[]>();
  flat.forEach((item, index) => {
    if (index === anchor || (anchor < 0 && index === 0 && !firstIsMeal)) {
      if (extras.length > 0) {
        const group = kept.get(item.paragraph) ?? [];
        group.push(finishLocationSentence(extras.join("，")));
        kept.set(item.paragraph, group);
      }
      return;
    }
    const next = stripLaterLocationSentence(item.text, mallRe);
    if (!next) return;
    const group = kept.get(item.paragraph) ?? [];
    group.push(next);
    kept.set(item.paragraph, group);
  });

  const body = [...kept.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([, sentences]) => joinSentencePieces(sentences))
    .filter((block) => block.replace(/[。！？!?\s]/g, "").length >= 1)
    .filter((block) => !isBareRestaurantName(block));

  const hours = source.match(/\d{1,2}:\d{2}\s*[–\-到至]\s*\d{1,2}:\d{2}|10点到22点/)?.[0] ?? "";
  if (hours && place && !place.includes(hours)) {
    place = finishLocationSentence(`${place.replace(/[。！？!?]+$/u, "")}，营业时间是${hours}`);
  }

  return joinPlaceWithArrival([place, ...body].filter(Boolean));
}

function sentencePieces(block: string) {
  return block
    .split(/(?<=[。！？!?])/u)
    .map((sentence) => sentence.trim())
    .filter(Boolean);
}

function isArrivalFollowUp(block: string) {
  const sentences = sentencePieces(block);
  return (
    sentences.length > 0 &&
    sentences.every(
      (sentence) =>
        /朋友|同事|听说|约上|终于|之前提过|推荐/.test(sentence) &&
        !/炒饭|冬阴功|鲈鱼|芒果|咖喱|虾仁|空心菜|服务/.test(sentence),
    )
  );
}

/** The place sentence and a following "finally came" line are one arrival, not two topics. */
function joinPlaceWithArrival(blocks: string[]) {
  if (blocks.length < 2 || !isArrivalFollowUp(blocks[1])) return blocks.join("\n\n");
  if (sentencePieces(blocks[0]).length + sentencePieces(blocks[1]).length > 3) return blocks.join("\n\n");
  return [joinSentencePieces([blocks[0], blocks[1]]), ...blocks.slice(2)].join("\n\n");
}

/** Inline captions need the mall and Baan Ying together, once. */
export function ensureInlineLocationPair(caption: string, branch: string) {
  return lockInlineLocationFact(caption, branch);
}

/** Standalone stories leave the place to the system Location & Time block. */
export function stripStandaloneLocationFacts(caption: string, branch: string) {
  const mallRe = mallPattern(officialLocationForBranch(branch));
  const cleaned = scrubForeignBranchFacts(caption, branch)
    .replace(/📍[^\n]*/g, "")
    .replace(/⏰[^\n]*/g, "")
    .trim();
  if (!cleaned) return "";
  return splitCaptionParagraphs(cleaned)
    .map((sentences) =>
      sentences
        .map((sentence) => stripLaterLocationSentence(sentence, mallRe))
        .filter(Boolean)
        .join(""),
    )
    .filter((block) => block.replace(/[。！？!?\s]/g, "").length >= 1)
    .filter((block) => !isBareRestaurantName(block))
    .join("\n\n");
}

function isBareRestaurantName(block: string) {
  return /^baan\s*ying$/i.test(block.replace(/[。！？!?\s]/g, ""));
}

/** Keep restaurant identity in the caption body without a fixed address dump. */
export function ensureCaptionRestaurantName(caption: string, branch: string) {
  const story = normalizeRestaurantNameCasing(caption).trim();
  if (!story) return story;
  if (captionMentionsRestaurantName(story)) return story;

  for (const pattern of GENERIC_RESTAURANT_RE) {
    if (pattern.test(story)) {
      return replaceFirst(story, pattern, OFFICIAL_RESTAURANT_NAME);
    }
  }

  const location = officialLocationForBranch(branch);
  const floorZh = location?.floorZh ?? "";
  if (floorZh && story.includes(floorZh) && !story.includes(`${floorZh}的${OFFICIAL_RESTAURANT_NAME}`)) {
    return story.replace(floorZh, `${floorZh}的${OFFICIAL_RESTAURANT_NAME}`);
  }

  for (const [pattern, value] of MEAL_TO_RESTAURANT_RE) {
    if (pattern.test(story)) return replaceFirst(story, pattern, value);
  }

  const mentionsMall = Boolean(
    location &&
      (story.includes(location.englishName) ||
        Boolean(location.chineseName && story.includes(location.chineseName))),
  );
  if (mentionsMall && /(逛到肚子饿|逛了一圈|逛完|逛街)/.test(story)) {
    const floorPrefix = floorZh ? `${floorZh}的` : "";
    return story.replace(/(逛到肚子饿|逛了一圈|逛完|逛街)/, `$1，去了${floorPrefix}${OFFICIAL_RESTAURANT_NAME}`);
  }

  const opener = floorZh
    ? `这次去了${floorZh}的${OFFICIAL_RESTAURANT_NAME}`
    : `这次去了${OFFICIAL_RESTAURANT_NAME}`;
  return `${opener}。${story}`;
}

export function planLocationTime(input: {
  branch: string;
  placement?: LocationPlacement | "";
  format?: LocationTimeFormatId | "";
  previousPlacement?: LocationPlacement | "";
  previousFormat?: LocationTimeFormatId | "";
  recentFormats?: LocationTimeFormatId[];
  inlineStyle?: InlineLocationStyle | "";
  inlineSlot?: InlineLocationSlot | "";
}): LocationTimePlan {
  const placement = resolveLocationPlacement(input.placement, input.previousPlacement);
  const hasHours = Boolean(captionHoursForBranch(input.branch));
  if (placement === "standalone") {
    return {
      placement,
      format: resolveLocationTimeFormat(
        input.format,
        hasHours,
        input.previousFormat,
        input.recentFormats ?? [],
      ),
      inlineStyle: "",
      inlineSlot: "",
    };
  }
  return {
    placement,
    format: "",
    inlineStyle: isInlineLocationStyle(input.inlineStyle)
      ? input.inlineStyle
      : Math.random() < 0.5 && hasHours
        ? "location-hours"
        : "location",
    inlineSlot: isInlineLocationSlot(input.inlineSlot)
      ? input.inlineSlot
      : Math.random() < 0.5
        ? "opening"
        : "later",
  };
}

function formatInlineLocationModeRules(branch = "") {
  const mall = officialLocationForBranch(branch)?.englishName || "this branch's mall";
  return `INLINE (locationDisplayMode=inline) — one LOCATION FACT in the story. No 📍/⏰ block.
- Mall name and Baan Ying share one sentence. Fold them into the customer's own reason when they gave one. Do not replace that reason, and do not add a second sentence that only introduces the restaurant.
- Do not write 这次在${mall}的Baan Ying吃了一顿饭 / 这次在${mall}逛街，选择了Baan Ying / 逛完商场来吃泰餐 unless they actually wrote a shopping trip.
- After that one sentence, do not say the mall again, the restaurant again, or the same relationship in other words (这家店就在商场 / 位置很方便 / 商场里吃泰餐 / 刚好在商场). A later 环境 or 服务 line keeps the experience and drops the place name.`;
}

const STANDALONE_LOCATION_MODE_RULES = `STANDALONE (locationDisplayMode=standalone) — the story is the meal only. The system appends Location & Time.
- Do not write the mall, Baan Ying, the floor, hours, 📍, or ⏰. Not even once.
- Do not say the restaurant is in the mall, or that eating there is convenient, in any wording.
- Good body: 咖喱蟹肉是这次吃下来很喜欢的一道。芒果糯米饭也很新鲜。`;

/** The rules for the one mode this round uses. */
export function formatLocationModeRules(placement: LocationPlacement, branch = "") {
  return placement === "standalone" ? STANDALONE_LOCATION_MODE_RULES : formatInlineLocationModeRules(branch);
}

/** `modeSections: false` leaves out both mode sections; send `formatLocationModeRules` for the chosen mode instead. */
export function formatLocationTimeStaticRules(branch = "", options: { modeSections?: boolean } = {}) {
  const location = officialLocationForBranch(branch);
  const chineseRule = location?.chineseName
    ? `The only approved Chinese name for this mall is ${location.chineseName}.`
    : "Use this branch's official mall name. Do not invent a Chinese mall name.";
  const modes =
    options.modeSections === false
      ? ""
      : `LOCATION MODE IS RANDOM AND MUST CHANGE:
The system picks one mode per caption and switches on the next generation. Do not use the same mode every time. Dishes in the story do not force the place into the body.

${formatInlineLocationModeRules(branch)}

${STANDALONE_LOCATION_MODE_RULES}

`;
  return `LOCATION DISPLAY MODE (locationDisplayMode / THIS ROUND LOCATION PLAN) — official facts only. Follow that one mode only. Never mix inline and standalone logic.

HARD RULES:
- Restaurant name, mall, floor, and hours come only from the current branch. Never invent a branch, floor, address, exit, BTS/MRT, or another mall.
- Mall and restaurant spelling come from this generation's branch. Do not mix casings, and do not name a different mall.
- ${chineseRule} Never 中央世界 / 中央世界购物中心 / 尚泰中央世界 / 尚泰世界中心.
- If hours appear, they must be the official locked hours. Never change the time to sound natural.
- Do not invent 刚好路过 / 看到招牌 / 朋友推荐 / 下班后来 / 从BTS走过来 / 离某个出口很近 unless the customer wrote that.

${modes}Do not write a floor or hours inside the story, and do not open every post with 这次来到Baan Ying. Hashtags stay out of the caption.`;
}

export function formatLocationTimePlanRules(plan: LocationTimePlan, branch: string) {
  const location = officialLocationForBranch(branch);
  const locationLine = location?.officialLine || officialLocationLine(branch) || OFFICIAL_RESTAURANT_NAME;
  const hoursDisplay = captionHoursForBranch(branch) || "none — do not invent hours";
  const inlinePair = location
    ? `BOTH ${location.englishName} and ${OFFICIAL_RESTAURANT_NAME}`
    : `${OFFICIAL_RESTAURANT_NAME} only — this branch has no mall, so do not invent one`;
  const previousHint =
    plan.placement === "standalone"
      ? `THIS ROUND LOCATION PLAN: standalone. The story must not contain the mall, ${OFFICIAL_RESTAURANT_NAME}, the floor, hours, 📍, or ⏰, and must not restate that the restaurant is in the mall. Write the dishes, taste, service, and room. The system appends locked Version ${plan.format ? LOCATION_TIME_VERSION[plan.format] : "1–6"} after your caption.`
      : `THIS ROUND LOCATION PLAN: inline. The story contains ${inlinePair} once, inside the customer's own opening when they gave a reason for coming. Do not write only one of them. Do not add 这次在商场的Baan Ying吃了一顿饭, and do not start from the mall when their note already has a reason. After that sentence, do not name the mall or the restaurant again, and do not rephrase the same place. No 📍/⏰ block. No Location & Time after the story.
Style: ${plan.inlineStyle === "location-hours" && hoursDisplay !== "none — do not invent hours" ? "location + official hours" : "location only, no hours"}.
Do not name either place again, and do not restate that the restaurant is in the mall or that eating there is convenient.
If hours are requested, use the official hours exactly (${hoursDisplay}). 10点到22点 is allowed only when those are the same official numbers.`;

  return `Official restaurant name (locked): ${OFFICIAL_RESTAURANT_NAME}
Official dining location (locked): ${locationLine}
Official hours (locked): ${hoursDisplay}
${previousHint}
Do not invent a shopping / passing-by / transit reason unless the dining note supports it.`;
}

/** Another store's name or floor goes together with the 的 behind it, so no line is left opening with 的. */
export function scrubForeignBranchFacts(text: string, branch: string) {
  const currentKey = branchKey(branch);
  const current = currentKey ? OFFICIAL_LOCATIONS[currentKey] : OFFICIAL_LOCATIONS.centralworld;
  let next = text;
  for (const location of Object.values(OFFICIAL_LOCATIONS)) {
    if (location.id === current.id) continue;
    if (location.id === "centralworld") next = next.replace(/central\s*world(?:\s*的)?/gi, "");
    else next = next.replace(new RegExp(location.englishName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/ /g, "\\s*") + "(?:\\s*的)?", "gi"), "");
    if (location.chineseName) next = next.replace(new RegExp(`${location.chineseName}的?`, "g"), "");
    if (location.id === "siam") next = next.replace(/(?:siam\s*center|暹罗中心)(?:\s*的)?/gi, "");
    if (location.hoursDisplay !== current.hoursDisplay) {
      // Keep this branch's own hours intact when another branch's hours are part of them (one bangkok's Sunday).
      next = next
        .split(current.hoursDisplay)
        .map((part) => part.split(location.hoursDisplay).join(""))
        .join(current.hoursDisplay);
    }
    if (location.floorZh && location.floorZh !== current.floorZh) {
      next = next.replace(new RegExp(`(?<![0-9０-９])${location.floorZh}的?`, "g"), "");
    }
  }
  return next
    .replace(/[，,]{2,}/g, "，")
    .replace(/的{2,}/g, "的")
    .replace(/[^\S\n]{2,}/g, " ")
    .replace(/^[，, \t]+/gm, "")
    .trim();
}

/** Dish lines that each open with an emoji sit on neighbouring lines. The sentence steps below join such lines, so they pass as paragraphs with a mark. */
const LIST_MARK = "\u2060";

function splitListLines(caption: string) {
  return caption.replace(/\n(?=\p{Extended_Pictographic}\uFE0F?\p{Script=Han})(?<=[。！？!?]\n)/gu, `\n\n${LIST_MARK}`);
}

function joinListLines(caption: string) {
  return caption.replace(new RegExp(`\\n\\n${LIST_MARK}`, "g"), "\n").replaceAll(LIST_MARK, "");
}

export function finalizeOfficialLocationTime(input: {
  caption: string;
  branch: string;
  placement?: LocationPlacement | "";
  format?: LocationTimeFormatId | "";
  previousPlacement?: LocationPlacement | "";
  previousFormat?: LocationTimeFormatId | "";
  recentFormats?: LocationTimeFormatId[];
  inlineStyle?: InlineLocationStyle | "";
  inlineSlot?: InlineLocationSlot | "";
}) {
  const plan = planLocationTime(input);
  const cleaned = splitListLines(
    scrubForeignBranchFacts(sanitizeOfficialMallNames(stripGeneratedLocationTime(input.caption)), input.branch),
  );
  const story = joinListLines(
    plan.placement === "inline"
      ? ensureInlineLocationPair(cleaned, input.branch)
      : stripStandaloneLocationFacts(cleaned, input.branch),
  );

  if (plan.placement === "inline") {
    return { caption: story, placement: "inline" as const, format: "" as const };
  }

  return attachOfficialLocationTime(
    story,
    input.branch,
    plan.format,
    input.previousFormat,
    input.recentFormats ?? [],
  );
}

export function normalizeBaanYingBranch(value: unknown): BaanYingBranch | "" {
  if (typeof value !== "string" || !value.trim()) return "";
  const trimmed = value.trim();
  if ((BAAN_YING_BRANCHES as readonly string[]).includes(trimmed)) {
    return trimmed as BaanYingBranch;
  }
  if (trimmed in LEGACY_BAAN_YING_BRANCHES) {
    return LEGACY_BAAN_YING_BRANCHES[trimmed];
  }
  const key = branchKey(trimmed);
  return key ? OFFICIAL_LOCATIONS[key].surveyValue : "";
}
