/**
 * Voice input: each page language is recognised in that language, and pieces join without losing, gluing, or repeating words.
 * Run: npx tsx scripts/validate-voice-input.ts
 */
import { appendSpokenText } from "../lib/speech/append-transcript";
import { simplifyChineseIfPresent } from "../lib/speech/to-simplified";
import { createLiveSpeechRecognition, SPEECH_RECOGNITION_LANG, transcriptOf } from "../lib/speech/web-speech";

function same(actual: string, expected: string, label: string) {
  if (actual !== expected) throw new Error(`${label}: expected "${expected}", got "${actual}"`);
}

const event = (...pieces: string[]) => ({
  resultIndex: 0,
  results: pieces.map((transcript) => ({ isFinal: true, 0: { transcript } })),
});

class FakeRecognition {
  lang = "";
}
Object.assign(globalThis, { window: { webkitSpeechRecognition: FakeRecognition } });
for (const [language, tag] of [["zh", "zh-CN"], ["en", "en-US"], ["th", "th-TH"]] as const) {
  same(SPEECH_RECOGNITION_LANG[language], tag, `${language} tag`);
  same(createLiveSpeechRecognition(language)?.lang ?? "", tag, `${language} recording`);
}

same(transcriptOf(event("The food was good", " and the staff were kind")), "The food was good and the staff were kind", "desktop English");
same(transcriptOf(event("good", "food")), "good food", "English words glued");
same(transcriptOf(event("菠萝炒饭", "很好吃")), "菠萝炒饭很好吃", "Chinese pieces");
same(transcriptOf(event("ข้าวผัด", "อร่อยมาก")), "ข้าวผัดอร่อยมาก", "Thai pieces");
same(transcriptOf(event("菠萝", "菠萝炒饭", "菠萝炒饭很好吃")), "菠萝炒饭很好吃", "Android repeats, Chinese");
same(transcriptOf(event("the", "the food", "The food was good")), "The food was good", "Android repeats, English");
same(transcriptOf(event("ข้าว", "ข้าวผัด", "ข้าวผัดอร่อย")), "ข้าวผัดอร่อย", "Android repeats, Thai");
same(transcriptOf(event("", "  ")), "", "silence");

same(appendSpokenText("The food was good", "the staff were kind"), "The food was good the staff were kind", "English after a pause");
same(appendSpokenText("炒饭很好吃", "服务也很好"), "炒饭很好吃，服务也很好", "Chinese after a pause");
same(appendSpokenText("อาหารอร่อย", "พนักงานบริการดี"), "อาหารอร่อย พนักงานบริการดี", "Thai after a pause");
same(simplifyChineseIfPresent("鳳梨炒飯很好吃"), "凤梨炒饭很好吃", "traditional characters");
same(simplifyChineseIfPresent("ข้าวผัด fried rice"), "ข้าวผัด fried rice", "Thai and English stay as spoken");

console.log("voice input ok");
