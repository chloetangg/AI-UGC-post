"use client";

import type { ReactNode, Ref } from "react";
import { ExperienceNoteField } from "@/components/experience/ExperienceNoteField";
import { ChoiceChip } from "@/components/preferences/ChoiceChip";
import { useLanguage } from "@/components/providers/language-provider";
import { Input } from "@/components/ui/input";
import { MenuSelect } from "@/components/ui/menu-select";
import { countWords, OTHER_MAX_LENGTH, OVER_RANGE, Q3_MAX_LENGTH, type BrandAnswers } from "@/lib/brands/answers";
import type { BrandConfig, BrandOption, PostLanguage, UiLanguage } from "@/lib/brands/types";
import { interpolate } from "@/lib/i18n";
import { amountFromCents, centsFromCurrencyInput, formatMealExpense } from "@/lib/meal-expense";
import { CountryField } from "./country-field";
import { PhotoField, type Photo } from "./photo-field";

export type ReviewFormState = Omit<BrandAnswers, "uiLanguage">;
type Question = "q1" | "q2" | "q3" | "q4" | "q5" | "q6" | "q7";

const POST_LANGUAGE_OPTIONS = [
  { value: "zh", label: "中文" },
  { value: "en", label: "English" },
  { value: "th", label: "ไทย" },
];

export function emptyForm(brand: BrandConfig): ReviewFormState {
  return {
    postLanguage: brand.defaultPostLanguage,
    q1: [],
    q2: [],
    q2Other: "",
    q3: "",
    q4: "",
    q4Other: "",
    q5: "",
    q6: "",
    q6Amount: null,
    q8: "",
  };
}

/** Questions still without a full answer, in page order. */
export function unanswered(brand: BrandConfig, form: ReviewFormState, photoCount: number, lang: UiLanguage): Question[] {
  const answered: [Question, boolean][] = [
    ["q1", form.q1.length > 0],
    ["q2", form.q2.length > 0 && (!form.q2.includes("Others") || Boolean(form.q2Other.trim()))],
    ["q3", countWords(form.q3, lang) >= brand.q3MinWords],
    ["q4", form.q4 !== "" && (form.q4 !== "Others" || Boolean(form.q4Other.trim()))],
    ["q6", form.q6 !== "" && (form.q6 !== OVER_RANGE || Boolean(form.q6Amount))],
    ["q5", form.q5 !== ""],
    ["q7", photoCount > 0],
  ];
  return answered.filter(([, done]) => !done).map(([question]) => question);
}

function toggle(list: string[], value: string) {
  return list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
}

