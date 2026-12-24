import type { ReactNode } from "react";
import { ArrowLeft } from "lucide-react";
import { cn } from "@/lib/utils";

/** Same frame as components/campaign/CampaignShell.tsx, which only works for Baan Ying campaigns. */
export function BrandShell({
  name,
  detail,
  aside,
  onBack,
  backLabel,
  children,
}: {
  name: string;
  detail: string;
  aside?: ReactNode;
  onBack?: () => void;
  backLabel?: string;
  children: ReactNode;
}) {
  const initials = name
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="flex min-h-full flex-1 flex-col">
      <div className="mx-auto flex min-h-full w-full max-w-[430px] flex-1 flex-col px-5 pb-4 pt-[max(1rem,env(safe-area-inset-top))]">
        <div className="mb-4 flex items-center gap-3">
          {onBack ? (
            <button
              type="button"
              onClick={onBack}
              className="flex size-10 shrink-0 items-center justify-center rounded-full bg-card/80 text-foreground shadow-sm ring-1 ring-border/70"
              aria-label={backLabel}
            >
              <ArrowLeft className="size-4" />
            </button>
          ) : null}
          <div className="flex min-w-0 flex-1 items-center gap-3 py-1">
            <div
              className="flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-white p-1 text-xs shadow-sm ring-1 ring-border"
              aria-hidden
            >
              <span className="font-semibold text-primary">{initials}</span>
            </div>
            <div className="min-w-0 text-left">
              <p className="truncate text-[11px] font-medium uppercase tracking-[0.14em] text-muted-foreground">{name}</p>
              <p className="truncate text-sm font-semibold text-foreground">{detail}</p>
            </div>
          </div>
          {aside}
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
