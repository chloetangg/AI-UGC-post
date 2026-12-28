import { sentenceSpans } from "@/lib/caption-story";

/** Things staff do. Ticking 店员服务热情周到 does not say any of them happened, so each needs the diner's own words. */
const ACTS: ReadonlyArray<{ act: RegExp; told: RegExp }> = [
  { act: /[添加倒续]\s*(?:茶)?水/, told: /水|water|refill|น้ำ|물/i },
  { act: /[换收]\s*(?:骨)?[盘碟]/, told: /盘|碟|plate|dish(?:es)? away|จาน|접시|皿/i },
  { act: /剥\s*(?:河)?虾|剥壳/, told: /剥|peel|แกะ|까/i },
  { act: /递\s*(?:纸巾|湿巾)|拉椅子/, told: /纸巾|湿巾|椅子|tissue|napkin|chair/i },
];

const STAFF = /^\P{Script=Han}*(?:店员|服务员|老板娘?|小哥|小姐姐)/u;

/** Takes the clause with an act of service the diner never mentioned out of the caption. The rest of its sentence stays. */
export function dropInventedService(caption: string, note = "") {
  const invented = ACTS.filter(({ told }) => !told.test(note)).map(({ act }) => act);
  if (!invented.some((act) => act.test(caption))) return caption;
  let text = caption;
  for (const span of [...sentenceSpans(caption)].reverse()) {
    const sentence = caption.slice(span.start, span.end);
    const clauses = sentence.split(/[，,]/);
    const kept = clauses.filter((clause) => !invented.some((act) => act.test(clause)));
    if (kept.length === clauses.length) continue;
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
