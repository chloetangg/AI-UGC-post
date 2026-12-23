/** How the diner found the place: right words, about one post in three, never twice in a row. Run: npx tsx scripts/validate-discovery-mention.ts */
import { applyCaptionLayout, CAPTION_LAYOUTS } from "../lib/caption-layout";
import { ensureDiscoveryMention, finishDiscoveryMention, formatDiscoveryMention, pickDiscoveryMention } from "../lib/discovery-mention";
import { finalizeOfficialLocationTime } from "../lib/locations";

function assert(condition: boolean, message: string) {
  if (!condition) throw new Error(message);
}

const always = () => 0;
const EXPECTED: Record<string, string> = {
  Rednote: "小🍠推荐",
  "Google Maps": "网上评价很高分",
  Dianping: "网上评价很高分",
  "Friend recommendation": "朋友推荐",
  "Walk-in": "路过进店",
};
const story = "🍛青咖喱牛肉很下饭，连吃了两碗。芒果糯米饭也很香甜🥭 服务员很热情。";
for (const [source, words] of Object.entries(EXPECTED)) {
  const phrase = pickDiscoveryMention({ source, note: "青咖喱牛肉很下饭，很推荐冬阴功" }, always);
  assert(Boolean(phrase), `${source} was never mentioned`);
  assert(formatDiscoveryMention(phrase).includes(phrase), `${source} prompt has no phrase`);
  for (const layout of CAPTION_LAYOUTS) {
    const laid = applyCaptionLayout(ensureDiscoveryMention(story, phrase), layout);
    const located = finalizeOfficialLocationTime({ caption: laid, branch: "Baan Ying (centralwOrld, 3rd Floor)", placement: "standalone", format: "A" }).caption;
    const done = finishDiscoveryMention(located, phrase);
    assert(done.split(words).length === 2, `${source}/${layout}: ${done}`);
    assert(/青咖喱牛肉很下饭/.test(done) && /服务员很热情/.test(done), `${source}/${layout} lost a fact: ${done}`);
    // The browser runs the location step once more on the finished caption.
    const again = finalizeOfficialLocationTime({ caption: done, branch: "Baan Ying (centralwOrld, 3rd Floor)", placement: "standalone", format: "A" }).caption;
    assert(again.split(words).length === 2, `${source} was broken in the browser: ${again}`);
  }
  assert(pickDiscoveryMention({ source, previousCaption: `${words}来的。很好吃。` }, always) === "", `${source} came twice in a row`);
}
assert(pickDiscoveryMention({ source: "Others" }, always) === "" && pickDiscoveryMention({}, always) === "", "Others was mentioned");
for (const note of ["朋友推荐我们来的", "老婆上次说好吃", "逛街路过看到的", "在小红书刷到的", "Recommended by my hotel", "慕名而来"]) {
  assert(pickDiscoveryMention({ source: "Walk-in", note }, always) === "", `spoke over the diner's own reason: ${note}`);
}
assert(ensureDiscoveryMention("朋友推荐来的。菜好吃，朋友推荐没错。", "朋友推荐") === "朋友推荐来的。菜好吃。", "said it twice");
assert(ensureDiscoveryMention(story, "") === story, "added something when not drawn");

let hits = 0;
for (let i = 0; i < 3000; i += 1) if (pickDiscoveryMention({ source: "Walk-in" }, () => i / 3000)) hits += 1;
assert(Math.abs(hits - 1000) <= 1, `mentioned ${hits} of 3000`);
console.log("validate-discovery-mention: ok");
