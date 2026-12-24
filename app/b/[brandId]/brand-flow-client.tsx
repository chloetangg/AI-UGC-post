"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { compressPhotosForGenerate } from "@/lib/compress-photo";
import { fetchWithBackup } from "@/lib/fetch-with-backup";
import { countWords, type BrandAnswers } from "@/lib/brands/answers";
import { dianpingShopUrl } from "@/lib/brands/dianping";
import { brandPrivacyText } from "@/lib/brands/privacy";
import type { BrandConfig, BrandOption, PostLanguage, UiLanguage } from "@/lib/brands/types";
import { drawBrandCover } from "./cover";
import { notoSansSc, notoSansThai, spaceGrotesk } from "./fonts";
import { brandThemeStyle } from "./theme";
import styles from "./brand.module.css";

type Photo = { file: File; url: string };
type Post = { title: string; body: string; cover: string[]; hashtags: string[] };
type Step = 0 | 1 | 2 | 3;

const MAX_PHOTOS = 5;
const PHOTO_TYPES = /^image\/(jpeg|png|webp)$/;

function label(option: BrandOption, lang: UiLanguage) {
  return option[lang];
}

const noopSubscribe = () => () => {};

/** crypto.randomUUID only exists on https and localhost; a phone testing over the local network has neither. */
function newId() {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/** Country names come from the browser (as on the test page); the server renders the ISO code until then. */
function useInBrowser() {
  return useSyncExternalStore(noopSubscribe, () => true, () => false);
}

/** Names the brand sheets spell differently from the browser. */
const REGION_NAMES: Record<UiLanguage, Record<string, string>> = {
  zh: { HK: "中国香港", MO: "中国澳门", TW: "中国台湾" },
  en: { HK: "Hong Kong" },
  th: { HK: "ฮ่องกง" },
};

function regionName(code: string, lang: UiLanguage, inBrowser = true) {
  // Codes only until the browser takes over: names sort differently on the server.
  if (!inBrowser) return code;
  const fixed = REGION_NAMES[lang][code];
  if (fixed) return fixed;
  try {
    return new Intl.DisplayNames([lang === "zh" ? "zh-Hans" : lang], { type: "region" }).of(code) ?? code;
  } catch {
    return code;
  }
}

export function BrandFlowClient({ brand }: { brand: BrandConfig }) {
  const [lang, setLang] = useState<UiLanguage>(brand.defaultUiLanguage);
  const [step, setStep] = useState<Step>(0);
  const [q4, setQ4] = useState<string | null>(null);
  const [q5, setQ5] = useState<string | null>(null);
  const [q6, setQ6] = useState<string | null>(null);
  const [q1, setQ1] = useState<string[]>([]);
  const [q2, setQ2] = useState<string[]>([]);
  const [q3, setQ3] = useState("");
  const [q8, setQ8] = useState("");
  const [postLanguage, setPostLanguage] = useState<PostLanguage>(brand.defaultPostLanguage);
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [error, setError] = useState("");
  const [post, setPost] = useState<Post | null>(null);
  const [generating, setGenerating] = useState(false);
  const [redeemCode, setRedeemCode] = useState<string | null>(null);
  const [saveFailed, setSaveFailed] = useState(false);
  const [coverUrl, setCoverUrl] = useState<string | null>(null);
  const [copyLabel, setCopyLabel] = useState("");
  const [saveLabel, setSaveLabel] = useState("");
  const [dianpingOpened, setDianpingOpened] = useState(false);
  const coverBlob = useRef<Blob | null>(null);
  /** One id per guest, kept for every regenerate so the guest keeps one redeem code. */
  const submissionId = useRef<string | null>(null);
  /** Only the reply to the latest tap is shown. */
  const latestRequest = useRef(0);

  const inBrowser = useInBrowser();
  const t = brand.ui[lang];
  const privacy = brandPrivacyText(lang, brand.displayName);
  const words = countWords(q3, lang);

  useEffect(() => {
    document.documentElement.lang = lang === "zh" ? "zh-Hans" : lang;
  }, [lang]);

  useEffect(() => () => photos.forEach((photo) => URL.revokeObjectURL(photo.url)), []); // eslint-disable-line react-hooks/exhaustive-deps

  const otherCountries = useMemo(
    () =>
      brand.q5Others
        .map((code) => [code, regionName(code, lang, inBrowser)] as const)
        .sort((a, b) => a[1].localeCompare(b[1])),
    [brand.q5Others, lang, inBrowser],
  );

  function go(next: Step) {
    if (next > step) {
      if (step === 0 && (!q4 || !q5 || !q6)) return setError(t.needAnswer);
      if (step === 1 && (!q1.length || !q2.length || words < brand.q3MinWords)) return setError(t.needAnswer);
      if (step === 2 && !photos.length) return setError(t.needPhoto);
    }
    setError("");
    setStep(next);
    window.scrollTo({ top: 0, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }

  function toggle(list: string[], value: string) {
    return list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
  }

  function addFiles(list: FileList | null) {
    if (!list) return;
    setError("");
    const next = [...photos];
    for (const file of Array.from(list)) {
      if (!PHOTO_TYPES.test(file.type)) continue;
      if (next.length >= MAX_PHOTOS) {
        setError(t.maxPhotos);
        break;
      }
      next.push({ file, url: URL.createObjectURL(file) });
    }
    setPhotos(next);
  }

  function removePhoto(index: number) {
    URL.revokeObjectURL(photos[index].url);
    setPhotos(photos.filter((_, i) => i !== index));
  }

  async function generate() {
    if (!photos.length) return setError(t.needPhoto);
    setError("");
    setPost(null);
    setCoverUrl(null);
    setStep(3);
    setGenerating(true);
    const ticket = ++latestRequest.current;
    submissionId.current ??= newId();
    const answers: BrandAnswers = { uiLanguage: lang, postLanguage, q4: q4!, q5: q5!, q6: q6!, q1, q2, q3, q8 };
    try {
      const form = new FormData();
      form.set(
        "payload",
        JSON.stringify({ answers, submissionId: submissionId.current, requestId: newId() }),
      );
      for (const file of await compressPhotosForGenerate(photos.map((photo) => photo.file))) {
        form.append("photos", file);
      }
      // Same timing as the Baan Ying generate request: a lost reply is sent again after 20 s, and given up after 60 s.
      const response = await fetchWithBackup(
        `/api/b/${brand.id}/generate`,
        { method: "POST", body: form },
        { backupAfterMs: 20_000, giveUpAfterMs: 60_000 },
      );
      if (ticket !== latestRequest.current) return;
      const data = (await response.json().catch(() => ({}))) as {
        post?: Post;
        redeemCode?: string | null;
        error?: string;
      };
      if (!response.ok || !data.post) {
        setError(response.status === 429 ? t.limit : t.fail);
        return;
      }
      setPost(data.post);
      setRedeemCode(data.redeemCode ?? redeemCode);
      setSaveFailed(!data.redeemCode && !redeemCode);
      setCopyLabel("");
      setSaveLabel("");
      setDianpingOpened(false);
      const blob = await drawBrandCover({
        style: brand.cover,
        photoUrl: photos[0]?.url ?? null,
        lines: data.post.cover.length ? data.post.cover : [data.post.title],
        displayFont: spaceGrotesk.style.fontFamily,
        textFont: `${notoSansSc.style.fontFamily}, ${notoSansThai.style.fontFamily}, sans-serif`,
      });
      coverBlob.current = blob;
      setCoverUrl((old) => {
        if (old) URL.revokeObjectURL(old);
        return blob ? URL.createObjectURL(blob) : null;
      });
    } catch {
      if (ticket === latestRequest.current) setError(t.fail);
    } finally {
      if (ticket === latestRequest.current) setGenerating(false);
    }
  }

  async function copyPost() {
    if (!post) return;
    const text = `${post.title}\n\n${post.body}\n\n${post.hashtags.join(" ")}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopyLabel(t.copied);
      window.setTimeout(() => setCopyLabel(""), 1800);
    } catch {
      setCopyLabel("");
    }
  }

  /** Dianping takes the text without hashtags, as on the Baan Ying share page. The link itself opens the shop. */
  function copyForDianping() {
    if (!post) return;
    navigator.clipboard?.writeText(post.body).catch(() => {});
    setDianpingOpened(true);
  }

  async function saveCover() {
    const blob = coverBlob.current;
    if (!blob) return setSaveLabel(t.longPressToSave);
    const file = new File([blob], brand.cover.fileName, { type: "image/jpeg" });
    try {
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file] });
        return setSaveLabel(t.saved);
      }
    } catch (err) {
      if ((err as Error).name === "AbortError") return;
    }
    if (coverUrl) {
      const a = document.createElement("a");
      a.href = coverUrl;
      a.download = brand.cover.fileName;
      a.click();
      setSaveLabel(t.saved);
    } else {
      setSaveLabel(t.longPressToSave);
    }
  }

  const chip = (selected: boolean, text: string, onClick: () => void, key: string) => (
    <button key={key} type="button" aria-pressed={selected} onClick={onClick}>
      {text}
    </button>
  );

  return (
    <div className={styles.page} style={brandThemeStyle(brand)}>
      <div className={styles.testbar}>Preview for internal testing · not live yet</div>
      <header className={styles.header}>
        <div className={styles.top}>
          <div className={styles.brand}>
            {brand.displayName}
            <small>{brand.headerSub}</small>
          </div>
          <div className={styles.langs} role="group" aria-label="Language">
            {(["en", "th", "zh"] as const).map((code) => (
              <button key={code} type="button" aria-pressed={lang === code} onClick={() => setLang(code)}>
                {code === "en" ? "EN" : code === "th" ? "ไทย" : "中文"}
              </button>
            ))}
          </div>
        </div>
        <div className={styles.hero}>
          <h1>{t.h1}</h1>
          <p>{t.sub}</p>
          <div className={styles.reward}>
            <b>{brand.rewardBadge}</b>
            <span>{t.rewardLine}</span>
          </div>
        </div>
      </header>

      <main className={styles.main}>
        <div className={styles.steps}>
          {t.steps.map((name, i) => (
            <div key={name} className={i === step ? styles.on : i < step ? styles.done : ""}>
              {name}
            </div>
          ))}
        </div>

        {step === 0 && (
          <section className={styles.section}>
            <div className={styles.q}>
              <h3>{t.q4}</h3>
              <p className={styles.hint}>{t.one}</p>
              <div className={styles.chips}>
                {brand.q4.map((o) => chip(q4 === o.en, label(o, lang), () => { setQ4(o.en); setError(""); }, o.en))}
              </div>
            </div>
            <div className={styles.q}>
              <h3>{t.q5}</h3>
              <p className={styles.hint}>{t.one}</p>
              <div className={styles.chips}>
                {brand.q5QuickPicks.map((code) =>
                  chip(q5 === code, regionName(code, lang, inBrowser), () => { setQ5(code); setError(""); }, code),
                )}
              </div>
              <select
                className={styles.field}
                aria-label={t.otherCountry}
                value={q5 && !brand.q5QuickPicks.includes(q5) ? q5 : ""}
                onChange={(e) => { if (e.target.value) { setQ5(e.target.value); setError(""); } }}
              >
                <option value="">{t.otherCountry}</option>
                {otherCountries.map(([code, name]) => (
                  <option key={code} value={code}>{name}</option>
                ))}
              </select>
            </div>
            <div className={styles.q}>
              <h3>{t.q6}</h3>
              <p className={styles.hint}>{t.one}</p>
              <div className={styles.chips}>
                {brand.q6.map((v) => chip(q6 === v, v, () => { setQ6(v); setError(""); }, v))}
              </div>
            </div>
            <p className={styles.err} role="alert">{error}</p>
            <div className={styles.nav}>
              <button type="button" className={styles.btn} onClick={() => go(1)}>{t.next}</button>
            </div>
          </section>
        )}

        {step === 1 && (
          <section className={styles.section}>
            <div className={styles.q}>
              <h3>{t.q1}</h3>
              <p className={styles.hint}>{t.many}</p>
              <div className={styles.chips}>
                {brand.q1.map((o) => chip(q1.includes(o.en), label(o, lang), () => { setQ1(toggle(q1, o.en)); setError(""); }, o.en))}
              </div>
            </div>
            <div className={styles.q}>
              <h3>{t.q2}</h3>
              <p className={styles.hint}>{t.many}</p>
              <div className={styles.chips}>
                {brand.q2.map((o) => chip(q2.includes(o.en), label(o, lang), () => { setQ2(toggle(q2, o.en)); setError(""); }, o.en))}
              </div>
            </div>
            <div className={styles.q}>
              <h3><label htmlFor="q3">{t.q3}</label></h3>
              <p className={styles.hint}>{t.q3Hint}</p>
              <textarea
                id="q3"
                className={styles.field}
                placeholder={t.q3Placeholder}
                value={q3}
                maxLength={1500}
                onChange={(e) => { setQ3(e.target.value); setError(""); }}
              />
              <div className={`${styles.count} ${words >= brand.q3MinWords ? styles.ok : ""}`}>
                {words} / {brand.q3MinWords} {t.words}
              </div>
            </div>
            <p className={styles.err} role="alert">{error}</p>
            <div className={styles.nav}>
              <button type="button" className={styles.btnAlt} onClick={() => go(0)}>{t.back}</button>
              <button type="button" className={styles.btn} onClick={() => go(2)}>{t.next}</button>
            </div>
          </section>
        )}

        {step === 2 && (
          <section className={styles.section}>
            <div className={styles.q}>
              <h3>{t.q7}</h3>
              <p className={styles.hint}>{t.q7Hint}</p>
              <label className={styles.drop}>
                <b>{t.addPhotos}</b>
                <span className={styles.note}>{t.addPhotosSub} · {photos.length}/{MAX_PHOTOS}</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  multiple
                  onChange={(e) => { addFiles(e.target.files); e.target.value = ""; }}
                />
              </label>
              <div className={styles.thumbs}>
                {photos.map((photo, i) => (
                  <figure key={photo.url}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={photo.url} alt="" />
                    <button type="button" aria-label={t.removePhoto} onClick={() => removePhoto(i)}>×</button>
                    {i === 0 && <span className={styles.coverTag}>{t.coverTag}</span>}
                  </figure>
                ))}
              </div>
            </div>
            <div className={styles.q}>
              <h3><label htmlFor="q8">{t.q8}</label></h3>
              <p className={styles.hint}>{t.q8Hint}</p>
              <input
                id="q8"
                type="text"
                className={styles.field}
                placeholder={t.q8Placeholder}
                value={q8}
                maxLength={brand.q8MaxLength}
                onChange={(e) => setQ8(e.target.value)}
              />
            </div>
            <div className={styles.row}>
              <label htmlFor="plang">{t.postLanguage}</label>
              <select
                id="plang"
                className={styles.field}
                value={postLanguage}
                onChange={(e) => setPostLanguage(e.target.value as PostLanguage)}
              >
                <option value="zh">中文</option>
                <option value="en">English</option>
                <option value="th">ไทย</option>
              </select>
            </div>
            <p className={styles.err} role="alert">{error}</p>
            <div className={styles.nav}>
              <button type="button" className={styles.btnAlt} onClick={() => go(1)}>{t.back}</button>
              <button type="button" className={styles.btn} onClick={generate}>{t.generate}</button>
            </div>
            <p className={styles.consent}>
              {privacy.notice}
              {lang === "zh" ? "" : " "}
              <a href={`/b/${brand.id}/privacy?lang=${lang}`} target="_blank" rel="noopener">
                {privacy.noticeLink}
              </a>
              {privacy.noticeEnd}
            </p>
          </section>
        )}

        {step === 3 && (
          <section className={styles.section}>
            {!post ? (
              <>
                {generating && (
                  <div className={styles.wait}>
                    <span className={styles.dot} />
                    <span>{t.writing}</span>
                  </div>
                )}
                <p className={styles.err} role="alert">{error}</p>
                <div className={styles.nav}>
                  <button type="button" className={styles.btnAlt} onClick={() => go(2)}>{t.back}</button>
                  {!generating && (
                    <button type="button" className={styles.btn} onClick={generate}>{t.again}</button>
                  )}
                </div>
              </>
            ) : (
              <div className={styles.post}>
                {coverUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img className={styles.cover} src={coverUrl} alt="Cover" />
                ) : (
                  <div className={styles.cover} />
                )}
                <p className={styles.note}>{t.coverNote}</p>
                <div className={styles.ptitle}>{post.title}</div>
                <div className={styles.pbody}>{post.body}</div>
                <div className={styles.tags}>{post.hashtags.join(" ")}</div>
                <div className={styles.actions}>
                  <button type="button" className={styles.btn} onClick={copyPost}>{copyLabel || t.copy}</button>
                  <button type="button" className={styles.btnAlt} onClick={saveCover}>{saveLabel || t.saveCover}</button>
                  <a className={`${styles.btnAlt} ${styles.link}`} href="https://www.xiaohongshu.com/" target="_blank" rel="noopener noreferrer">
                    {t.openRednote}
                  </a>
                  <a
                    className={`${styles.btnAlt} ${styles.link}`}
                    href={dianpingShopUrl(brand.dianpingShopId)}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={copyForDianping}
                  >
                    {t.openDianping}
                  </a>
                  <button type="button" className={styles.btnAlt} onClick={generate} disabled={generating}>
                    {t.again}
                  </button>
                </div>
                {dianpingOpened && <p className={styles.note} role="status">{t.dianpingHint}</p>}
                <p className={styles.err} role="alert">{error}</p>
                <div className={styles.redeem}>
                  <b>{t.howTitle}</b>
                  <ol>
                    <li>{t.redeem1}</li>
                    <li>{t.redeem2}</li>
                    <li>{t.redeem3}</li>
                  </ol>
                  {redeemCode ? (
                    <div className={styles.code}>
                      <span>{t.redeemCode}</span>
                      <strong>{redeemCode}</strong>
                    </div>
                  ) : null}
                  <p className={styles.note}>{redeemCode ? t.redeemCodeHint : saveFailed ? t.notSaved : ""}</p>
                </div>
                <button type="button" className={styles.btnAlt} onClick={() => go(0)}>{t.editAnswers}</button>
              </div>
            )}
          </section>
        )}
      </main>
    </div>
  );
}
