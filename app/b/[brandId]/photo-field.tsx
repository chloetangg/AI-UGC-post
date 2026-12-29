"use client";

import { useRef, useState } from "react";
import { ImagePlus, X } from "lucide-react";
import { useT } from "@/components/providers/language-provider";
import { interpolate } from "@/lib/i18n";
import { withBrandName, type BrandUiText } from "@/lib/brands/types";

/** `previewUrl` is the name lib/cover/post-layout.ts reads. */
export type Photo = { id: string; file: File; previewUrl: string };
export const MAX_PHOTOS = 5;

/** Q7. Same look as components/upload/PhotoUploader.tsx, whose text names Baan Ying. */
export function PhotoField({
  photos,
  text,
  onAdd,
  onRemove,
}: {
  photos: Photo[];
  text: BrandUiText;
  onAdd: (files: File[]) => { added: number; rejected: number };
  onRemove: (id: string) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const t = useT();
  const [message, setMessage] = useState("");
  const pick = () => inputRef.current?.click();

  return (
    <div className="space-y-4">
      <div className="flex items-end justify-between">
        <p className="text-sm text-muted-foreground">{t.upload.formats}</p>
        <p className="text-sm font-semibold text-foreground">
          {interpolate(t.upload.count, { count: photos.length, max: MAX_PHOTOS })}
        </p>
      </div>
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple
        className="sr-only"
        aria-label={t.upload.addPhotos}
        onChange={(event) => {
          const { added, rejected } = onAdd(Array.from(event.target.files ?? []));
          if (!rejected) setMessage("");
          else setMessage(added ? interpolate(t.upload.partialError, { added, rejected }) : t.upload.typeError);
          event.target.value = "";
        }}
      />
      {photos.length === 0 ? (
        <button
          type="button"
          onClick={pick}
          className="flex min-h-52 w-full flex-col items-center justify-center gap-3 rounded-[28px] border border-dashed border-primary/35 bg-card/70 px-6 text-foreground shadow-inner"
        >
          <span className="flex size-14 items-center justify-center rounded-full bg-accent text-primary">
            <ImagePlus className="size-6" />
          </span>
          <span className="text-base font-semibold">+ {t.upload.addPhotos}</span>
          <span className="text-center text-sm text-muted-foreground">{withBrandName(t.upload.emptyHint, text.name)}</span>
        </button>
      ) : (
        <div className="grid grid-cols-3 gap-2.5">
          {photos.map((photo, index) => (
            <div key={photo.id} className="relative aspect-square overflow-hidden rounded-2xl bg-muted">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={photo.previewUrl} alt={photo.file.name} className="size-full object-cover" />
              <button
                type="button"
                onClick={() => onRemove(photo.id)}
                className="absolute top-1.5 right-1.5 flex size-7 items-center justify-center rounded-full bg-black/70 text-white"
                aria-label={`${text.removePhoto} ${index + 1}`}
              >
                <X className="size-3.5" />
              </button>
              {index === 0 ? (
                <span className="absolute bottom-1.5 left-1.5 rounded-full bg-primary px-2 py-0.5 text-[11px] font-semibold text-primary-foreground">
                  {text.coverTag}
                </span>
              ) : null}
            </div>
          ))}
          {photos.length < MAX_PHOTOS ? (
            <button
              type="button"
              onClick={pick}
              aria-label={t.upload.addPhotos}
              className="flex aspect-square flex-col items-center justify-center gap-1 rounded-2xl border border-dashed border-primary/35 bg-card text-primary"
            >
              <ImagePlus className="size-5" />
            </button>
          ) : null}
        </div>
      )}
      {message ? <p className="text-sm text-destructive">{message}</p> : null}
    </div>
  );
}
