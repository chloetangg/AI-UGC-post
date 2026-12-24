import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageTitle } from "@/components/campaign/PageTitle";
import { brandPrivacyText } from "@/lib/brands/privacy";
import { brandForRequest } from "@/lib/brands/registry";
import { UI_LANGUAGES, type UiLanguage } from "@/lib/brands/types";
import { cn } from "@/lib/utils";
import { BrandShell } from "../brand-shell";

export const dynamic = "force-dynamic";

type Props = {
  params: Promise<{ brandId: string }>;
  searchParams: Promise<{ lang?: string }>;
};

const LANGUAGES = [
  ["en", "EN"],
  ["zh", "中文"],
  ["th", "ไทย"],
] as const;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const brand = brandForRequest((await params).brandId);
  return brand ? { title: `Privacy · ${brand.displayName}`, robots: { index: false } } : {};
}

/** Privacy notice for the guest page: /b/<brandId>/privacy?lang=zh|en|th. Opened in a new tab so the form keeps its answers. */
export default async function BrandPrivacyPage({ params, searchParams }: Props) {
  const brand = brandForRequest((await params).brandId);
  if (!brand) notFound();
  const requested = (await searchParams).lang;
  const lang: UiLanguage = UI_LANGUAGES.includes(requested as UiLanguage)
    ? (requested as UiLanguage)
    : brand.defaultUiLanguage;
  const text = brandPrivacyText(lang, brand.displayName);

  return (
    <div className="flex flex-1 flex-col" lang={lang === "zh" ? "zh-Hans" : lang}>
      <BrandShell
        name={brand.displayName}
        detail={brand.headerSub}
        aside={
          <nav className="flex shrink-0 items-center gap-1 text-[11px] font-semibold tracking-[0.06em]" aria-label="Language">
            {LANGUAGES.map(([code, label]) => (
              <Link
                key={code}
                href={`/b/${brand.id}/privacy?lang=${code}`}
                aria-current={code === lang ? "page" : undefined}
                replace
                className={cn("px-1 py-1", code === lang ? "text-primary" : "text-muted-foreground")}
              >
                {label}
              </Link>
            ))}
          </nav>
        }
      >
        <PageTitle title={text.title} subtitle={text.subtitle} />
        <div className="space-y-6 pb-8">
          {text.sections.map((section, index) => (
            <section key={index} className="space-y-2">
              {section.title ? <h2 className="text-base font-semibold text-foreground">{section.title}</h2> : null}
              <div className="space-y-2 text-sm leading-relaxed text-muted-foreground">
                {section.body ? <p>{section.body}</p> : null}
                {section.items ? (
                  <ul className="list-disc space-y-1 pl-5">
                    {section.items.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                ) : null}
              </div>
            </section>
          ))}
        </div>
      </BrandShell>
    </div>
  );
}
