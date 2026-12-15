import type { ApplicationAuditLogRecord } from "@starter/shared";
import { format } from "date-fns";
import { ArrowRight, History, PencilLine } from "lucide-react";
import { cn } from "@/lib/utils";

function formatAuditTime(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return format(dt, "MMM d, yyyy · h:mm a");
}

export function EditedBadge({
  editedByName,
  editedAt,
  className,
}: {
  editedByName: string | null | undefined;
  editedAt: string | null | undefined;
  className?: string;
}) {
  if (!editedByName) return null;

  const title = editedAt
    ? `Edited by ${editedByName} on ${formatAuditTime(editedAt)}`
    : `Edited by ${editedByName}`;

  return (
    <span
      title={title}
      className={cn(
        "inline-flex items-center gap-1 rounded-md border border-amber-500/25 bg-amber-500/10 px-1.5 py-0.5 text-[10.5px] font-normal text-amber-800 dark:text-amber-300",
        className,
      )}
    >
      <PencilLine className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />
      <span>Edited</span>
    </span>
  );
}

export function ApplicationAuditTrail({
  entries,
  className,
}: {
  entries: ApplicationAuditLogRecord[] | undefined;
  className?: string;
}) {
  if (!entries || entries.length === 0) return null;

  return (
    <div className={cn("space-y-2.5 border-t border-border/75 pt-4", className)}>
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-[11.5px] font-medium text-foreground">
          <History className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
          <span>Admin Edit Trail</span>
        </div>
        <span className="text-[11px] tabular-nums text-muted-foreground">
          {entries.length} {entries.length === 1 ? "edit" : "edits"}
        </span>
      </div>

      <div className="space-y-2.5">
        {entries.map((entry) => (
          <div
            key={entry.id}
            className="space-y-2 rounded-xl border border-border/75 bg-muted/25 p-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="truncate text-xs font-medium text-foreground">
                  {entry.editedByName}
                </span>
                <span className="rounded bg-amber-500/12 px-1.5 py-0.5 text-[10px] text-amber-800 dark:text-amber-300">
                  Admin edit
                </span>
              </div>
              <span className="text-[10.5px] tabular-nums text-muted-foreground">
                {formatAuditTime(entry.createdAt)}
              </span>
            </div>

            <p className="text-[11.5px] leading-relaxed text-muted-foreground">“{entry.reason}”</p>

            {entry.changes.length > 0 ? (
              <div className="space-y-1.5 border-t border-border/60 pt-2">
                {entry.changes.map((chg) => (
                  <div key={`${entry.id}-${chg.field}`} className="space-y-0.5 text-[11px]">
                    <span className="font-medium text-foreground/85">{chg.field}</span>
                    <div className="flex flex-wrap items-center gap-1.5 text-muted-foreground">
                      <span className="rounded bg-muted px-1.5 py-0.5 line-through decoration-muted-foreground/60">
                        {chg.before}
                      </span>
                      <ArrowRight
                        className="h-3 w-3 shrink-0 text-muted-foreground/70"
                        aria-hidden="true"
                      />
                      <span className="rounded bg-background px-1.5 py-0.5 text-foreground ring-1 ring-border/70">
                        {chg.after}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            ) : null}
          </div>
        ))}
      </div>
    </div>
  );
}
