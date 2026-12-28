import type { Language } from "@/lib/i18n";

export const SPEECH_RECOGNITION_LANG: Record<Language, string> = {
  zh: "zh-CN",
  en: "en-US",
  th: "th-TH",
};

type SpeechRecognitionResultLike = {
  isFinal: boolean;
  0?: { transcript?: string };
};

export type SpeechRecognitionEventLike = {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike> & { length: number };
};

export type SpeechRecognitionErrorEventLike = {
  error: string;
};

export type LiveSpeechRecognition = {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
};

type SpeechRecognitionCtor = new () => LiveSpeechRecognition;

function speechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const speechWindow = window as Window & {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return speechWindow.SpeechRecognition || speechWindow.webkitSpeechRecognition || null;
}

export function canUseLiveSpeech() {
  return Boolean(speechRecognitionCtor());
}

export function createLiveSpeechRecognition(language: Language) {
  const Ctor = speechRecognitionCtor();
  if (!Ctor) return null;
  const recognition = new Ctor();
  recognition.continuous = true;
  recognition.interimResults = true;
  recognition.lang = SPEECH_RECOGNITION_LANG[language];
  return recognition;
}

/** "good" + "food" needs a space. Chinese and Thai pieces of one recording join as the browser gives them. */
function joinPiece(text: string, piece: string) {
  return /[A-Za-z0-9,.!?]$/.test(text) && /^[A-Za-z0-9]/.test(piece) ? `${text} ${piece}` : `${text}${piece}`;
}

/**
 * One recording's results as text. Chrome on Android sends each finished result again with the words before it
 * ("很好", then "很好吃"), so a result that starts with the previous one replaces it instead of repeating it.
 */
export function transcriptOf(event: SpeechRecognitionEventLike) {
  const pieces: string[] = [];
  for (let index = 0; index < event.results.length; index += 1) {
    const piece = event.results[index]?.[0]?.transcript ?? "";
    const words = piece.trim().toLowerCase();
    if (!words) continue;
    const previous = pieces.at(-1)?.trim().toLowerCase();
    if (previous && words.startsWith(previous)) pieces[pieces.length - 1] = piece;
    else pieces.push(piece);
  }
  return pieces.reduce(joinPiece, "");
}
