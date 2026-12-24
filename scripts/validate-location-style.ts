/**
 * Floor (3楼 / 3F) and hours (10:00–22:00 / 10am–10pm) are drawn per post, in every store and template.
 * Run: npx tsx scripts/validate-location-style.ts
 */
import assert from "node:assert/strict";
import { applyLocationStyle, pickLocationStyle } from "../lib/location-style";
import {
  captionHoursForBranch,
  detectLocationTimeFormat,
  LOCATION_TIME_FORMAT_IDS,
  OFFICIAL_LOCATIONS,
  renderLocationTimeSection,
} from "../lib/locations";

const EXPECTED = {
  centralworld: ["3F", "10am–10pm"],
  siam: ["2F", "10:30am–9pm"],
  terminal21: ["5F", "10am–10pm"],
  onebangkok: ["3F", ""],
} as const;
const story = "我们坐在3楼2楼5楼，10:00–22:00都有人。";

for (const location of Object.values(OFFICIAL_LOCATIONS)) {
  const [floor, hours] = EXPECTED[location.id];
  const official = captionHoursForBranch(location.surveyValue);
  for (const format of LOCATION_TIME_FORMAT_IDS) {
    const section = renderLocationTimeSection(format, location.officialLine, official);
    const caption = `${story}\n\n${section}`;
    const run = (f: "zh" | "f", h: "24h" | "12h") => applyLocationStyle(caption, location.surveyValue, { floor: f, hours: h });
    assert.equal(run("zh", "24h"), caption, "the official style changes nothing");
    const changed = run("f", "12h");
    const mark = `${location.id} ${format}: ${changed}`;
    assert.ok(changed.startsWith(`${story}\n\n`), `the diner's words stay: ${mark}`);
    const tail = changed.slice(story.length);
    assert.ok(tail.includes(floor) && !tail.includes("楼"), mark);
    assert.equal(tail.includes("⏰"), section.includes("⏰"), mark);
    if (section.includes("⏰")) assert.ok(tail.includes(`⏰ ${hours}`) && !tail.includes(official), mark);
    if (!hours) assert.ok(!/⏰|am|pm/.test(tail), mark);
    assert.equal(detectLocationTimeFormat(changed), detectLocationTimeFormat(caption), `still recognised: ${mark}`);
    assert.ok(run("f", "24h").slice(story.length).includes(floor), "floor alone");
  }
}

const seen = new Map<string, number>();
for (let i = 0; i < 4000; i += 1) {
  const style = pickLocationStyle();
  const key = `${style.floor}/${style.hours}`;
  seen.set(key, (seen.get(key) ?? 0) + 1);
}
assert.equal(seen.size, 4, "all four combinations appear");
for (const [key, count] of seen) assert.ok(count > 800 && count < 1200, `${key} is about a quarter: ${count}`);
console.log("location style ok");
