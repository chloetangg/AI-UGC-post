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
  /** A wide logo already spells out the name, so only the place goes with it, underneath: there is no room beside it on a phone. */
  const wide = logo.width > logo.height * 1.6;

  /** Beside the back button there is less room: smaller gaps and a smaller address keep the address on one line. */
  const tight = Boolean(logo.round && onBack);

  return (
    <div className="flex min-h-full flex-1 flex-col">
      <div className="mx-auto flex min-h-full w-full max-w-[430px] flex-1 flex-col px-5 pb-4 pt-[max(1rem,env(safe-area-inset-top))]">
        {landing ? <div className="mb-2 flex justify-end">{aside}</div> : null}
        <div className={landing ? "hidden" : cn("mb-4 flex items-center", tight ? "gap-2 max-[365px]:gap-1.5" : "gap-3")}>
          {onBack ? (
            <button
              type="button"
              onClick={onBack}
              className={cn(
                "flex size-10 shrink-0 items-center justify-center rounded-full bg-card/80 text-foreground shadow-sm ring-1 ring-border/70",
                tight && "max-[380px]:size-8",
              )}
              aria-label={backLabel}
            >
              <ArrowLeft className="size-4" />
            </button>
          ) : null}
          <div className={cn("flex min-w-0 flex-1 py-1", wide ? "flex-col gap-1" : cn("items-center", tight ? "gap-2 max-[365px]:gap-1.5" : "gap-3"))}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={logo.src}
              width={logo.width}
              height={logo.height}
              alt={displayName}
              className={
                logo.round
                  ? "size-9 shrink-0 rounded-full object-cover shadow-sm ring-1 ring-border"
                  : "h-11 w-auto shrink-0 self-start"
              }
            />
            {wide ? (
              <p className="truncate text-xs font-semibold text-foreground">{detail}</p>
            ) : (
              <div className="min-w-0 text-left">
                <p className="truncate text-[11px] font-medium uppercase tracking-[0.14em] text-muted-foreground">
                  {displayName}
                </p>
                {/* Beside the round logo the place is written in full, never cut off. */}
                <p
                  className={cn(
                    "font-semibold text-foreground",
                    tight ? "text-xs leading-tight tracking-[-0.01em] max-[365px]:text-[11px]" : "text-sm",
                    logo.round ? !tight && "leading-tight max-[379px]:text-[13px]" : "truncate",
                  )}
                >
                  {detail}
                </p>
              </div>
            )}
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
