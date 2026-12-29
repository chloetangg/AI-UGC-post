import { COVER_MAIN_LIMIT, COVER_SUB_LIMIT } from "@/lib/cover/cover-length";
import { countCoverUnits } from "@/lib/cover/cover-rules";
import { collectFullDishNames } from "@/lib/cover/dish-names";
import { contradictsNote, isComplaintLine } from "@/lib/evidence-priority";
import { headlinesSharePoint, keepDecoration, titleAngleKey } from "@/lib/headline-overlap";

/**
 * Every title and cover line says what is good, not only that something is. 炒空心菜还挺特别的 leaves the reader asking
 * why; the diner's reason was the shrimp paste. A line with only a vague verdict gets one of the diner's own points.
 */
const VAGUE =
  /有点东西|意外好吃|合(?:我|我们)?(?:的)?(?:胃口|口味)|逛[累饿]|(?:舒服|满足|开心|不错|轻松|惬意)的一[餐顿]|家庭风|让人记住|记得住|难忘|惊喜|特别的?(?=\P{Script=Han}*$)|对味|对胃口|省心|让人感觉|很可以|值得(?:一试|点|来)|还想再点|很满足|(?:曼谷)?泰餐推荐|里的(?:连锁)?(?:泰餐|泰式料理|泰国料理|泰国菜|泰菜)(?=\P{Script=Han}*$)|吃的这顿泰餐/u;

const CONCRETE =
  /虾酱|新鲜|鲜美|这么鲜|很鲜|下饭|配料|份量|分量|量足|大只|个头|蒜香|蒜沫|椰香|奶香|开胃|刺少|嫩|Q弹|脆|锅气|解腻|酸辣|酸甜(?!酱)|香甜|浓郁|入味|软糯|粘度|辣度|后劲|微辣|DIY|酱料|均衡|清爽|清新|正宗|宽敞|空间|地方大|中文|支付宝|热情|周到|贴心|耐心|温馨|家的感觉|氛围|丰富|帅|顺路|朋友|老婆|老公|家人|爸妈|孩子|小朋友/;

/** Reasons that need other words to stand alone as a headline. The others are used as they are. */
const REASON_HEADLINES: Record<string, string> = {
  "炒空心菜有放虾酱，吃起来很特别": "炒空心菜放了虾酱很特别",
  芒果糯米饭芒果很新鲜: "芒果糯米饭的芒果很新鲜",
  河虾冬阴功汤大头虾大只量足: "河虾冬阴功汤的虾大只量足",
  河虾冬阴功汤浓浓的奶香味: "河虾冬阴功汤的奶香味很浓",
  河虾冬阴功汤河虾很新鲜: "河虾冬阴功汤的虾很新鲜",
  滑蛋饭适合儿童: "滑蛋饭口味很适合孩子",
  滑蛋饭可以DIY配料: "滑蛋饭可以自己DIY配料",
  酸甜酱炒河虾虾个头很大: "酸甜酱炒河虾的虾个头很大",
  "青咖喱牛肉辣度后劲足，但不腻口": "青咖喱牛肉辣得有后劲",
  青柠蒸鲈鱼酱料搭配鱼肉很好吃: "青柠蒸鲈鱼的酱料很配鱼肉",
  菠萝炒饭菠萝很清爽解腻: "菠萝炒饭的菠萝很解腻",
};

const ENJOY_HEADLINES: Record<string, string> = {
  店员服务热情周到: "店员很热情很周到",
  餐厅风格有满满的家庭式温馨氛围: "店里很有家的感觉",
  店里菜品选择丰富: "菜品选择很丰富",
  食物味道正宗美味: "味道很正宗",
  有中文菜单: "有中文菜单点菜很方便",
  支付可以使用支付宝: "可以用支付宝付款",
  餐厅面积很大: "店里空间很宽敞",
};

export type HeadlineAnswers = { note?: string; recommendTo?: readonly string[]; enjoyMost?: readonly string[] };

/** For a visit with nothing good to name: where the meal was, with no praise the diner did not give. */
const PLAIN_LINES = ["曼谷这家泰餐店", "在曼谷商场里吃泰餐", "曼谷商场里的泰餐店", "在曼谷吃的这顿泰餐"];

function plainLine(others: readonly string[]) {
  return PLAIN_LINES.find((line) => !others.some((other) => other.includes(line))) ?? PLAIN_LINES[0];
}

/** A vague word the diner wrote is their own point, so it stays. A complaint never does, not even a softened one. */
export function lacksFocus(line: string, note = "") {
  if (isComplaintLine(line)) return true;
  const vague = line.match(VAGUE)?.[0];
  return Boolean(vague) && !CONCRETE.test(line) && !note.includes(vague ?? "");
}

