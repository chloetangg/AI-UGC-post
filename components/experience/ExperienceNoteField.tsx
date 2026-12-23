"use client";

import { useEffect, useRef, useState } from "react";
import { Mic } from "lucide-react";
import { Textarea } from "@/components/ui/textarea";
import { useLanguage } from "@/components/providers/language-provider";
import { appendSpokenText } from "@/lib/speech/append-transcript";
import { simplifyChineseIfPresent } from "@/lib/speech/to-simplified";
import {
  canUseLiveSpeech,
  createLiveSpeechRecognition,
  transcriptOf,
  type LiveSpeechRecognition,
} from "@/lib/speech/web-speech";
import { cn } from "@/lib/utils";

type VoiceError = "permission" | "recognize" | "unsupported" | null;

export function ExperienceNoteField({
  value,
  placeholder,
  invalid,
  onChange,
}: {
  value: string;
  placeholder: string;
  invalid?: boolean;
  onChange: (value: string) => void;
}) {
  const { language, t } = useLanguage();
  const valueRef = useRef(value);
  const onChangeRef = useRef(onChange);
  const recognitionRef = useRef<LiveSpeechRecognition | null>(null);
  const listeningRef = useRef(false);
  const baseTextRef = useRef("");
  /** The text this field last wrote, to notice typing in between. */
  const publishedRef = useRef("");
  /** What the current recording has said, and the part of it already kept before the guest edited the text. */
  const heardRef = useRef("");
  const skipRef = useRef("");
  const networkFailsRef = useRef(0);
  const [listening, setListening] = useState(false);
  const [error, setError] = useState<VoiceError>(null);

  valueRef.current = value;
  onChangeRef.current = onChange;

  /** Stop following a recording. Nothing it still sends can reach the text. */
  function release() {
    const recognition = recognitionRef.current;
    recognitionRef.current = null;
    if (!recognition) return;
    recognition.onresult = null;
    recognition.onerror = null;
    recognition.onend = null;
    try {
      recognition.abort();
    } catch {
      /* already stopped */
    }
  }

  function fail(reason: VoiceError) {
    listeningRef.current = false;
    setListening(false);
    setError(reason);
  }

  /** The browser still sends the finished wording of the last words, so the recording is followed until it ends. */
  function stopListening() {
    listeningRef.current = false;
    setListening(false);
    try {
      recognitionRef.current?.stop();
    } catch {
      /* already stopped */
    }
  }

  function startListening() {
    if (listeningRef.current) return;
    release();
    const recognition = canUseLiveSpeech() ? createLiveSpeechRecognition(language) : null;
    if (!recognition) {
      setError("unsupported");
      return;
    }

    baseTextRef.current = valueRef.current;
    publishedRef.current = valueRef.current;
    heardRef.current = "";
    networkFailsRef.current = 0;
    setError(null);

    recognition.onresult = (event) => {
      networkFailsRef.current = 0;
      // Typed or deleted text wins: carry on from what is in the box now.
      if (valueRef.current !== publishedRef.current) {
        if (!listeningRef.current) return;
        baseTextRef.current = valueRef.current;
            skipRef.current = heardRef.current;
      }
      const heard = transcriptOf(event);
      heardRef.current = heard;
      const fresh = heard.slice(skipRef.current.length);
      const next = appendSpokenText(baseTextRef.current, simplifyChineseIfPresent(fresh));
      publishedRef.current = next;
      valueRef.current = next;
      onChangeRef.current(next);
    };

    recognition.onerror = (event) => {
      if (event.error === "no-speech" || event.error === "aborted") return;
      if (event.error === "not-allowed" || event.error === "audio-capture") fail("permission");
      else if (event.error === "service-not-allowed" || event.error === "language-not-supported") fail("unsupported");
      else if (event.error === "network") {
        networkFailsRef.current += 1;
        if (networkFailsRef.current >= 3) fail("recognize");
      }
    };

    // Phones end a recording at every pause. Keep all the words so far, finished or not, and listen on.
    recognition.onend = () => {
      if (!listeningRef.current) {
        recognitionRef.current = null;
        return;
      }
      baseTextRef.current = valueRef.current;
      publishedRef.current = valueRef.current;
      heardRef.current = "";
      skipRef.current = "";
      try {
        recognition.start();
      } catch {
        listeningRef.current = false;
        setListening(false);
      }
    };

    skipRef.current = "";
    recognitionRef.current = recognition;
    listeningRef.current = true;
    setListening(true);
    try {
      recognition.start();
    } catch {
      recognitionRef.current = null;
      fail("unsupported");
    }
  }

  // The recording is tied to the page's language. After a switch, end it so the next one starts in the new language.
  useEffect(() => {
    return () => {
      listeningRef.current = false;
      setListening(false);
      release();
    };
  }, [language]);

  function handleMicClick() {
    if (listening) {
      stopListening();
      return;
    }
    startListening();
  }

  const errorMessage =
    error === "permission"
      ? t.experience.q7MicPermission
      : error === "unsupported"
        ? t.experience.q7MicUnsupported
        : error === "recognize"
          ? t.experience.q7MicError
          : null;

  return (
    <div className="space-y-2">
      <div className="relative">
        <Textarea
          value={value}
          placeholder={placeholder}
          aria-invalid={invalid}
          className="resize-none pb-14 pr-14"
          onChange={(event) => onChange(event.target.value)}
        />
        <button
          type="button"
          aria-label={listening ? t.experience.q7MicStop : t.experience.q7MicLabel}
          aria-pressed={listening}
          className={cn(
            "absolute bottom-2.5 right-2.5 flex size-11 items-center justify-center rounded-full border shadow-sm transition-colors",
            "focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:outline-none",
            listening
              ? "border-red-500 bg-red-500 text-white"
              : "border-border bg-card text-foreground hover:bg-muted",
          )}
          onClick={handleMicClick}
        >
          {listening ? <span className="size-3.5 rounded-sm bg-white" /> : <Mic className="size-5" />}
        </button>
      </div>
      {listening ? (
        <p className="text-sm font-medium text-foreground" aria-live="polite">
          {t.experience.q7MicListening}{" "}
          <button type="button" className="underline underline-offset-2" onClick={stopListening}>
            {t.experience.q7MicStop}
          </button>
        </p>
      ) : null}
      {errorMessage ? (
        <p className="text-sm text-destructive" role="alert">
          {errorMessage}
        </p>
      ) : null}
    </div>
  );
}
