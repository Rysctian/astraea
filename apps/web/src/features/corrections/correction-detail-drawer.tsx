import { zodResolver } from "@hookform/resolvers/zod";
import {
  type AdminEditCorrectionDto,
  adminEditCorrectionSchema,
  type CorrectionApplicationRecord,
} from "@starter/shared";
import { useMutation } from "@tanstack/react-query";
import {
  Ban,
  CheckCircle2,
  Clock,
  Loader2,
  Pencil,
  Plus,
  ShieldCheck,
  Trash2,
  XCircle,
} from "lucide-react";
import { Fragment, useState } from "react";
import { Controller, useFieldArray, useForm } from "react-hook-form";
import { ApplicationAuditTrail, EditedBadge } from "@/components/ui/application-audit-trail";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/calendar";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Textarea } from "@/components/ui/input";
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
import { TimePicker } from "@/components/ui/time-picker";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import { formatShortTimestamp, getInitials } from "../approver-setup/approver-setup-utils";
import { APPROVAL_STATUS_META, formatDateShort } from "../overtime/overtime-utils";
import { formatSlotTime } from "./corrections-utils";

interface CorrectionEditFormValues {
  reason: string;
  editReason: string;
  details: Array<{
    date: string;
    amIn: string;
    amOut: string;
    pmIn: string;
    pmOut: string;
  }>;
}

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
  const [isEditing, setIsEditing] = useState(false);

  const form = useForm<CorrectionEditFormValues>({
    resolver: zodResolver(adminEditCorrectionSchema) as never,
    values: application
      ? {
          reason: application.reason,
          editReason: "",
          details: application.details.map((d) => ({
            date: d.date,
            amIn: d.amIn ? d.amIn.slice(0, 5) : "",
            amOut: d.amOut ? d.amOut.slice(0, 5) : "",
            pmIn: d.pmIn ? d.pmIn.slice(0, 5) : "",
            pmOut: d.pmOut ? d.pmOut.slice(0, 5) : "",
          })),
        }
      : { reason: "", editReason: "", details: [] },
  });

  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: "details",
  });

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

  const editMutation = useMutation({
    mutationFn: ({ id, dto }: { id: number; dto: AdminEditCorrectionDto }) =>
      api.adminEditCorrectionApplication(id, dto),
    onSuccess: (updated) => {
      setIsEditing(false);
      setActionError(null);
      onMutated(updated, `Correction #${updated.id} updated and logged to audit trail.`);
    },
    onError: (err) => {
      const message = err instanceof Error ? err.message : "Failed to save edits";
      setActionError(message);
      toast.error("Edit failed", { description: message });
    },
  });

  const isBusy =
    approveMutation.isPending ||
    disapproveMutation.isPending ||
    cancelMutation.isPending ||
    editMutation.isPending;

  if (!application) return null;

  const statusMeta = APPROVAL_STATUS_META[application.status];
  const hasAnyAction = application.canApprove || application.canDisapprove || application.canCancel;

  const handleEditSubmit = form.handleSubmit((values) => {
    const parsed = adminEditCorrectionSchema.parse({
      reason: values.reason,
      editReason: values.editReason,
      details: values.details.map((d) => ({
        date: d.date,
        amIn: d.amIn || null,
        amOut: d.amOut || null,
        pmIn: d.pmIn || null,
        pmOut: d.pmOut || null,
      })),
    });
    editMutation.mutate({ id: application.id, dto: parsed });
  });

  return (
    <InspectorPanel
      open={open}
      onClose={() => {
        setIsEditing(false);
        onOpenChange(false);
      }}
      className="lg:w-[440px]"
      title={application.employeeName}
      subtitle={`${application.employeeId}${application.employeeDepartment ? ` · ${application.employeeDepartment}` : ""}`}
      badge={
        <div className="flex items-center gap-1.5">
          <Badge variant={statusMeta.variant} dotColor={statusMeta.dotColor}>
            {statusMeta.label}
          </Badge>
          <EditedBadge
            editedByName={application.lastEditedByName}
            editedAt={application.lastEditedAt}
          />
        </div>
      }
      footer={
        isEditing ? (
          <div className="flex w-full items-center justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isBusy}
              onClick={() => {
                setIsEditing(false);
                setActionError(null);
              }}
            >
              Cancel
            </Button>
            <Button type="submit" form="corr-admin-edit-form" size="sm" disabled={isBusy}>
              {editMutation.isPending ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : null}
              Save changes
            </Button>
          </div>
        ) : hasAnyAction || application.canEdit ? (
          <>
            <div className="flex items-center gap-1.5">
              {application.canEdit ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isBusy}
                  onClick={() => {
                    setActionError(null);
                    setIsEditing(true);
                  }}
                >
                  <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                  Edit
                </Button>
              ) : null}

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

      {isEditing ? (
        <form
          id="corr-admin-edit-form"
          noValidate
          onSubmit={handleEditSubmit}
          className="space-y-4"
        >
          <div className="rounded-xl border border-amber-500/25 bg-amber-500/8 px-3 py-2 text-[11.5px] text-amber-900 dark:text-amber-200">
            Admin edits are permanently logged. If this correction is already approved, synced
            attendance logs will be updated automatically.
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[12.5px] font-medium text-foreground">Corrected dates</span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-7 px-2 text-[11px]"
                onClick={() =>
                  append({
                    date: new Date().toISOString().slice(0, 10),
                    amIn: "08:00",
                    amOut: "",
                    pmIn: "",
                    pmOut: "17:00",
                  })
                }
              >
                <Plus className="h-3 w-3" aria-hidden="true" />
                Add date
              </Button>
            </div>

            {fields.map((fieldItem, idx) => (
              <div
                key={fieldItem.id}
                className="space-y-2 rounded-xl border border-border/75 bg-muted/20 p-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium text-muted-foreground">
                    Date #{idx + 1}
                  </span>
                  {fields.length > 1 ? (
                    <button
                      type="button"
                      aria-label={`Remove date ${idx + 1}`}
                      onClick={() => remove(idx)}
                      className="cursor-pointer rounded p-1 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  ) : null}
                </div>

                <Controller
                  control={form.control}
                  name={`details.${idx}.date`}
                  render={({ field }) => (
                    <DatePicker value={field.value} allowClear={false} onChange={field.onChange} />
                  )}
                />

                <div className="grid grid-cols-2 gap-2">
                  <Field>
                    <FieldLabel>AM In</FieldLabel>
                    <Controller
                      control={form.control}
                      name={`details.${idx}.amIn`}
                      render={({ field }) => (
                        <TimePicker
                          value={field.value}
                          allowClear
                          placeholder="—"
                          onChange={field.onChange}
                        />
                      )}
                    />
                  </Field>
                  <Field>
                    <FieldLabel>AM Out</FieldLabel>
                    <Controller
                      control={form.control}
                      name={`details.${idx}.amOut`}
                      render={({ field }) => (
                        <TimePicker
                          value={field.value}
                          allowClear
                          placeholder="—"
                          onChange={field.onChange}
                        />
                      )}
                    />
                  </Field>
                  <Field>
                    <FieldLabel>PM In</FieldLabel>
                    <Controller
                      control={form.control}
                      name={`details.${idx}.pmIn`}
                      render={({ field }) => (
                        <TimePicker
                          value={field.value}
                          allowClear
                          placeholder="—"
                          onChange={field.onChange}
                        />
                      )}
                    />
                  </Field>
                  <Field>
                    <FieldLabel>PM Out</FieldLabel>
                    <Controller
                      control={form.control}
                      name={`details.${idx}.pmOut`}
                      render={({ field }) => (
                        <TimePicker
                          value={field.value}
                          allowClear
                          placeholder="—"
                          onChange={field.onChange}
                        />
                      )}
                    />
                  </Field>
                </div>
                <FieldError
                  message={
                    form.formState.errors.details?.[idx]?.date?.message ??
                    form.formState.errors.details?.[idx]?.amIn?.message
                  }
                />
              </div>
            ))}
          </div>

          <Field>
            <FieldLabel htmlFor="corr-edit-reason" required>
              Correction reason
            </FieldLabel>
            <Textarea id="corr-edit-reason" rows={2} {...form.register("reason")} />
            <FieldError message={form.formState.errors.reason?.message} />
          </Field>

          <Field>
            <FieldLabel htmlFor="corr-audit-reason" required>
              Admin edit reason (audit trail)
            </FieldLabel>
            <Textarea
              id="corr-audit-reason"
              rows={2}
              placeholder="Explain why this attendance correction is being edited..."
              {...form.register("editReason")}
            />
            <FieldError message={form.formState.errors.editReason?.message} />
          </Field>
        </form>
      ) : (
        <>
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
                              ? "font-medium text-blue-600 dark:text-blue-400"
                              : "text-foreground",
                          )}
                        >
                          {formatSlotTime(row.amIn)}
                        </TableCell>
                        <TableCell
                          className={cn(
                            "px-2 py-1.5 tabular-nums text-[11px]",
                            row.amOut !== row.oldAmOut
                              ? "font-medium text-blue-600 dark:text-blue-400"
                              : "text-foreground",
                          )}
                        >
                          {formatSlotTime(row.amOut)}
                        </TableCell>
                        <TableCell
                          className={cn(
                            "px-2 py-1.5 tabular-nums text-[11px]",
                            row.pmIn !== row.oldPmIn
                              ? "font-medium text-blue-600 dark:text-blue-400"
                              : "text-foreground",
                          )}
                        >
                          {formatSlotTime(row.pmIn)}
                        </TableCell>
                        <TableCell
                          className={cn(
                            "px-2 py-1.5 tabular-nums text-[11px]",
                            row.pmOut !== row.oldPmOut
                              ? "font-medium text-blue-600 dark:text-blue-400"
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

          {/* Admin Edit Audit Trail */}
          <ApplicationAuditTrail entries={application.auditTrail} />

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
              <Textarea
                id="corr-detail-remarks"
                rows={2}
                maxLength={5000}
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder="Optional approval, disapproval, or cancellation note..."
                className="min-h-[64px]"
              />
            </div>
          ) : null}
        </>
      )}
    </InspectorPanel>
  );
}
