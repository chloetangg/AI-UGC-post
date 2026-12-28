import { sentenceSpans } from "@/lib/caption-story";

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
  // 吃得最顺手的一道 → 吃得最舒服的一道
  [/([吃喝](?:得|着|起来)(?:也|都|还|真的)*(?:最|很|挺|蛮|超|特别|比较|非常)?)顺手/g, "$1舒服"],
  // 其实是在terminal 21的baan ying吃的 → 这顿是在terminal 21的baan ying吃的
  [/其实是?在(?=[^，。！？\n]{0,24}baan\s*ying)/gi, "这顿是在"],
  // 看到小红薯推荐来的Siam Center的Baan Ying，芒果糯米饭粘度刚好 → 看到小红薯推荐，来了Siam Center的Baan Ying。芒果糯米饭粘度刚好
  [/(看到小(?:红薯|🍠)推荐|朋友推荐|网上评价很高分)(?:过)?来(?:的|到)(?=[^，。！？\n]{0,24}baan\s*ying)/giu, "$1，来了"],
  [
    /(推荐|很高分)，来了([^，。！？\n]{0,24}baan\s*ying)，(?=[^，。！？\n]*(?:冬阴功|蟹肉|空心菜|炒饭|糯米饭|滑蛋饭|鲈鱼|虾仁|河虾|牛肉))/gi,
    "$1，来了$2。",
  ],
  // 逛街顺路吃到舒服小店 → 逛街顺路来吃很舒服
  [/吃到(?:一家)?(舒服|温馨|舒适)的?小店/g, "来吃很$1"],
  // 这次真的有记住我 → 这次真的让我记住了
  [/(?<!让)有?记住我(?!们)了?/g, "让我记住了"],
  // 配饭吃特别下饭 → 特别下饭
  [/(?:用来)?配着?(?:白|米)?饭(?:吃)?(?:起来)?(?=(?:真的|也|都)?(?:很|挺|蛮|超|太|特别|非常)?下饭)/g, ""],
  // Siam Center吃饭很顺手 → Siam Center吃饭很方便
  [/(吃饭|吃泰餐|用餐|吃东西|点餐|点菜|点单|付款|结账|买单|支付)((?:也|都|还|真的)*(?:很|挺|蛮|超|特别|比较|非常)?)顺手/g, "$1$2方便"],
];

export function repairAwkwardPhrases(text: string) {
  return REPAIRS.reduce((next, [pattern, replacement]) => next.replace(pattern, replacement), text);
}

const FILLER = /个头|真的|[很也都还挺真超太是的了着\P{Script=Han}]/gu;

/** 大头虾大只量足。大头虾个头大只，量也足，喝着很过瘾。 → the second sentence keeps only what the first did not say. */
export function dropRepeatedClauses(caption: string) {
  const spans = sentenceSpans(caption);
  let text = caption;
  for (let at = spans.length - 1; at > 0; at -= 1) {
    const said = new Set(caption.slice(spans[at - 1].start, spans[at - 1].end).replace(FILLER, ""));
    const sentence = caption.slice(spans[at].start, spans[at].end);
    const clauses = sentence.split("，");
    let dropped = false;
    const kept = clauses.filter((clause) => {
      const words = [...clause.replace(FILLER, "")];
      const again = words.length >= (dropped ? 2 : 4) && words.every((char) => said.has(char));
      if (again) dropped = true;
      return !again;
    });
    if (!dropped) continue;
    const lead = kept[0] === clauses[0] ? "" : (sentence.match(/^\s*/)?.[0] ?? "");
    const rest = kept.join("，").trimStart();
    const closed = rest && kept.at(-1) !== clauses.at(-1) ? `${rest}。` : rest;
    text = `${text.slice(0, spans[at].start)}${closed ? lead + closed : ""}${text.slice(spans[at].end)}`;
  }
  return text.trim();
}
