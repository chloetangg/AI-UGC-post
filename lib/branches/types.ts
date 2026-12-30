export type BranchConfig = {
  id: string;
  brandId: string;
  name: string;
  locationId: "centralworld" | "siam" | "terminal21" | "onebangkok";
  /** Legacy survey label still stored on submissions. */
  surveyValue: string;
  /** Every way this branch's mall is written in a post. One is drawn per post. */
  mallSpellings: readonly string[];
  /** Ways to write the area the store is also known by. Empty when it has none. */
  areaSpellings: readonly string[];
  /** Matches this branch's mall only, in any spelling. */
  mallPattern: RegExp;
  hashtags: readonly string[];
  /** Dianping shop UUID for this branch. Empty when no official shop page exists. */
  dianpingShopId: string;
};