/** The diner's points as headlines, dishes first. A dish is offered only when the caption tells about it. */
export function focusLines(answers: HeadlineAnswers, caption: string) {
  const told = new Set(collectFullDishNames({ sourceTexts: [caption] }));
  const dishes = (answers.recommendTo ?? []).filter((reason) =>
    collectFullDishNames({ sourceTexts: [reason] }).some((name) => told.has(name)),
  );
  return [
    ...dishes.map((reason) => REASON_HEADLINES[reason] ?? reason),
    ...(answers.enjoyMost ?? []).flatMap((item) => ENJOY_HEADLINES[item] ?? []),
  ].filter((line) => !/[，。]/.test(line) && !isComplaintLine(line) && !contradictsNote(line, answers.note ?? ""));
}

function pickFocus(line: string, others: readonly string[], options: readonly string[]) {
  const dishes = collectFullDishNames({ sourceTexts: [line] });
  const free = options.filter((option) => !others.some((other) => shortNames(other).includes(shortNames(option)) || headlinesSharePoint(option, other)));
  return free.find((option) => dishes.some((dish) => option.includes(dish))) ?? free[0];
}

/** 泰餐换口味可以喝… has no point of its own. 必吃 is for the cover only. */
const TITLE_UNUSABLE = /换个?口味|换换口味|吃腻|泰餐之外|除了泰餐|必吃/;
/** Eating more than usual needs the diner's own words. */
const TITLE_INVENTED = /[两二三几]碗|再来一碗|连吃|舔盘|光盘/;

function unusableTitle(title: string, note = "") {
  return isComplaintLine(title) || TITLE_UNUSABLE.test(title) || (TITLE_INVENTED.test(title) && !TITLE_INVENTED.test(note));
}

/** 曼谷美食｜咖喱蟹肉很下饭 → 咖喱蟹肉很下饭 */
function oneClause(title: string) {
  if (!/[｜|]|(?<!\d)[:：]/.test(title)) return title;
  const longest = title.split(/[｜|:：]/).map((part) => part.trim()).sort((a, b) => b.length - a.length)[0];
  return longest && longest.length >= 5 ? keepDecoration(title, longest) : title;
}

/** What a title says apart from where the restaurant is, to compare it with the last version's titles. */
function pointKey(title: string) {
  return titleAngleKey(title.replace(/曼谷|泰餐厅?|central\s*w?orld|siam\s*center|terminal\s*21|one\s*bangkok|asok区?|在|这家|这道/gi, ""));
}

export function focusTitles<T extends readonly string[]>(
  titles: T,
  answers: HeadlineAnswers,
  caption: string,
  previousTitles: readonly string[] = [],
): T {
  const used = new Set(previousTitles.map(pointKey).filter((key) => key.length >= 2));
  const lines = focusLines(answers, caption);
  const fresh = lines.filter((line) => !used.has(pointKey(line)));
  const next: string[] = titles.map(oneClause);
  next.forEach((title, index) => {
    const others = next.filter((_, at) => at !== index);
    const unusable = unusableTitle(title, answers.note);
    const weak = unusable || lacksFocus(title, answers.note);
    // Three titles, three points, and none of them the last version's title again.
    const again = used.has(pointKey(title)) || next.slice(0, index).some((other) => headlinesSharePoint(title, other));
    if (!weak && !again) return;
    const point =
      pickFocus(title, others, fresh) ?? (weak ? pickFocus(title, others, lines) : undefined) ?? (unusable ? plainLine(others) : undefined);
    if (point) next[index] = keepDecoration(title, point);
  });
  return next as unknown as T;
}

/** 河虾冬阴功汤 and 芒果糯米饭的芒果 leave no room for the point on a main line of 10. */
function shortNames(line: string) {
  return line.replace("河虾冬阴功汤", "冬阴功").replace("芒果糯米饭的芒果", "糯米饭的芒果");
}

/** The cover prefers a point the first title does not make. When there is none, the same point beats a vague line. */
export function focusCover(
  cover: { title: string; subtitle: string },
  titles: readonly string[],
  answers: HeadlineAnswers,
  caption: string,
) {
  const lines = focusLines(answers, caption);
  const fit = (limit: number) =>
    lines
      .map((line) => (countCoverUnits(line) <= limit ? line : shortNames(line)))
      .filter((line) => countCoverUnits(line) <= limit);
  const choose = (line: string, other: string, limit: number) =>
    lacksFocus(line, answers.note)
      ? (pickFocus(line, [other, ...titles], fit(limit)) ??
        pickFocus(line, [other, titles[0] ?? ""], fit(limit)) ??
        pickFocus(line, [other], fit(limit)) ??
        (isComplaintLine(line) ? plainLine([other, ...titles]) : line))
      : line;
  const title = choose(cover.title, cover.subtitle, COVER_MAIN_LIMIT);
  return { title, subtitle: choose(cover.subtitle, title, COVER_SUB_LIMIT) };
}

/** The page lays the cover out once more. It may not swap a line that names a point for a vague one. */
export function keepCoverFocus(
  drawn: { title: string; subtitle: string },
  served: { title: string; subtitle: string },
  note = "",
) {
  const keep = (line: string, original: string, other: string) =>
    original && original !== other && lacksFocus(line, note) && !lacksFocus(original, note) ? original : line;
  const title = keep(drawn.title, served.title, drawn.subtitle);
  return { title, subtitle: keep(drawn.subtitle, served.subtitle, title) };
}
