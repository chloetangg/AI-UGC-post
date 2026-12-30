"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import { Input } from "@/components/ui/input";
import { menuOptionClass, menuPanelClass, menuTriggerClass } from "@/components/ui/menu-select";
import type { BrandConfig, UiLanguage } from "@/lib/brands/types";
import { COUNTRY_CALLING_CODES, countryDisplayName } from "@/lib/country-calling-codes";
import { cn } from "@/lib/utils";

/** The Baan Ying names first: the browser's own differ per phone, such as 中国大陆 on an iPhone. */
function regionName(code: string, lang: UiLanguage) {
  const country = COUNTRY_CALLING_CODES.find((item) => item.iso2 === code);
  if (country) return countryDisplayName(country, lang);
  try {
    return new Intl.DisplayNames([lang === "zh" ? "zh-Hans" : lang], { type: "region" }).of(code) ?? code;
  } catch {
    return code;
  }
}

/** Q5. Same look as components/customer/OriginCityField.tsx, with the brand's own country list and ISO codes. */
export function CountryField({
  brand,
  lang,
  value,
  invalid,
  label,
  noMatches,
  onChange,
}: {
  brand: BrandConfig;
  lang: UiLanguage;
  value: string | null;
  invalid?: boolean;
  label: string;
  noMatches: string;
  onChange: (code: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const rootRef = useRef<HTMLDivElement>(null);

  const groups = useMemo(() => {
    const wanted = query.trim().toLowerCase();
    const matches = (code: string) =>
      !wanted || code.toLowerCase() === wanted || [lang, "en" as const].some((l) => regionName(code, l).toLowerCase().includes(wanted));
    const rest = brand.q5Others.filter(matches);
    rest.sort((a, b) => regionName(a, lang).localeCompare(regionName(b, lang), lang));
    return { pinned: brand.q5QuickPicks.filter(matches), rest };
  }, [brand, lang, query]);

  useEffect(() => {
    if (!open) return;
    const close = () => {
      setOpen(false);
      setQuery("");
    };
    const onPointer = (event: PointerEvent) => {
      if (event.target instanceof Node && !rootRef.current?.contains(event.target)) close();
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const option = (code: string) => (
    <li key={code}>
      <button
        type="button"
        role="option"
        aria-selected={value === code}
        className={menuOptionClass(value === code)}
        onClick={() => {
          onChange(code);
          setOpen(false);
          setQuery("");
        }}
      >
        {regionName(code, lang)}
      </button>
    </li>
  );

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        aria-label={value ? `${label} ${regionName(value, lang)}` : label}
        aria-expanded={open}
        aria-haspopup="listbox"
        className={cn(menuTriggerClass, "w-full px-4", invalid && "border-destructive ring-2 ring-destructive/15")}
        onClick={() => setOpen((current) => !current)}
      >
        <span className={cn("min-w-0 flex-1 truncate text-left", value ? "text-foreground" : "text-muted-foreground/80")}>
          {value ? regionName(value, lang) : label}
        </span>
        <ChevronDown className={cn("size-4 shrink-0 text-muted-foreground", open && "rotate-180")} />
      </button>
      {open ? (
        <div className={menuPanelClass}>
          <div className="border-b border-border p-2">
            <Input
              autoFocus
              value={query}
              placeholder={label}
              className="h-10"
              onChange={(event) => setQuery(event.target.value)}
            />
          </div>
          <ul role="listbox" className="max-h-[min(16rem,50vh)] overflow-y-auto py-1">
            {groups.pinned.map(option)}
            {groups.pinned.length && groups.rest.length ? (
              <li role="separator" className="my-1.5 border-t border-border" />
            ) : null}
            {groups.rest.map(option)}
            {groups.pinned.length + groups.rest.length === 0 ? (
              <li className="px-4 py-3 text-sm text-muted-foreground">{noMatches}</li>
            ) : null}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
