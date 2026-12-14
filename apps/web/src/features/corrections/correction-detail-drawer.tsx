import type { CorrectionApplicationRecord } from "@starter/shared";
import { useMutation } from "@tanstack/react-query";
import { Ban, CheckCircle2, Clock, Loader2, ShieldCheck, XCircle } from "lucide-react";
import { Fragment, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { InspectorPanel } from "@/components/ui/inspector";
import { GradientAvatar } from "@/components/ui/kpi-strip";
import { toast } from "@/components/ui/sonner";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import { formatShortTimestamp, getInitials } from "../approver-setup/approver-setup-utils";
import { APPROVAL_STATUS_META, formatDateShort } from "../overtime/overtime-utils";
import { formatSlotTime } from "./corrections-utils";

export function CorrectionDetailDrawer({
  open,
  onOpenChange,
  application,
  onMutated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  application: CorrectionApplicationRecord | null;
  onMutated: (updated: CorrectionApplicationRecord, message: string) => void;
}) {
  const [remarks, setRemarks] = useState("");
  const [actionError, setActionError] = useState<string | null>(null);

  const approveMutation = useMutation({
    mutationFn: (id: number) =>
      api.approveCorrectionApplication(id, { remarks: remarks.trim() || undefined }),
    onSuccess: (updated) => {
      setRemarks("");
      setActionError(null);
      onMutated(
        updated,
        updated.status === "approved"
          ? `Correction #${updated.id} approved and synced to attendance logs.`
          : `Correction #${updated.id} step approved.`,
      );
    },
    onError: (err) => {
      const message = err instanceof Error ? err.message : "Approval failed";
      setActionError(message);
      toast.error("Approval failed", { description: message });
    },
  });

  const disapproveMutation = useMutation({
    mutationFn: (id: number) =>
      api.disapproveCorrectionApplication(id, { remarks: remarks.trim() || undefined }),
    onSuccess: (updated) => {
      setRemarks("");
      setActionError(null);
      onMutated(updated, `Correction #${updated.id} disapproved.`);
    },
    onError: (err) => {
      const message = err instanceof Error ? err.message : "Disapproval failed";
      setActionError(message);
      toast.error("Disapproval failed", { description: message });
    },
  });

  const cancelMutation = useMutation({
    mutationFn: (id: number) =>
      api.cancelCorrectionApplication(id, { remarks: remarks.trim() || undefined }),
    onSuccess: (updated) => {
      setRemarks("");
      setActionError(null);
      onMutated(updated, `Correction #${updated.id} cancelled.`);
    },
    onError: (err) => {
      const message = err instanceof Error ? err.message : "Cancellation failed";
      setActionError(message);
      toast.error("Cancellation failed", { description: message });
    },
  });

  const isBusy =
    approveMutation.isPending || disapproveMutation.isPending || cancelMutation.isPending;

  if (!application) return null;

  const statusMeta = APPROVAL_STATUS_META[application.status];
  const hasAnyAction = application.canApprove || application.canDisapprove || application.canCancel;

  return (
    <InspectorPanel
      open={open}
      onClose={() => onOpenChange(false)}
      className="lg:w-[440px]"
      title={application.employeeName}
      subtitle={`${application.employeeId}${application.employeeDepartment ? ` · ${application.employeeDepartment}` : ""}`}
      badge={
        <Badge variant={statusMeta.variant} dotColor={statusMeta.dotColor}>
          {statusMeta.label}
        </Badge>
      }
      footer={
        hasAnyAction ? (
          <>
            <div className="flex items-center gap-1.5">
              {application.canCancel ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isBusy}
                  onClick={() => cancelMutation.mutate(application.id)}
                >
                  {cancelMutation.isPending ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <Ban className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  Cancel
                </Button>
              ) : null}

              {application.canDisapprove ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="text-destructive hover:border-destructive/40 hover:bg-destructive/10 hover:text-destructive"
                  disabled={isBusy}
                  onClick={() => disapproveMutation.mutate(application.id)}
                >
                  {disapproveMutation.isPending ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  {application.status === "approved" ? "Override" : "Disapprove"}
                </Button>
              ) : null}
            </div>

            {application.canApprove ? (
              <Button
                type="button"
                size="sm"
                disabled={isBusy}
                onClick={() => approveMutation.mutate(application.id)}
              >
                {approveMutation.isPending ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                Approve
              </Button>
            ) : null}
          </>
        ) : undefined
      }
    >
      {actionError ? (
        <div
          role="alert"
          className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive"
        >
          {actionError}
        </div>
      ) : null}

      {/* Hero Metric Block */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <GradientAvatar
            seed={application.employeeId}
            initials={getInitials(application.employeeName)}
            size="md"
          />
          <div>
            <p className="text-base leading-tight font-semibold tracking-tight text-foreground">
              Attendance Correction #{application.id}
            </p>
            <p className="text-[11px] text-muted-foreground">
              Submitted {formatShortTimestamp(application.submittedAt)}
              {application.filedByName ? ` · Filed by ${application.filedByName}` : ""}
            </p>
          </div>
        </div>
        {application.autoApproved ? <Badge variant="purple">Auto</Badge> : null}
      </div>

      {/* Two-Row-Per-Date Old vs New Comparison Table */}
      <div className="space-y-2">
        <p className="text-[11.5px] font-medium text-muted-foreground">
          Before vs After Punch Comparison ({application.details.length}{" "}
          {application.details.length === 1 ? "date" : "dates"})
        </p>
        <div className="overflow-hidden rounded-lg border border-border/75">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="px-2">Date</TableHead>
                <TableHead className="px-2">Ver</TableHead>
                <TableHead className="px-2">AM In</TableHead>
                <TableHead className="px-2">AM Out</TableHead>
                <TableHead className="px-2">PM In</TableHead>
                <TableHead className="px-2">PM Out</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {application.details.map((row) => (
                <Fragment key={row.id}>
                  <TableRow className="bg-muted/35 text-muted-foreground">
                    <TableCell
                      rowSpan={2}
                      className="px-2 py-2 align-middle text-[11.5px] font-medium text-foreground"
                    >
                      {formatDateShort(row.date)}
                    </TableCell>
                    <TableCell className="px-2 py-1.5">
                      <Badge variant="neutral" className="text-[10px]">
                        Old
                      </Badge>
                    </TableCell>
                    <TableCell className="px-2 py-1.5 tabular-nums text-[11px]">
                      {formatSlotTime(row.oldAmIn)}
                    </TableCell>
                    <TableCell className="px-2 py-1.5 tabular-nums text-[11px]">
                      {formatSlotTime(row.oldAmOut)}
                    </TableCell>
                    <TableCell className="px-2 py-1.5 tabular-nums text-[11px]">
                      {formatSlotTime(row.oldPmIn)}
                    </TableCell>
                    <TableCell className="px-2 py-1.5 tabular-nums text-[11px]">
                      {formatSlotTime(row.oldPmOut)}
                    </TableCell>
                  </TableRow>
                  <TableRow className="bg-background">
                    <TableCell className="px-2 py-1.5">
                      <Badge variant="blue" className="text-[10px]">
                        New
                      </Badge>
                    </TableCell>
                    <TableCell
                      className={cn(
                        "px-2 py-1.5 tabular-nums text-[11px]",
                        row.amIn !== row.oldAmIn
                          ? "font-semibold text-blue-600 dark:text-blue-400"
                          : "text-foreground",
                      )}
                    >
                      {formatSlotTime(row.amIn)}
                    </TableCell>
                    <TableCell
                      className={cn(
                        "px-2 py-1.5 tabular-nums text-[11px]",
                        row.amOut !== row.oldAmOut
                          ? "font-semibold text-blue-600 dark:text-blue-400"
                          : "text-foreground",
                      )}
                    >
                      {formatSlotTime(row.amOut)}
                    </TableCell>
                    <TableCell
                      className={cn(
                        "px-2 py-1.5 tabular-nums text-[11px]",
                        row.pmIn !== row.oldPmIn
                          ? "font-semibold text-blue-600 dark:text-blue-400"
                          : "text-foreground",
                      )}
                    >
                      {formatSlotTime(row.pmIn)}
                    </TableCell>
                    <TableCell
                      className={cn(
                        "px-2 py-1.5 tabular-nums text-[11px]",
                        row.pmOut !== row.oldPmOut
                          ? "font-semibold text-blue-600 dark:text-blue-400"
                          : "text-foreground",
                      )}
                    >
                      {formatSlotTime(row.pmOut)}
                    </TableCell>
                  </TableRow>
                </Fragment>
              ))}
            </TableBody>
          </Table>
        </div>
      </div>

      {/* Reason */}
      <div className="space-y-1">
        <p className="text-[11.5px] font-medium text-muted-foreground">Note</p>
        <p className="text-xs leading-relaxed text-foreground whitespace-pre-wrap">
          {application.reason}
        </p>
      </div>

      {/* Approval Pipeline */}
      <div className="space-y-2">
        <p className="text-[11.5px] font-medium text-muted-foreground">Approval pipeline</p>
        {application.approvals.length === 0 ? (
          <div className="flex items-center gap-2 rounded-lg bg-muted/60 px-3 py-2.5 text-xs text-muted-foreground">
            <ShieldCheck className="h-4 w-4 shrink-0 text-foreground" aria-hidden="true" />
            <span>Auto-approved upon submission and synced to attendance logs.</span>
          </div>
        ) : (
          <div className="divide-y divide-border/60 rounded-lg border border-border/75">
            {application.approvals.map((step) => {
              const meta = APPROVAL_STATUS_META[step.status];
              return (
                <div key={step.id} className="flex items-start justify-between gap-2.5 p-3">
                  <div className="flex min-w-0 items-start gap-2.5">
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-muted text-[11px] font-medium tabular-nums text-foreground">
                      {step.sequence}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-medium text-foreground">
                        {step.approverName}
                      </p>
                      <p className="font-mono text-[11px] text-muted-foreground">
                        {step.approverId}
                      </p>
                      {step.remarks ? (
                        <p className="mt-1 text-[11px] text-foreground/85">
                          &ldquo;{step.remarks}&rdquo;
                        </p>
                      ) : null}
                      {step.actedAt ? (
                        <p className="mt-0.5 text-[10.5px] text-muted-foreground">
                          <Clock className="mr-1 inline h-3 w-3" aria-hidden="true" />
                          {formatShortTimestamp(step.actedAt)}
                        </p>
                      ) : null}
                    </div>
                  </div>
                  <Badge variant={meta.variant} dotColor={meta.dotColor}>
                    {meta.label}
                  </Badge>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {hasAnyAction ? (
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label
              htmlFor="corr-detail-remarks"
              className="text-[11.5px] font-medium text-muted-foreground"
            >
              Decision remarks (optional)
            </label>
            <span className="text-[10.5px] tabular-nums text-muted-foreground">
              {remarks.length} / 5,000
            </span>
          </div>
          <textarea
            id="corr-detail-remarks"
            rows={2}
            maxLength={5000}
            value={remarks}
            onChange={(e) => setRemarks(e.target.value)}
            placeholder="Optional approval, disapproval, or cancellation note..."
            className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs text-foreground placeholder:text-muted-foreground focus-visible:border-foreground/40 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-foreground/8"
          />
        </div>
      ) : null}
    </InspectorPanel>
  );
}
