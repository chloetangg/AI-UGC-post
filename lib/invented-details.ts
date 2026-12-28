import { sentenceSpans } from "@/lib/caption-story";
import { collectFullDishNames } from "@/lib/cover/dish-names";

/**
 * Things the model likes to add to a visit. Ticking 店员服务热情周到 does not say the staff refilled the water, and picking a
 * dish does not say two bowls were eaten, so each needs the diner's own words.
 */
const ACTS: ReadonlyArray<{ act: RegExp; told: RegExp }> = [
  { act: /[添加倒续]\s*(?:茶)?水/, told: /水|water|refill|น้ำ|물/i },
  { act: /[换收]\s*(?:骨)?[盘碟]/, told: /盘|碟|plate|dish(?:es)? away|จาน|접시|皿/i },
  { act: /剥\s*(?:河)?虾|剥壳/, told: /剥|peel|แกะ|까/i },
  { act: /递\s*(?:纸巾|湿巾)|拉椅子/, told: /纸巾|湿巾|椅子|tissue|napkin|chair/i },
  { act: /(?:连|又|一口气|一不小心|不知不觉|一个人)[^，。！？!?\n]{0,5}[两二三2-3]\s*[碗份盘杯]/, told: /[两二三2-3]\s*[碗份盘杯]|two|three|second|สอง|두/i },
  { act: /试[^，。！？!?\n]{0,3}(?:其他|别的)/, told: /其他|别的|other|อื่น|다른/i },
  { act: /逛(?:街)?(?:得|到)?(?:有点|很)?(?:累|饿|肚子饿)/, told: /逛|累|shop|tired|เดิน|쇼핑/i },
  { act: /记(?:住|下)?(?:这家)?店名/, told: /店名|名字|name/i },
  { act: /再来附近|来附近逛/, told: /附近|逛|near|shop/i },
];

const STAFF = /^\P{Script=Han}*(?:店员|服务员|老板娘?|小哥|小姐姐)/u;

/** Takes a clause with one of these details out of the caption when the diner never mentioned it. The rest of its sentence stays. */
export function dropInventedDetails(caption: string, note = "") {
  const invented = ACTS.filter(({ told }) => !told.test(note)).map(({ act }) => act);
  if (!invented.some((act) => act.test(caption))) return caption;
  let text = caption;
  for (const span of [...sentenceSpans(caption)].reverse()) {
    const sentence = caption.slice(span.start, span.end);
    const clauses = sentence.split(/[，,]/);
    const kept = clauses.filter(
      // A clause that names a dish is the story itself, so it stays.
      (clause) => !invented.some((act) => act.test(clause)) || collectFullDishNames({ sourceTexts: [clause] }).length > 0,
    );
    if (kept.length === clauses.length) continue;
    // 之后要是再来附近逛，应该还会想点这碗: the second half has nothing to stand on without the first.
    if (kept[0] !== clauses[0] && /^\s*(?:应该|肯定|一定|还会|也会|就会|就)/.test(kept[0] ?? "")) kept.length = 0;
    const ending = sentence.match(/[。！？!?]?\s*$/)?.[0] ?? "";
    const subject = clauses[0].match(STAFF)?.[0] ?? "";
    let next = kept.join("，").trim();
    // 店员会主动添水，很贴心。 → 店员很贴心。
    if (next && subject && kept[0] !== clauses[0]) next = `${subject}${next}`;
    if (next && !/[。！？!?]$|\p{Extended_Pictographic}\uFE0F?$/u.test(next)) next += ending || "。";
    text = `${text.slice(0, span.start)}${next}${text.slice(span.end)}`;
  }
  // Nothing but the invented act: the caption is left alone rather than emptied.
  return text.trim() ? text.replace(/\n{3,}/g, "\n\n").trim() : caption;
}

/** 本来是随便点的炒空心菜 → 炒空心菜. For titles, cover lines, and the caption. */
export function dropInventedChance(text: string, note = "") {
  let next = text;
  if (!/随便|random/i.test(note)) next = next.replace(/(?:本来)?(?:只)?(?:是)?随便(?:找|点|选|挑)(?:到)?的/g, "");
  // 逛累了找的泰餐 → 泰餐
  if (!/逛|shop/i.test(note)) next = next.replace(/逛(?:街)?[累饿]了?(?:之后|以后|后)?(?:来|进来)?(?:找|吃|遇)(?:到)?的/g, "");
  // 小朋友很喜欢 is somebody's reaction. The form only says the dish suits children.
  if (!/孩|小朋友|儿子|女儿|宝宝|kid|child|son|daughter|เด็ก|ลูก|아이/i.test(note)) {
    next = next.replace(/(?:小朋友|小孩子?|孩子)们?(?:都|也|超|真的|一定)*(?:很|会|特别)?(?:喜欢|爱吃)/g, "很适合孩子");
  }
  return next;
}
