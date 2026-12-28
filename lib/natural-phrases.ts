/**
 * Half-finished Chinese the model writes now and then, put back into words a diner would say.
 * Runs on titles, cover lines, and the caption. The meaning stays the same: nothing is added.
 */
const FAMILY_FEEL = "(?:家庭感|家庭(?:式)?(?:的)?温馨感|家庭(?:式)?(?:的)?感觉)";
const COMFORT = "舒服|温馨|放松|温暖|自在|轻松";

const REPAIRS: ReadonlyArray<readonly [RegExp, string]> = [
  // 店里是很舒服的家庭感 → 店里很舒服，很有家的感觉
  [new RegExp(`(?:是|有)?(?:一种)?(?:很|挺|特别|非常)?(${COMFORT})的${FAMILY_FEEL}`, "g"), "很$1，很有家的感觉"],
  // 店里是满满的家庭温馨感, 很有家庭感 → 很有家的感觉
  [new RegExp(`(?:是|有)?(?:很有|挺有|满满的?|一种|十足的)*${FAMILY_FEEL}(?:满满|十足|很强|很足)?`, "g"), "很有家的感觉"],
  // 逛街顺路的泰餐 → 逛街顺路吃的泰餐
  [/(顺路|顺便|顺道)的(?=泰餐(?!厅|馆|店)|泰国菜|泰菜|美食|[这一]一?(?:顿|餐)|午餐|晚餐|午饭|晚饭)/g, "$1吃的"],
  // Siam Center吃饭很顺手 → Siam Center吃饭很方便
  [/(吃饭|吃泰餐|用餐|吃东西|点餐|点菜|点单|付款|结账|买单|支付)((?:也|都|还|真的)*(?:很|挺|蛮|超|特别|比较|非常)?)顺手/g, "$1$2方便"],
];

export function repairAwkwardPhrases(text: string) {
  return REPAIRS.reduce((next, [pattern, replacement]) => next.replace(pattern, replacement), text);
}
