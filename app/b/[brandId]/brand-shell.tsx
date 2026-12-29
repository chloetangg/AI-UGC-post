import type { ReactNode } from "react";
import { ArrowLeft } from "lucide-react";
import type { BrandConfig } from "@/lib/brands/types";
import { cn } from "@/lib/utils";

/** Same frame as components/campaign/CampaignShell.tsx, which only works for Baan Ying campaigns. */
export function BrandShell({
  brand,
  detail = brand.headerSub,
  aside,
  landing = false,
  onBack,
  backLabel,
  children,
}: {
  brand: BrandConfig;
  detail?: string;
  aside?: ReactNode;
  /** The rating page: only the language switch, like the Baan Ying landing pages. */
  landing?: boolean;
  onBack?: () => void;
  backLabel?: string;
  children: ReactNode;
}) {
  const { logo, displayName } = brand;
  /** A wide logo goes in a circle, like the Baan Ying logo, so the name and place fit beside it on a phone. */
  const wide = logo.width > logo.height * 1.6;

  return (
    <div className="flex min-h-full flex-1 flex-col">
      <div className="mx-auto flex min-h-full w-full max-w-[430px] flex-1 flex-col px-5 pb-4 pt-[max(1rem,env(safe-area-inset-top))]">
        {landing ? <div className="mb-2 flex justify-end">{aside}</div> : null}
        <div className={landing ? "hidden" : cn("mb-4 flex items-center", onBack ? "gap-2 max-[365px]:gap-1.5" : "gap-3")}>
          {onBack ? (
            <button
              type="button"
              onClick={onBack}
              className="flex size-10 max-[380px]:size-8 shrink-0 items-center justify-center rounded-full bg-card/80 text-foreground shadow-sm ring-1 ring-border/70"
              aria-label={backLabel}
            >
              <ArrowLeft className="size-4" />
            </button>
          ) : null}
          <div className={cn("flex min-w-0 flex-1 items-center py-1", onBack ? "gap-2 max-[365px]:gap-1.5" : "gap-3")}>
            <div
              className={cn(
                "flex h-11 shrink-0 items-center justify-center",
                wide && "w-11 overflow-hidden rounded-full bg-card p-[2px] shadow-sm ring-1 ring-border",
                wide && onBack && "max-[380px]:size-9",
              )}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={logo.src}
                width={logo.width}
                height={logo.height}
                alt={displayName}
                className={wide ? "h-auto w-full" : "h-11 w-auto"}
              />
            </div>
            <div className="min-w-0 text-left">
              <p
                className={cn(
                  "text-balance text-[11px] font-medium uppercase leading-tight text-muted-foreground",
                  onBack ? "tracking-[0.04em]" : "tracking-[0.14em]",
                )}
              >
                {displayName}
              </p>
              {/* Beside the back button there is less room; the smaller size keeps the address on one line. */}
              <p
                className={cn(
                  "font-semibold leading-tight text-foreground",
                  onBack ? "text-xs tracking-[-0.01em] max-[365px]:text-[11px]" : "text-sm max-[400px]:text-[13px]",
                )}
              >
                {detail}
              </p>
            </div>
          </div>
          {landing ? null : aside}
        </div>
        <div className="flex flex-1 flex-col">{children}</div>
      </div>
    </div>
  );
}

export function StepProgress({ labels, current }: { labels: string[]; current: number }) {
  return (
    <ol className="mb-6 flex items-center justify-between gap-1">
      {labels.map((label, index) => (
        <li
          key={label}
          className="flex flex-1 flex-col items-center gap-1.5"
          aria-current={index === current ? "step" : undefined}
        >
          <span
            className={cn("h-1.5 w-full rounded-full transition-colors", index <= current ? "bg-primary" : "bg-border")}
          />
          <span
            className={cn(
              "text-[10px] font-semibold uppercase tracking-[0.14em]",
              index === current ? "text-primary" : "text-muted-foreground",
            )}
          >
            {label}
          </span>
        </li>
      ))}
    </ol>
  );
}
