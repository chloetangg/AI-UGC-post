/**
 * Half-finished Chinese the model writes now and then, put back into words a diner would say.
 * Runs on titles, cover lines, and the caption. The meaning stays the same: nothing is added.
 */
const FAMILY_FEEL = "(?:家庭感|家庭(?:式)?(?:的)?(?:温馨|舒服|舒适|温暖|放松)感|家庭(?:式)?(?:的)?感觉)";
const COMFORT = "舒服|温馨|放松|温暖|自在|轻松";

const REPAIRS: ReadonlyArray<readonly [RegExp, string]> = [
  // 店里是很舒服的家庭感 → 店里很舒服，很有家的感觉
  [new RegExp(`(?:是|有)?(?:一种)?(?:很|挺|特别|非常)?(${COMFORT})的${FAMILY_FEEL}`, "g"), "很$1，很有家的感觉"],
  // 店里是满满的家庭温馨感, 很有家庭感 → 很有家的感觉
  [new RegExp(`(?:是|有)?(?:很有|挺有|满满的?|一种|十足的)*${FAMILY_FEEL}(?:满满|十足|很强|很足)?`, "g"), "很有家的感觉"],
  // 逛街顺路的泰餐 → 逛街顺路吃的泰餐
  [/(顺路|顺便|顺道)的(?=泰餐(?!厅|馆|店)|泰国菜|泰菜|美食|[这一]一?(?:顿|餐)|午餐|晚餐|午饭|晚饭)/g, "$1吃的"],
  // 逛街顺路吃的 → 逛街顺路吃的泰餐. 这顿是逛街顺路吃的 is already complete.
  [/^((?:(?!是)[^，。！？\n])*(?:顺路|顺便|顺道|路过)(?:来|去)?吃的)(?=\P{Script=Han}*$)/gu, "$1泰餐"],
  // 河虾冬阴功汤里的河虾很新鲜 → 河虾冬阴功汤里的虾很新鲜
  [/(河虾冬阴功汤?)(里面|里)?的?河虾/g, "$1$2的虾"],
  [/(酸甜酱炒河虾)的?(?:河虾|虾)(?!仁)/g, "$1的虾"],
  // 配饭吃特别下饭 → 特别下饭
  [/(?:用来)?配着?(?:白|米)?饭(?:吃)?(?:起来)?(?=(?:真的|也|都)?(?:很|挺|蛮|超|太|特别|非常)?下饭)/g, ""],
  // Siam Center吃饭很顺手 → Siam Center吃饭很方便
  [/(吃饭|吃泰餐|用餐|吃东西|点餐|点菜|点单|付款|结账|买单|支付)((?:也|都|还|真的)*(?:很|挺|蛮|超|特别|比较|非常)?)顺手/g, "$1$2方便"],
];

export function repairAwkwardPhrases(text: string) {
  return REPAIRS.reduce((next, [pattern, replacement]) => next.replace(pattern, replacement), text);
}
