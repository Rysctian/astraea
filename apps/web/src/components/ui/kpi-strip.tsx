import { TrendingDown, TrendingUp } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface KpiStripItem {
  id: string;
  label: string;
  value: ReactNode;
  sublabel?: ReactNode;
  delta?: {
    text: string;
    tone: "positive" | "negative" | "neutral";
  };
  progress?: {
    segments: Array<{ pct: number; className: string }>;
  };
  active?: boolean;
  onClick?: () => void;
}

/**
 * Northstar hairline-divided single-row KPI strip.
 * Uses subtle vertical dividers instead of elevated boxes.
 */
export function KpiStrip({
  items,
  columnsClassName,
  className,
}: {
  items: KpiStripItem[];
  columnsClassName?: string;
  className?: string;
}) {
  const cols =
    columnsClassName ??
    (items.length <= 3
      ? "sm:grid-cols-3"
      : items.length === 4
        ? "sm:grid-cols-2 lg:grid-cols-4"
        : items.length === 5
          ? "sm:grid-cols-2 lg:grid-cols-5"
          : "grid-cols-2 md:grid-cols-3 lg:grid-cols-6");

  return (
    <div
      className={cn(
        "grid divide-y divide-border/80 border-y border-border/80 bg-background sm:divide-y-0 sm:divide-x",
        cols,
        className,
      )}
    >
      {items.map((item) => {
        const content = (
          <>
            <span className="truncate text-[11.5px] font-medium text-muted-foreground">
              {item.label}
            </span>
            <div className="mt-1.5 flex items-baseline gap-1.5">
              <span className="text-[22px] leading-tight font-medium tracking-tight tabular-nums text-foreground">
                {item.value}
              </span>
              {item.sublabel ? (
                <span className="text-[11.5px] font-normal tabular-nums text-muted-foreground">
                  {item.sublabel}
                </span>
              ) : null}
            </div>
            {item.delta ? (
              <span
                className={cn(
                  "mt-1 inline-flex items-center gap-1 text-[11px] font-medium tabular-nums",
                  item.delta.tone === "positive"
                    ? "text-emerald-600 dark:text-emerald-400"
                    : item.delta.tone === "negative"
                      ? "text-rose-600 dark:text-rose-400"
                      : "text-muted-foreground",
                )}
              >
                {item.delta.tone === "positive" ? (
                  <TrendingUp className="h-3 w-3 shrink-0" aria-hidden="true" />
                ) : item.delta.tone === "negative" ? (
                  <TrendingDown className="h-3 w-3 shrink-0" aria-hidden="true" />
                ) : null}
                <span>{item.delta.text}</span>
              </span>
            ) : null}
            {item.progress ? (
              <div className="mt-2 flex h-1 w-full overflow-hidden rounded-full bg-muted">
                {item.progress.segments.map((seg) => (
                  <div
                    key={`${item.id}-${seg.className}`}
                    className={cn("h-full transition-all", seg.className)}
                    style={{ width: `${Math.max(0, Math.min(100, seg.pct))}%` }}
                  />
                ))}
              </div>
            ) : null}
          </>
        );

        if (item.onClick) {
          return (
            <button
              key={item.id}
              type="button"
              onClick={item.onClick}
              className={cn(
                "flex cursor-pointer flex-col px-5 py-3.5 text-left transition-colors",
                item.active ? "bg-muted/70" : "hover:bg-muted/35",
              )}
            >
              {content}
            </button>
          );
        }

        return (
          <div key={item.id} className="flex flex-col px-5 py-3.5">
            {content}
          </div>
        );
      })}
    </div>
  );
}

const AVATAR_GRADIENTS = [
  "from-indigo-500 via-blue-500 to-cyan-400",
  "from-emerald-400 via-teal-500 to-violet-500",
  "from-rose-400 via-fuchsia-500 to-indigo-500",
  "from-amber-400 via-orange-500 to-rose-500",
  "from-sky-400 via-indigo-500 to-purple-500",
  "from-teal-400 via-emerald-500 to-lime-400",
] as const;

export function getGradientAvatarClass(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return AVATAR_GRADIENTS[hash % AVATAR_GRADIENTS.length] ?? AVATAR_GRADIENTS[0];
}

export function GradientAvatar({
  seed,
  initials,
  size = "sm",
  className,
}: {
  seed: string;
  initials?: string;
  size?: "xs" | "sm" | "md";
  className?: string;
}) {
  const sizeClass =
    size === "xs"
      ? "h-5 w-5 text-[9px]"
      : size === "md"
        ? "h-8 w-8 text-[11px]"
        : "h-6 w-6 text-[10px]";

  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full bg-gradient-to-tr font-semibold text-white shadow-[inset_0_0_0_1px_rgba(255,255,255,0.22)]",
        getGradientAvatarClass(seed),
        sizeClass,
        className,
      )}
    >
      {initials ?? null}
    </span>
  );
}
