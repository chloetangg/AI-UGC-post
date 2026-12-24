"use client";

import { useEffect, useState, type ReactNode } from "react";
import { PageTitle } from "@/components/campaign/PageTitle";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { BrandConfig } from "@/lib/brands/types";
import { BrandShell } from "../brand-shell";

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
    <BrandShell name={brand.displayName} detail="Staff check">
      <PageTitle title="Staff check" subtitle={brand.reward.summary} />
      <div className="space-y-6 pb-8">
        <section className="space-y-4 rounded-3xl border border-border bg-card p-4 shadow-sm">
          <Field label="Staff PIN">
            <Input type="password" autoComplete="off" value={pin} onChange={(e) => setPin(e.target.value)} />
          </Field>
          <Field label="Guest code (6 characters)">
            <Input
              value={code}
              maxLength={8}
              autoCapitalize="characters"
              onChange={(e) => setCode(e.target.value.toUpperCase())}
            />
          </Field>
          <Button className="w-full" disabled={busy || !pin || code.trim().length < 6} onClick={lookUp}>
            Find guest
          </Button>
          {message ? (
            <p className="text-sm text-destructive" role="alert">
              {message}
            </p>
          ) : null}
        </section>

        {found && (
          <section className="space-y-4 rounded-3xl border border-border bg-card p-4 shadow-sm">
            <p className="text-sm text-muted-foreground">
              Code {found.redeemCode} · {new Date(found.createdAt).toLocaleString()} · spend {found.answers.q6}
              {found.answers.q8 ? ` · served by ${found.answers.q8}` : ""}
            </p>
            <div className="grid grid-cols-3 gap-2.5">
              {photoUrls.map((url) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={url} src={url} alt="Guest photo" className="aspect-square w-full rounded-2xl object-cover" />
              ))}
            </div>
            {found.post ? (
              <>
                <h2 className="text-base font-semibold">{found.post.title}</h2>
                <p className="whitespace-pre-wrap text-[15px] leading-relaxed">{found.post.body}</p>
                <p className="break-words text-sm text-muted-foreground">{found.post.hashtags.join(" ")}</p>
              </>
            ) : (
              <p className="text-sm text-muted-foreground">
                The post for this code was not saved. Check the guest&apos;s published post on their phone.
              </p>
            )}

            {found.redemption ? (
              <p className="rounded-2xl bg-accent px-4 py-3 text-sm font-semibold text-accent-foreground">
                Already redeemed on {new Date(found.redemption.verifiedAt).toLocaleString()} by {found.redemption.staffName}.
              </p>
            ) : (
              <div className="space-y-4 border-t border-border pt-4">
                <p className="text-sm text-muted-foreground">
                  Check the guest&apos;s published RedNote post (they may have edited the text), and the bill is at least ฿
                  {brand.reward.minSpendThb.toLocaleString()}.
                </p>
                <Field label="Your name">
                  <Input value={staffName} maxLength={60} onChange={(e) => setStaffName(e.target.value)} />
                </Field>
                <Field label="RedNote post link (optional)">
                  <Input value={postUrl} maxLength={500} onChange={(e) => setPostUrl(e.target.value)} />
                </Field>
                <Field label="Note (optional)">
                  <Input value={note} maxLength={300} onChange={(e) => setNote(e.target.value)} />
                </Field>
                <Button className="w-full" disabled={busy || !staffName.trim()} onClick={confirm}>
                  Post checked, give discount
                </Button>
              </div>
            )}
          </section>
        )}
      </div>
    </BrandShell>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block space-y-1.5 text-sm font-medium text-foreground">
      <span className="block">{label}</span>
      {children}
    </label>
  );
}
