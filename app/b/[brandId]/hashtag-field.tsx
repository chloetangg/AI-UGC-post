"use client";

import { useState } from "react";
import { X } from "lucide-react";
import { useT } from "@/components/providers/language-provider";
import { Input } from "@/components/ui/input";
import type { BrandConfig } from "@/lib/brands/types";

/** Same as components/result/HashtagEditor.tsx, which only accepts the Baan Ying hashtags. */
export function HashtagField({
  brand,
  value,
  onChange,
}: {
  brand: BrandConfig;
  value: string[];
  onChange: (value: string[]) => void;
}) {
  const t = useT();
  const [draft, setDraft] = useState("");
  const { fixed, pool, pickFromPool } = brand.hashtags;
  const max = fixed.length + pickFromPool;

  function addTag() {
    const name = draft.trim().replace(/^#+/, "").toLowerCase();
    const tag = [...fixed, ...pool].find((item) => item.toLowerCase() === `#${name}`);
    setDraft("");
    if (tag && !value.includes(tag) && value.length < max) onChange([...value, tag]);
  }

  return (
    <section className="space-y-3">
      <h2 className="text-base font-semibold">{t.result.hashtags}</h2>
      <div className="flex flex-wrap gap-2">
        {value.map((tag) => (
          <span
            key={tag}
            className="inline-flex items-center gap-1 rounded-full bg-accent px-3 py-1.5 text-sm font-medium text-accent-foreground"
          >
            {tag}
            {fixed.includes(tag) ? null : (
              <button
                type="button"
                onClick={() => onChange(value.filter((item) => item !== tag))}
                aria-label={`Remove ${tag}`}
                className="text-muted-foreground hover:text-foreground"
              >
                <X className="size-3.5" />
              </button>
            )}
          </span>
        ))}
      </div>
      <Input
        value={draft}
        placeholder={t.result.addHashtag}
        disabled={value.length >= max}
        onChange={(event) => setDraft(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " " || event.key === ",") {
            event.preventDefault();
            addTag();
          }
        }}
        onBlur={addTag}
      />
    </section>
  );
}