/** The page of app/c/[campaignId]/experience, with the brand's questions and the README's post language. */
export function ReviewForm({
  ref,
  brand,
  form,
  photos,
  touched,
  onChange,
  onAddPhotos,
  onRemovePhoto,
  onRestoreMic,
  micRestored,
}: {
  ref: Ref<HTMLDivElement>;
  brand: BrandConfig;
  form: ReviewFormState;
  photos: Photo[];
  touched: boolean;
  onChange: (next: Partial<ReviewFormState>) => void;
  onAddPhotos: (files: File[]) => { added: number; rejected: number };
  onRemovePhoto: (id: string) => void;
  onRestoreMic: () => Promise<void>;
  micRestored: boolean;
}) {
  const { language: lang, t } = useLanguage();
  const text = brand.ui[lang];
  const missing = touched ? unanswered(brand, form, photos.length, lang) : [];
  const error = (question: Question, message: string) =>
    missing.includes(question) ? (
      <p className="text-sm text-destructive" role="alert">
        {message}
      </p>
    ) : null;
  const chips = (options: BrandOption[], selected: (value: string) => boolean, pick: (value: string) => void) => (
    <div className="flex flex-wrap gap-2">
      {options.map((option) => (
        <ChoiceChip key={option.en} label={option[lang]} selected={selected(option.en)} onClick={() => pick(option.en)} />
      ))}
    </div>
  );

  return (
    <div ref={ref} className="space-y-7 pb-28">
      <div className="flex items-center gap-4 rounded-3xl bg-accent/70 p-4 text-accent-foreground">
        <strong className="shrink-0 font-display text-[2rem] font-normal leading-none">{brand.rewardBadge}</strong>
        <span className="text-sm leading-relaxed">{text.rewardLine}</span>
      </div>

      <Section id="q1" title={text.q1} hint={text.many}>
        {chips(brand.q1, (value) => form.q1.includes(value), (value) => onChange({ q1: toggle(form.q1, value) }))}
        {error("q1", t.experience.chooseManyError)}
      </Section>

      <Section id="q2" title={text.q2} hint={text.many}>
        {chips(brand.q2, (value) => form.q2.includes(value), (value) =>
          onChange({ q2: toggle(form.q2, value), ...(value === "Others" ? { q2Other: "" } : {}) }),
        )}
        {form.q2.includes("Others") ? (
          <Input
            value={form.q2Other}
            placeholder={t.experience.q5OthersPlaceholder}
            aria-label={t.experience.q5OthersPlaceholder}
            aria-invalid={missing.includes("q2")}
            maxLength={OTHER_MAX_LENGTH}
            onChange={(event) => onChange({ q2Other: event.target.value })}
          />
        ) : null}
        {error("q2", form.q2.length ? t.experience.othersError : t.experience.chooseManyError)}
      </Section>

      <Section id="q3" title={text.q3} hint={text.q3Hint}>
        <ExperienceNoteField
          value={form.q3}
          placeholder={text.q3Placeholder}
          invalid={missing.includes("q3")}
          onChange={(value) => onChange({ q3: value.slice(0, Q3_MAX_LENGTH) })}
          onRestoreMic={onRestoreMic}
          micRestored={micRestored}
        />
        <p className="text-sm text-muted-foreground">
          {interpolate(t.experience.q7Hint, { count: countWords(form.q3, lang) })}
        </p>
        {error("q3", t.experience.q7Error)}
      </Section>

      <Section id="q4" title={text.q4}>
        {chips(brand.q4, (value) => form.q4 === value, (value) =>
          onChange({ q4: form.q4 === value ? "" : value, q4Other: "" }),
        )}
        {form.q4 === "Others" ? (
          <Input
            value={form.q4Other}
            placeholder={t.experience.qSourceOthersPlaceholder}
            aria-label={t.experience.qSourceOthersPlaceholder}
            aria-invalid={missing.includes("q4")}
            maxLength={OTHER_MAX_LENGTH}
            onChange={(event) => onChange({ q4Other: event.target.value })}
          />
        ) : null}
        {error("q4", form.q4 ? t.experience.othersError : t.experience.chooseOneError)}
      </Section>

      <Section id="q6" title={text.q6}>
        <div className="flex flex-wrap items-start gap-2">
          {brand.q6.map((range) => (
            <ChoiceChip
              key={range}
              label={range}
              selected={form.q6 === range}
              onClick={() => onChange({ q6: range, q6Amount: range === form.q6 ? form.q6Amount : null })}
            />
          ))}
        </div>
        {form.q6 === OVER_RANGE ? (
          <Input
            inputMode="numeric"
            autoComplete="off"
            placeholder={t.experience.qExpenseOverPlaceholder}
            aria-label={t.experience.qExpenseOverPlaceholder}
            aria-invalid={missing.includes("q6")}
            value={formatMealExpense(form.q6Amount)}
            onChange={(event) => {
              const cents = centsFromCurrencyInput(event.target.value);
              onChange({ q6Amount: cents ? amountFromCents(cents) : null });
            }}
          />
        ) : null}
        {error("q6", form.q6 ? t.experience.qExpenseOverPlaceholder : t.experience.qExpenseError)}
      </Section>

      <Section id="q5" title={text.q5}>
        <CountryField
          brand={brand}
          lang={lang}
          value={form.q5 || null}
          invalid={missing.includes("q5")}
          label={text.q5}
          noMatches={t.customer.locationNoMatches}
          onChange={(q5) => onChange({ q5 })}
        />
        {error("q5", t.customer.errors.location)}
      </Section>

      <Section id="q8" title={text.q8} optional={t.common.optional}>
        <Input
          value={form.q8}
          aria-label={text.q8}
          autoComplete="off"
          placeholder={text.q8Placeholder}
          maxLength={brand.q8MaxLength}
          onChange={(event) => onChange({ q8: event.target.value })}
        />
      </Section>

      <Section id="postLanguage" title={text.postLanguage}>
        <MenuSelect
          value={form.postLanguage}
          placeholder={text.postLanguage}
          aria-label={text.postLanguage}
          options={POST_LANGUAGE_OPTIONS}
          onChange={(value) => onChange({ postLanguage: value as PostLanguage })}
        />
      </Section>

      <Section id="q7" title={text.q7} hint={text.q7Hint}>
        <PhotoField photos={photos} text={text} onAdd={onAddPhotos} onRemove={onRemovePhoto} />
        {error("q7", t.upload.requiredError)}
      </Section>
    </div>
  );
}

function Section({
  id,
  title,
  hint,
  optional,
  children,
}: {
  id: string;
  title: string;
  hint?: string;
  optional?: string;
  children: ReactNode;
}) {
  return (
    <section data-question={id} className="scroll-mt-4 space-y-3">
      <div>
        <h2 className="text-base font-semibold">
          {title}
          {optional ? <span className="font-normal text-muted-foreground"> {optional}</span> : null}
        </h2>
        {hint ? <p className="text-sm text-muted-foreground">{hint}</p> : null}
      </div>
      {children}
    </section>
  );
}
