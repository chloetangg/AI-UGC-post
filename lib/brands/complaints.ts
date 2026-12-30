import { sentenceSpans } from "@/lib/caption-story";
import { isComplaintLine } from "@/lib/evidence-priority";

/** Neutral wordings the brand rules ask for that isComplaintLine() does not know. */
const MORE_COMPLAINTS = /多(?:一点|点|一些|些)耐心|偏重|上菜(?:有点|有些|比较)?慢|(?<!不用)等(?:了|得)?(?:很|好|挺)?久/;

export function isBrandComplaint(line: string) {
  return isComplaintLine(line) || MORE_COMPLAINTS.test(line);
}

const ENDING = /[。！？!?\s\p{Extended_Pictographic}\uFE0F\u200D]+$/u;
const JOINER = /^(?:不过|但是|可是|但|只是|就是)[，,]?/;

/**
 * A complaint never opens or closes the story: it moves behind the first good point. In a sentence that holds both
 * (这次来KIN KIN吃，上菜需要多一些耐心。) only the complaint moves, and what is left runs into the next sentence.
 * A story of fewer than 2 other sentences stays as it is.
 */
export function moveComplaintToMiddle(story: string) {
  const units = sentenceSpans(story).map((span) => story.slice(span.start, span.end).trim());
  const last = units.length - 1;
  const at = isBrandComplaint(units[0] ?? "") ? 0 : isBrandComplaint(units[last] ?? "") ? last : -1;
  if (at < 0) return story;
  const clauses = units[at].replace(ENDING, "").split(/[，,；;]/).map((clause) => clause.trim().replace(JOINER, "")).filter(Boolean);
  const complaint = clauses.filter(isBrandComplaint);
  // The complaint is only visible in the whole sentence, so the whole sentence moves.
  const moved = (complaint.length ? complaint : clauses).join("，");
  const left = complaint.length ? clauses.filter((clause) => !isBrandComplaint(clause)).join("，") : "";
  const rest = units.filter((_, index) => index !== at);
  if (rest.length < 2) return story;
  if (at === 0) {
    rest[0] = rest[0].replace(JOINER, "");
    if (left) rest[0] = /^\p{Extended_Pictographic}/u.test(rest[0]) ? `${left}。${rest[0]}` : `${left}，${rest[0]}`;
  } else if (left) rest.push(`${left}。`);
  rest.splice(1, 0, `${moved}。`);
  return rest.reduce((text, unit) => `${text}${/[。！？!?]$/.test(text) ? "" : " "}${unit}`);
}
