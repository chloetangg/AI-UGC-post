"use client";

import { useEffect, useState } from "react";
import type { BrandConfig } from "@/lib/brands/types";
import { brandThemeStyle } from "../theme";
import styles from "../brand.module.css";

const PIN_HEADER = "x-staff-pin";

type Lookup = {
  redeemCode: string;
  createdAt: string;
  photoCount: number;
  post: { title: string; body: string; hashtags: string[] } | null;
  answers: { q8: string; q6: string; postLanguage: string };
  redemption: { staffName: string; postUrl: string; note: string; verifiedAt: string } | null;
};

/** Staff check: find the guest by code, look at the post and photos, and record that the post was published. */
export function StaffClient({ brand }: { brand: BrandConfig }) {
  const [pin, setPin] = useState("");
  const [code, setCode] = useState("");
  const [found, setFound] = useState<Lookup | null>(null);
  const [photoUrls, setPhotoUrls] = useState<string[]>([]);
  const [staffName, setStaffName] = useState("");
  const [postUrl, setPostUrl] = useState("");
  const [note, setNote] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => () => photoUrls.forEach((url) => URL.revokeObjectURL(url)), [photoUrls]);

  function headers(): HeadersInit {
    return { [PIN_HEADER]: pin };
  }

  async function lookUp() {
    setBusy(true);
    setMessage("");
    setFound(null);
    setPhotoUrls([]);
    try {
      const response = await fetch(`/api/b/${brand.id}/staff?code=${encodeURIComponent(code)}`, { headers: headers() });
      const data = (await response.json().catch(() => ({}))) as { submission?: Lookup; error?: string };
      if (!response.ok || !data.submission) return setMessage(data.error ?? "Lookup failed.");
      setFound(data.submission);
      const urls: string[] = [];
      for (let i = 0; i < data.submission.photoCount; i += 1) {
        const photo = await fetch(`/api/b/${brand.id}/staff/photo?code=${encodeURIComponent(code)}&i=${i}`, { headers: headers() });
        if (photo.ok) urls.push(URL.createObjectURL(await photo.blob()));
      }
      setPhotoUrls(urls);
    } catch {
      setMessage("Network error. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function confirm() {
    if (!found) return;
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch(`/api/b/${brand.id}/staff`, {
        method: "POST",
        headers: { ...headers(), "Content-Type": "application/json" },
        body: JSON.stringify({ code: found.redeemCode, staffName, postUrl, note }),
      });
      const data = (await response.json().catch(() => ({}))) as { verifiedAt?: string; error?: string };
      if (!response.ok || !data.verifiedAt) return setMessage(data.error ?? "Could not save.");
      setFound({ ...found, redemption: { staffName, postUrl, note, verifiedAt: data.verifiedAt } });
      setMessage("Saved. Give the guest the discount.");
    } catch {
      setMessage("Network error. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={styles.page} style={brandThemeStyle(brand)}>
      <header className={styles.header}>
        <div className={styles.top}>
          <div className={styles.brand}>
            {brand.displayName}
            <small>Staff check · {brand.reward.summary}</small>
          </div>
        </div>
      </header>
      <main className={styles.main}>
        <section className={styles.section}>
          <div className={styles.staffGrid}>
            <label>
              Staff PIN
              <input className={styles.field} type="password" autoComplete="off" value={pin} onChange={(e) => setPin(e.target.value)} />
            </label>
            <label>
              Guest code (6 characters)
              <input
                className={styles.field}
                value={code}
                maxLength={8}
                autoCapitalize="characters"
                onChange={(e) => setCode(e.target.value.toUpperCase())}
              />
            </label>
            <button type="button" className={styles.btn} disabled={busy || !pin || code.trim().length < 6} onClick={lookUp}>
              Find guest
            </button>
          </div>
          <p className={styles.err} role="alert">{message}</p>
        </section>

        {found && (
          <section className={styles.section}>
            <div className={styles.post}>
              <p className={styles.note}>
                Code {found.redeemCode} · {new Date(found.createdAt).toLocaleString()} · spend {found.answers.q6}
                {found.answers.q8 ? ` · served by ${found.answers.q8}` : ""}
              </p>
              <div className={styles.photos}>
                {photoUrls.map((url) => (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img key={url} src={url} alt="Guest photo" />
                ))}
              </div>
              {found.post ? (
                <>
                  <div className={styles.ptitle}>{found.post.title}</div>
                  <div className={styles.pbody}>{found.post.body}</div>
                  <div className={styles.tags}>{found.post.hashtags.join(" ")}</div>
                </>
              ) : (
                <p className={styles.note}>The post for this code was not saved. Check the guest&apos;s published post on their phone.</p>
              )}

              {found.redemption ? (
                <p className={styles.ok}>
                  Already redeemed on {new Date(found.redemption.verifiedAt).toLocaleString()} by {found.redemption.staffName}.
                </p>
              ) : (
                <div className={styles.staffGrid}>
                  <p className={styles.note}>
                    Check the guest&apos;s published RedNote post matches, and the bill is at least ฿
                    {brand.reward.minSpendThb.toLocaleString()}.
                  </p>
                  <label>
                    Your name
                    <input className={styles.field} value={staffName} maxLength={60} onChange={(e) => setStaffName(e.target.value)} />
                  </label>
                  <label>
                    RedNote post link (optional)
                    <input className={styles.field} value={postUrl} maxLength={500} onChange={(e) => setPostUrl(e.target.value)} />
                  </label>
                  <label>
                    Note (optional)
                    <input className={styles.field} value={note} maxLength={300} onChange={(e) => setNote(e.target.value)} />
                  </label>
                  <button type="button" className={styles.btn} disabled={busy || !staffName.trim()} onClick={confirm}>
                    Post checked, give discount
                  </button>
                </div>
              )}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
