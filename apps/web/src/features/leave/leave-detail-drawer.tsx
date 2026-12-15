import { zodResolver } from "@hookform/resolvers/zod";
import {
  type AdminEditLeaveDto,
  adminEditLeaveSchema,
  LEAVE_DURATION_TYPES,
  type LeaveApplicationRecord,
  type LeaveDurationType,
} from "@starter/shared";
import { useMutation, useQuery } from "@tanstack/react-query";
import {
  Ban,
  CheckCircle2,
  Clock,
  Download,
  Loader2,
  Paperclip,
  Pencil,
  Plus,
  ShieldCheck,
  Trash2,
  XCircle,
} from "lucide-react";
import { useState } from "react";
import { Controller, useFieldArray, useForm } from "react-hook-form";
import { ApplicationAuditTrail, EditedBadge } from "@/components/ui/application-audit-trail";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/calendar";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Textarea } from "@/components/ui/input";
import { InspectorPanel } from "@/components/ui/inspector";
import { GradientAvatar } from "@/components/ui/kpi-strip";
import { SelectMenu } from "@/components/ui/select";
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
import { formatShortTimestamp, getInitials } from "../approver-setup/approver-setup-utils";
import { APPROVAL_STATUS_META, formatDateShort } from "../overtime/overtime-utils";
import { formatDays, LEAVE_DURATION_LABELS } from "./leave-utils";

interface LeaveEditFormValues {
  leaveTypeId: number;
  reason: string;
  editReason: string;
  details: Array<{
    date: string;
    durationType: LeaveDurationType;
  }>;
}

