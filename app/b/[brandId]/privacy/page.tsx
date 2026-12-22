import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { brandPrivacyText } from "@/lib/brands/privacy";
import { brandForRequest } from "@/lib/brands/registry";
import { UI_LANGUAGES, type UiLanguage } from "@/lib/brands/types";
import { brandThemeStyle } from "../theme";
import styles from "../brand.module.css";

export const dynamic = "force-dynamic";

type Props = {
  params: Promise<{ brandId: string }>;
  searchParams: Promise<{ lang?: string }>;
};

const LANGUAGE_LABEL: Record<UiLanguage, string> = { en: "EN", th: "ไทย", zh: "中文" };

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
    <div className={styles.page} style={brandThemeStyle(brand)} lang={lang === "zh" ? "zh-Hans" : lang}>
      <header className={styles.header}>
        <div className={styles.top}>
          <div className={styles.brand}>
            {brand.displayName}
            <small>{brand.headerSub}</small>
          </div>
          <nav className={styles.langs} aria-label="Language">
            {(["en", "th", "zh"] as const).map((code) => (
              <Link
                key={code}
                href={`/b/${brand.id}/privacy?lang=${code}`}
                aria-current={code === lang ? "page" : undefined}
                replace
              >
                {LANGUAGE_LABEL[code]}
              </Link>
            ))}
          </nav>
        </div>
        <div className={styles.hero}>
          <h1>{text.title}</h1>
          <p>{text.subtitle}</p>
        </div>
      </header>
      <main className={styles.main}>
        <article className={`${styles.section} ${styles.privacy}`}>
          {text.sections.map((section, index) => (
            <section key={index}>
              {section.title ? <h2>{section.title}</h2> : null}
              {section.body ? <p>{section.body}</p> : null}
              {section.items ? (
                <ul>
                  {section.items.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              ) : null}
            </section>
          ))}
        </article>
      </main>
    </div>
  );
}
