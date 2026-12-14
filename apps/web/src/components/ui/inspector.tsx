import { X } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Northstar non-modal side inspector panel.
 * Renders beside the table on desktop (lg+) so the main table stays live and clickable,
 * and overlays cleanly on smaller screens.
 */
export function InspectorPanel({
  open,
  onClose,
  title,
  subtitle,
  badge,
  footer,
  children,
  className,
}: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  subtitle?: ReactNode;
  badge?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  if (!open) return null;

  return (
    <>
      {/* Subtle backdrop only on narrow screens where the inspector overlays */}
      <button
        type="button"
        aria-label="Close inspector backdrop"
        onClick={onClose}
        className="fixed inset-0 z-40 bg-black/20 backdrop-blur-[1px] lg:hidden"
      />

      <aside
        aria-label="Record inspector"
        className={cn(
          "inspector-surface fixed inset-y-2 right-2 z-50 flex w-[calc(100vw-1rem)] max-w-[400px] flex-col overflow-hidden rounded-xl border border-border/80 bg-background text-foreground shadow-[0_16px_40px_-12px_rgba(15,23,42,0.16)] lg:sticky lg:top-0 lg:z-auto lg:h-[calc(100svh-4.5rem)] lg:w-[390px] lg:shrink-0 lg:rounded-none lg:border-y-0 lg:border-r-0 lg:border-l lg:border-border/80 lg:shadow-none",
          className,
        )}
      >
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-border/75 px-5 py-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="truncate text-[13.5px] font-semibold tracking-tight text-foreground">
                {title}
              </h2>
              {badge}
            </div>
            {subtitle ? (
              <p className="mt-0.5 truncate text-[11.5px] text-muted-foreground">{subtitle}</p>
            ) : null}
          </div>

          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/25"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="sidebar-scroll flex-1 space-y-5 overflow-y-auto px-5 py-4">{children}</div>

        {footer ? (
          <div className="flex shrink-0 items-center justify-between gap-2 border-t border-border/75 bg-background px-5 py-3.5">
            {footer}
          </div>
        ) : null}
      </aside>
    </>
  );
}
