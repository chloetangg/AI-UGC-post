import { OFFICIAL_LOCATIONS, type OfficialLocation } from "@/lib/locations";
import {
  CENTRALWORLD_HASHTAGS,
  GENERIC_HASHTAGS,
  ONE_BANGKOK_HASHTAGS,
  SIAM_CENTER_HASHTAGS,
  TERMINAL_21_HASHTAGS,
} from "@/lib/branches/hashtag-pools";
import type { BranchConfig } from "@/lib/branches/types";

const BRAND_ID = "baan-ying";

function branchFromLocation(
  id: string,
  location: OfficialLocation,
  mallSpellings: readonly string[],
  mallPattern: RegExp,
  hashtags: readonly string[],
  dianpingShopId: string,
  areaSpellings: readonly string[] = [],
): BranchConfig {
  return {
    id,
    brandId: BRAND_ID,
    name: location.englishName,
    locationId: location.id,
    surveyValue: location.surveyValue,
    mallSpellings,
    areaSpellings,
    mallPattern,
    hashtags,
    dianpingShopId,
  };
}

export const BAAN_YING_CENTRALWORLD = branchFromLocation(
  "baan-ying-centralworld",
  OFFICIAL_LOCATIONS.centralworld,
  ["Centralworld", "centralworld"],
  /central\s*world/i,
  CENTRALWORLD_HASHTAGS,
  "k9fdoJpGAdqK1XGc",
);

export const BAAN_YING_SIAM_CENTER = branchFromLocation(
  "baan-ying-siam-center",
  OFFICIAL_LOCATIONS.siam,
  // The client's lists for these three malls, 30 Dec 2026. 暹罗中心 is not in it, so posts no longer write it.
  ["siam center", "siamcenter", "Siam center", "Siam Center", "Siamcenter"],
  /暹罗中心\s*[（(]\s*siam\s*center\s*[）)]|暹罗中心|siam\s*center/i,
  SIAM_CENTER_HASHTAGS,
  "Ga6sQ4S2uv7WJC6i",
);

export const BAAN_YING_TERMINAL_21 = branchFromLocation(
  "baan-ying-terminal-21",
  OFFICIAL_LOCATIONS.terminal21,
  ["Terminal21", "Terminal 21", "terminal21", "terminal 21"],
  /terminal\s*21/i,
  TERMINAL_21_HASHTAGS,
  "k5AHKRE4WmS0d7VE",
  ["Asok", "asok"],
);

export const BAAN_YING_ONE_BANGKOK = branchFromLocation(
  "baan-ying-one-bangkok",
  OFFICIAL_LOCATIONS.onebangkok,
  ["Onebangkok", "One Bangkok", "one Bangkok", "One bangkok", "onebangkok"],
  /one\s*bangkok/i,
  ONE_BANGKOK_HASHTAGS,
  "l4ly8uXRqLThvUsu",
);

const BRANCHES: Record<string, BranchConfig> = {
  [BAAN_YING_CENTRALWORLD.id]: BAAN_YING_CENTRALWORLD,
  [BAAN_YING_SIAM_CENTER.id]: BAAN_YING_SIAM_CENTER,
  [BAAN_YING_TERMINAL_21.id]: BAAN_YING_TERMINAL_21,
  [BAAN_YING_ONE_BANGKOK.id]: BAAN_YING_ONE_BANGKOK,
};

export function listBranches() {
  return Object.values(BRANCHES);
}

export function getBranch(branchId: string) {
  return BRANCHES[branchId] ?? null;
}

export function getBranchesByBrand(brandId: string) {
  return listBranches().filter((branch) => branch.brandId === brandId);
}

export function getBranchBySurvey(surveyValue: string) {
  const value = surveyValue.trim().toLowerCase();
  return (
    listBranches().find((branch) => branch.surveyValue.toLowerCase() === value) ??
    listBranches().find((branch) => branch.mallPattern.test(surveyValue)) ??
    null
  );
}

export function hashtagPoolForBranch(branch: BranchConfig) {
  return [...GENERIC_HASHTAGS, ...branch.hashtags];
}

export function assertBranchConfigIsolation(branch: BranchConfig) {
  const own = `${branch.name} ${branch.hashtags.join(" ")}`.toLowerCase();
  for (const other of listBranches()) {
    if (other.id === branch.id) continue;
    if (own.includes(other.name.toLowerCase())) {
      throw new Error(`Branch ${branch.id} includes facts from ${other.id}`);
    }
  }
}