export function LeaveDetailDrawer({
  open,
  onOpenChange,
  application,
  onMutated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  application: LeaveApplicationRecord | null;
  onMutated: (updated: LeaveApplicationRecord, message: string) => void;
}) {
  const [remarks, setRemarks] = useState("");
  const [actionError, setActionError] = useState<string | null>(null);
  const [isEditing, setIsEditing] = useState(false);

  const leaveOptionsQuery = useQuery({
    queryKey: ["leave", "filing-options"],
    queryFn: api.getLeaveFilingOptions,
    enabled: isEditing,
    staleTime: 60_000,
  });

  const form = useForm<LeaveEditFormValues>({
    resolver: zodResolver(adminEditLeaveSchema) as never,
    values: application
      ? {
          leaveTypeId: application.leaveTypeId,
          reason: application.reason,
          editReason: "",
          details: application.details.map((d) => ({
            date: d.date,
            durationType: d.durationType,
          })),
        }
      : { leaveTypeId: 0, reason: "", editReason: "", details: [] },
  });

  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: "details",
  });

  const approveMutation = useMutation({
    mutationFn: (id: number) =>
      api.approveLeaveApplication(id, { remarks: remarks.trim() || undefined }),
    onSuccess: (updated) => {
      setRemarks("");
      setActionError(null);
      onMutated(updated, `Leave request #${updated.id} approved.`);
    },
    onError: (err) => {
      const message = err instanceof Error ? err.message : "Approval failed";
      setActionError(message);
      toast.error("Approval failed", { description: message });
    },
  });

  const disapproveMutation = useMutation({
    mutationFn: (id: number) =>
      api.disapproveLeaveApplication(id, { remarks: remarks.trim() || undefined }),
    onSuccess: (updated) => {
      setRemarks("");
      setActionError(null);
      onMutated(updated, `Leave request #${updated.id} disapproved.`);
    },
    onError: (err) => {
      const message = err instanceof Error ? err.message : "Disapproval failed";
      setActionError(message);
      toast.error("Disapproval failed", { description: message });
    },
  });

  const cancelMutation = useMutation({
    mutationFn: (id: number) =>
      api.cancelLeaveApplication(id, { remarks: remarks.trim() || undefined }),
    onSuccess: (updated) => {
      setRemarks("");
      setActionError(null);
      onMutated(updated, `Leave request #${updated.id} cancelled.`);
    },
    onError: (err) => {
      const message = err instanceof Error ? err.message : "Cancellation failed";
      setActionError(message);
      toast.error("Cancellation failed", { description: message });
    },
  });

  const editMutation = useMutation({
    mutationFn: ({ id, dto }: { id: number; dto: AdminEditLeaveDto }) =>
      api.adminEditLeaveApplication(id, dto),
    onSuccess: (updated) => {
      setIsEditing(false);
      setActionError(null);
      onMutated(updated, `Leave #${updated.id} updated and logged to audit trail.`);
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

  const leaveTypeOptions = (leaveOptionsQuery.data?.leaveTypes ?? []).map((lt) => ({
    value: String(lt.id),
    label: `${lt.code} — ${lt.name}`,
  }));
  if (!leaveTypeOptions.some((o) => o.value === String(application.leaveTypeId))) {
    leaveTypeOptions.unshift({
      value: String(application.leaveTypeId),
      label: `${application.leaveTypeCode} — ${application.leaveTypeName}`,
    });
  }

  const handleEditSubmit = form.handleSubmit((values) => {
    const parsed = adminEditLeaveSchema.parse(values);
    editMutation.mutate({ id: application.id, dto: parsed });
  });

  return (
    <InspectorPanel
      open={open}
      onClose={() => {
        setIsEditing(false);
        onOpenChange(false);
      }}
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
            <Button type="submit" form="lv-admin-edit-form" size="sm" disabled={isBusy}>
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
        <form id="lv-admin-edit-form" noValidate onSubmit={handleEditSubmit} className="space-y-4">
          <div className="rounded-xl border border-amber-500/25 bg-amber-500/8 px-3 py-2 text-[11.5px] text-amber-900 dark:text-amber-200">
            Admin edits are logged to the audit trail and automatically reconcile pending/used leave
            credits.
          </div>

          <Field>
            <FieldLabel htmlFor="lv-edit-type" required>
              Leave type
            </FieldLabel>
            <Controller
              control={form.control}
              name="leaveTypeId"
              render={({ field }) => (
                <SelectMenu
                  id="lv-edit-type"
                  value={String(field.value)}
                  onValueChange={(v) => field.onChange(Number(v))}
                  options={leaveTypeOptions}
                />
              )}
            />
          </Field>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[12.5px] font-medium text-foreground">Leave dates</span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-7 px-2 text-[11px]"
                onClick={() =>
                  append({
                    date: new Date().toISOString().slice(0, 10),
                    durationType: "whole_day",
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
                    Day #{idx + 1}
                  </span>
                  {fields.length > 1 ? (
                    <button
                      type="button"
                      aria-label={`Remove day ${idx + 1}`}
                      onClick={() => remove(idx)}
                      className="cursor-pointer rounded p-1 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  ) : null}
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <Controller
                    control={form.control}
                    name={`details.${idx}.date`}
                    render={({ field }) => (
                      <DatePicker
                        value={field.value}
                        allowClear={false}
                        onChange={field.onChange}
                      />
                    )}
                  />
                  <Controller
                    control={form.control}
                    name={`details.${idx}.durationType`}
                    render={({ field }) => (
                      <SelectMenu
                        value={field.value}
                        onValueChange={(v) => field.onChange(v as LeaveDurationType)}
                        options={LEAVE_DURATION_TYPES.map((dt) => ({
                          value: dt,
                          label: LEAVE_DURATION_LABELS[dt],
                        }))}
                      />
                    )}
                  />
                </div>
                <FieldError message={form.formState.errors.details?.[idx]?.date?.message} />
              </div>
            ))}
          </div>

          <Field>
            <FieldLabel htmlFor="lv-edit-reason" required>
              Leave reason
            </FieldLabel>
            <Textarea id="lv-edit-reason" rows={2} {...form.register("reason")} />
            <FieldError message={form.formState.errors.reason?.message} />
          </Field>

          <Field>
            <FieldLabel htmlFor="lv-audit-reason" required>
              Admin edit reason (audit trail)
            </FieldLabel>
            <Textarea
              id="lv-audit-reason"
              rows={2}
              placeholder="Explain why this leave application is being edited..."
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
                <p className="text-lg leading-tight font-semibold tracking-tight tabular-nums text-foreground">
                  {formatDays(application.totalDays)}
                </p>
                <p className="text-[11px] text-muted-foreground">
                  Leave #{application.id} · {formatShortTimestamp(application.submittedAt)}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap justify-end gap-1">
              <Badge variant="blue">{application.leaveTypeCode}</Badge>
              {!application.isPaid ? <Badge variant="neutral">Unpaid</Badge> : null}
              {application.autoApproved ? <Badge variant="purple">Auto</Badge> : null}
            </div>
          </div>

          {/* Key-value rows */}
          <dl className="divide-y divide-border/60 border-y border-border/70 text-xs">
            <div className="flex items-center justify-between gap-3 py-2.5">
              <dt className="text-muted-foreground">Leave type</dt>
              <dd className="font-medium text-foreground">{application.leaveTypeName}</dd>
            </div>
            <div className="flex items-center justify-between gap-3 py-2.5">
              <dt className="text-muted-foreground">Filed by</dt>
              <dd className="font-medium text-foreground">{application.filedByName ?? "Self"}</dd>
            </div>
          </dl>

          {/* Private Attachment Download */}
          {application.hasAttachment ? (
            <div className="flex items-center justify-between gap-3 rounded-lg border border-border/80 bg-muted/35 px-3 py-2">
              <div className="flex min-w-0 items-center gap-2 text-xs">
                <Paperclip
                  className="h-3.5 w-3.5 shrink-0 text-muted-foreground"
                  aria-hidden="true"
                />
                <span className="truncate font-medium text-foreground">
                  {application.attachmentName ?? "Supporting Document"}
                </span>
              </div>
              <a
                href={api.getLeaveAttachmentUrl(application.id)}
                target="_blank"
                rel="noreferrer"
                className="inline-flex shrink-0 items-center gap-1 rounded-md border border-border bg-background px-2 py-1 text-[11px] font-medium text-foreground transition-colors hover:bg-muted"
              >
                <Download className="h-3 w-3" aria-hidden="true" />
                <span>Download</span>
              </a>
            </div>
          ) : null}

          {/* Per-Date Breakdown */}
          <div className="space-y-2">
            <p className="text-[11.5px] font-medium text-muted-foreground">
              Requested dates ({application.details.length})
            </p>
            <div className="overflow-hidden rounded-lg border border-border/75">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="px-2.5">Date</TableHead>
                    <TableHead className="px-2.5">Duration</TableHead>
                    <TableHead className="px-2.5 text-right">Days</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {application.details.map((row) => (
                    <TableRow key={row.id}>
                      <TableCell className="px-2.5 py-2 text-xs font-medium">
                        {formatDateShort(row.date)}
                      </TableCell>
                      <TableCell className="px-2.5 py-2 text-[11.5px] text-muted-foreground">
                        {LEAVE_DURATION_LABELS[row.durationType]}
                      </TableCell>
                      <TableCell className="px-2.5 py-2 text-right text-xs font-medium tabular-nums">
                        {row.dayValue.toFixed(2)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </div>

          {/* Note / Reason */}
          <div className="space-y-1">
            <p className="text-[11.5px] font-medium text-muted-foreground">Note</p>
            <p className="text-xs leading-relaxed text-foreground whitespace-pre-wrap">
              {application.reason}
            </p>
          </div>

          {/* Approval Timeline */}
          <div className="space-y-2">
            <p className="text-[11.5px] font-medium text-muted-foreground">Approval timeline</p>
            {application.approvals.length === 0 ? (
              <div className="flex items-center gap-2 rounded-lg bg-muted/60 px-3 py-2.5 text-xs text-muted-foreground">
                <ShieldCheck className="h-4 w-4 shrink-0 text-foreground" aria-hidden="true" />
                <span>Auto-approved upon submission.</span>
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
                  htmlFor="lv-detail-remarks"
                  className="text-[11.5px] font-medium text-muted-foreground"
                >
                  Decision remarks (optional)
                </label>
                <span className="text-[10.5px] tabular-nums text-muted-foreground">
                  {remarks.length} / 5,000
                </span>
              </div>
              <Textarea
                id="lv-detail-remarks"
                rows={2}
                maxLength={5000}
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                placeholder="Optional approval, disapproval, or cancellation remarks..."
                className="min-h-[64px]"
              />
            </div>
          ) : null}
        </>
      )}
    </InspectorPanel>
  );
}
