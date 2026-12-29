import { sentenceSpans } from "@/lib/caption-story";

/**
 * Half-finished Chinese the model writes now and then, put back into words a diner would say.
 * Runs on titles, cover lines, and the caption. The meaning stays the same: nothing is added.
 */
const FAMILY_FEEL = "(?:家庭感|家庭(?:式)?(?:的)?(?:温馨|舒服|舒适|温暖|放松)感|家庭(?:式)?(?:的)?感觉)";
const NOT_STUFFY = "(?:一口下去|吃着|吃起来|吃下去|吃下来|吃多了|入口)(?:也|都|还|真的|完全|一点|并)*不(?:会)?(?:觉得)?(?:发)?闷";
const COMFORT = "舒服|温馨|放松|温暖|自在|轻松";

/** 舒服 is how a room or a seat feels. Service is 很好. */
const SERVICE_COMFORT = /服务((?:也|都|还|真的)*)(?:很|挺|好|真|蛮|超|特别|非常|比较)舒服/g;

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
  // 这顿是在Siam Center的baan ying吃下来， → 这顿是在Siam Center的baan ying吃的，
  [/((?:是)?在[^，。！？\n]{0,24}baan\s*ying)吃下来(?=[，。！？])/gi, "$1吃的"],
  // 最意外的是那种很有家的感觉 → 很有家的感觉
  [/最(?:意外|惊喜|难得|特别)的(?:就)?是(?:那种|这种)?(?=很有家的)/g, ""],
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
  // 菠萝果肉很清爽解腻，一口下去完全不闷 → 菠萝果肉很清爽解腻. 闷 describes a room, not a taste.
  [new RegExp(`(解腻[^，。！？\\n]*)，${NOT_STUFFY}`, "g"), "$1"],
  [new RegExp(NOT_STUFFY, "g"), "吃着一点都不腻"],
  // 整个人松松的 → 整个人很放松
  [/整个人(?:都|也)?松松的/g, "整个人很放松"],
  // 在Baan Ying开在centralworld的这家店吃得 → 在centralworld的Baan Ying吃得
  [/(baan\s*ying)开在(centralw?orld|siam\s*center|terminal\s*21|one\s*bangkok)的(?:这家|这间)?(?:分)?店/gi, "$2的$1"],
  // 服务也很舒服 → 服务也很好
  [SERVICE_COMFORT, "服务$1很好"],
  // Siam Center吃饭很顺手 → Siam Center吃饭很方便
  [/(吃饭|吃泰餐|用餐|吃东西|点餐|点菜|点单|付款|结账|买单|支付)((?:也|都|还|真的)*(?:很|挺|蛮|超|特别|比较|非常)?)顺手/g, "$1$2方便"],
];

const HOME = /很有家的(?:感觉|味道|氛围)/;

/** 很有家的感觉，很有家的味道 says one thing twice. The clause that says whose it is stays, else the last one. */
function sayHomeOnce(text: string) {
  return text.replace(/[^。！？!?\n]+/g, (sentence) => {
    const clauses = sentence.split("，");
    const home = clauses.flatMap((clause, at) => (HOME.test(clause) ? [at] : []));
    if (home.length < 2) return sentence;
    const keep = home.find((at) => /店里|餐厅|这家|环境|氛围(?!$)/.test(clauses[at].replace(HOME, ""))) ?? home[home.length - 1];
    const emoji = clauses[clauses.length - 1].match(/\p{Extended_Pictographic}\uFE0F?\s*$/u)?.[0] ?? "";
    const next = clauses.filter((_, at) => at === keep || !home.includes(at)).join("，");
    return emoji && !next.endsWith(emoji) ? `${next}${emoji}` : next;
  });
}

export function repairAwkwardPhrases(text: string) {
  return sayHomeOnce(REPAIRS.reduce((next, [pattern, replacement]) => next.replace(pattern, replacement), text));
}

const MALL_NAME = "central\\s*w?orld|siam\\s*center|terminal\\s*21|one\\s*bangkok|asoke?|尚泰世界购物中心|暹罗中心";
/** What belongs to the restaurant, not to the mall or the city it is in. */
const SHOP_FACT = "有(?:中文|英文)|中文菜单|(?:可以|能|支持)(?:直接)?(?:用|刷|付)?支付宝|支付宝|店员|服务|环境|氛围|菜品|菜单";
const MALL_HAS = new RegExp(`(${MALL_NAME})\\s*(?:商场|购物中心)?里面?(?:也)?(?=${SHOP_FACT})`, "gi");
const CITY_HAS = new RegExp(`^(\\P{Script=Han}*曼谷)(?=${SHOP_FACT})`, "u");
const HEADLINE_TOPIC =
  "服务|店员|老板娘?|环境|氛围|味道|口味|摆盘|价格|位置|空间|分量|份量|上菜|菜品|菜单|冬阴功汤?|蟹肉|空心菜|炒饭|糯米饭|滑蛋饭|鲈鱼|虾仁|河虾|牛肉|粉红奶|泰奶";
const LONE_ALSO = new RegExp(`(${HEADLINE_TOPIC})也(?=很|挺|真|特别|非常|超|蛮|比较|不错|好)`, "g");

/**
 * A title or cover line is read alone. centralworld里有中文菜单 says the mall has the menu, and the 也 of 服务也很好 has nothing
 * before it: centralworld这家有中文菜单, 店员服务很好.
 */
export function repairHeadline(line: string) {
  const next = line
    .replace(SERVICE_COMFORT, "服务$1很好")
    .replace(MALL_HAS, "$1这家")
    .replace(CITY_HAS, "$1这家");
  const alone = /[，,。！？]|连|再|就算/.test(next) ? next : next.replace(LONE_ALSO, "$1");
  return alone.replace(/^(\P{Script=Han}*)服务((?:真的)?很好)(?=\P{Script=Han}*$)/u, "$1店员服务$2");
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

const PLAIN_TASTE = /(?:口味|味道|吃起来|吃着|口感)?(?:也|都|还)?(?:比较|相对|稍微|有点|很|挺|偏|蛮|更)?清淡(?:一点|一些|些)?的?/g;

/** 滑蛋饭 is silky or right for children, never 清淡, which reads as a complaint. The diner's own 清淡 stays. */
export function praiseEggRice(text: string, note = "", reasons: readonly string[] = []) {
  if (!text.includes("清淡") || /清淡|light|mild/i.test(note)) return text;
  const forKids = reasons.some((reason) => /滑蛋饭.*(?:儿童|孩子)/.test(reason));
  return text.replace(/[^。！？!?\n]*滑蛋饭[^。！？!?\n]*/g, (sentence) => {
    const told = sentence.replace(PLAIN_TASTE, "");
    return sentence.replace(PLAIN_TASTE, forKids || /嫩|软|滑(?!蛋)/.test(told) ? "口味很适合孩子" : "很嫩滑");
  });
}
