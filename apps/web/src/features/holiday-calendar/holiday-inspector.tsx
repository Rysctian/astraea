import { zodResolver } from "@hookform/resolvers/zod";
import {
  type CreateHolidayDto,
  createHolidaySchema,
  HOLIDAY_DEFAULT_MULTIPLIERS,
  HOLIDAY_TYPE_LABELS,
  HOLIDAY_TYPES,
  type HolidayRecord,
  type HolidayType,
  type OrgOptionItem,
} from "@starter/shared";
import { Clock, MapPin, Trash2 } from "lucide-react";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/calendar";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { InspectorPanel } from "@/components/ui/inspector";
import { SelectMenu } from "@/components/ui/select";
import { TimePicker } from "@/components/ui/time-picker";
import { cn } from "@/lib/utils";
import { formatHolidayRangeSummary, HOLIDAY_TYPE_STYLES } from "./holiday-calendar-utils";

interface HolidayFormValues {
  title: string;
  holidayType: HolidayType;
  dateFrom: string;
  dateTo: string;
  allDay: boolean;
  startTime: string | null;
  endTime: string | null;
  officeId: number | null;
  locationLabel: string | null;
  payMultiplier: string;
  isRecurring: boolean;
  isPaid: boolean;
  remarks: string | null;
  isActive: boolean;
}

export function HolidayInspector({
  open,
  mode,
  holiday,
  defaultDate,
  offices,
  canMutate,
  isSaving,
  isDeleting,
  onClose,
  onDateRangePreviewChange,
  onSubmitHoliday,
  onDeleteHoliday,
}: {
  open: boolean;
  mode: "create" | "edit";
  holiday: HolidayRecord | null;
  defaultDate: string;
  offices: OrgOptionItem[];
  canMutate: boolean;
  isSaving: boolean;
  isDeleting: boolean;
  onClose: () => void;
  onDateRangePreviewChange?: (range: { from: string; to: string }) => void;
  onSubmitHoliday: (dto: CreateHolidayDto) => void;
  onDeleteHoliday: (id: number) => void;
}) {
  const [confirmDelete, setConfirmDelete] = useState(false);

  const initialValues: HolidayFormValues =
    mode === "edit" && holiday
      ? {
          title: holiday.title,
          holidayType: holiday.holidayType,
          dateFrom: holiday.dateFrom,
          dateTo: holiday.dateTo,
          allDay: holiday.allDay,
          startTime: holiday.startTime ? holiday.startTime.slice(0, 5) : "13:00",
          endTime: holiday.endTime ? holiday.endTime.slice(0, 5) : "17:00",
          officeId: holiday.officeId,
          locationLabel: holiday.locationLabel ?? "",
          payMultiplier: holiday.payMultiplier,
          isRecurring: holiday.isRecurring,
          isPaid: holiday.isPaid,
          remarks: holiday.remarks ?? "",
          isActive: holiday.isActive,
        }
      : {
          title: "",
          holidayType: "regular_holiday",
          dateFrom: defaultDate,
          dateTo: defaultDate,
          allDay: true,
          startTime: "08:00",
          endTime: "17:00",
          officeId: null,
          locationLabel: "",
          payMultiplier: HOLIDAY_DEFAULT_MULTIPLIERS.regular_holiday,
          isRecurring: true,
          isPaid: true,
          remarks: "",
          isActive: true,
        };

  const form = useForm<HolidayFormValues>({
    resolver: zodResolver(createHolidaySchema) as never,
    values: initialValues,
  });

  const watchedFrom = form.watch("dateFrom");
  const watchedTo = form.watch("dateTo");
  const watchedAllDay = form.watch("allDay");
  const watchedType = form.watch("holidayType");
  const typeStyle = HOLIDAY_TYPE_STYLES[watchedType] ?? HOLIDAY_TYPE_STYLES.regular_holiday;

  const officeOptions = [
    { value: "nationwide", label: "Nationwide (All Offices)" },
    ...offices.map((o) => ({ value: String(o.id), label: `${o.label} (${o.code})` })),
  ];

  const categoryOptions = HOLIDAY_TYPES.map((t) => ({
    value: t,
    label: HOLIDAY_TYPE_LABELS[t],
  }));

  const handleFormSubmit = form.handleSubmit((values) => {
    const parsed = createHolidaySchema.parse({
      ...values,
      startTime: values.allDay ? null : values.startTime,
      endTime: values.allDay ? null : values.endTime,
    });
    onSubmitHoliday(parsed);
  });

  const panelTitle =
    mode === "edit" ? (canMutate ? "Edit holiday" : "Holiday details") : "New holiday";

  return (
    <InspectorPanel
      open={open}
      onClose={() => {
        setConfirmDelete(false);
        onClose();
      }}
      title={panelTitle}
      footer={
        canMutate ? (
          <div className="flex w-full items-center justify-between gap-2">
            <div>
              {mode === "edit" && holiday ? (
                confirmDelete ? (
                  <div className="flex items-center gap-1.5">
                    <Button
                      type="button"
                      size="sm"
                      variant="destructive"
                      disabled={isDeleting || isSaving}
                      onClick={() => onDeleteHoliday(holiday.id)}
                      className="h-8 rounded-lg px-2.5 text-xs"
                    >
                      {isDeleting ? "Deleting..." : "Confirm"}
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      disabled={isDeleting}
                      onClick={() => setConfirmDelete(false)}
                      className="h-8 rounded-lg px-2 text-xs"
                    >
                      Keep
                    </Button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    disabled={isDeleting || isSaving}
                    className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg px-2 text-xs text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive disabled:opacity-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Delete</span>
                  </button>
                )
              ) : null}
            </div>

            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={onClose}
                disabled={isSaving || isDeleting}
                className="h-8.5 rounded-lg px-3 text-xs font-normal text-muted-foreground hover:text-foreground"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                form="holiday-inspector-form"
                size="sm"
                disabled={isSaving || isDeleting}
                className="h-8.5 rounded-lg px-4 text-xs font-medium"
              >
                {isSaving ? "Saving..." : mode === "edit" ? "Save changes" : "Save holiday"}
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex w-full justify-end">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onClose}
              className="h-8 rounded-lg px-3 text-xs"
            >
              Close
            </Button>
          </div>
        )
      }
    >
      <form
        id="holiday-inspector-form"
        noValidate
        onSubmit={handleFormSubmit}
        className="space-y-4"
      >
        <Field>
          <FieldLabel htmlFor="holiday-title">Title</FieldLabel>
          <Input
            id="holiday-title"
            placeholder="Add a holiday or suspension title"
            disabled={!canMutate}
            className="h-9.5 rounded-xl text-xs"
            {...form.register("title")}
          />
          <FieldError message={form.formState.errors.title?.message} />
        </Field>

        {/* Human-readable range summary + Date From / Date To pickers */}
        <div className="space-y-2.5">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Clock className="h-3.5 w-3.5 shrink-0 text-muted-foreground/80" aria-hidden="true" />
            <span>{formatHolidayRangeSummary(watchedFrom, watchedTo)}</span>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <Field>
              <FieldLabel htmlFor="holiday-date-from">Start date</FieldLabel>
              <Controller
                control={form.control}
                name="dateFrom"
                render={({ field }) => (
                  <DatePicker
                    id="holiday-date-from"
                    value={field.value}
                    allowClear={false}
                    disabled={!canMutate}
                    onChange={(next) => {
                      field.onChange(next);
                      const currentTo = form.getValues("dateTo");
                      const adjustedTo = !currentTo || currentTo < next ? next : currentTo;
                      if (adjustedTo !== currentTo) {
                        form.setValue("dateTo", adjustedTo, { shouldValidate: true });
                      }
                      onDateRangePreviewChange?.({ from: next, to: adjustedTo });
                    }}
                  />
                )}
              />
              <FieldError message={form.formState.errors.dateFrom?.message} />
            </Field>

            <Field>
              <FieldLabel htmlFor="holiday-date-to">End date</FieldLabel>
              <Controller
                control={form.control}
                name="dateTo"
                render={({ field }) => (
                  <DatePicker
                    id="holiday-date-to"
                    value={field.value}
                    allowClear={false}
                    disabled={!canMutate}
                    onChange={(next) => {
                      field.onChange(next);
                      onDateRangePreviewChange?.({
                        from: form.getValues("dateFrom"),
                        to: next,
                      });
                    }}
                  />
                )}
              />
              <FieldError message={form.formState.errors.dateTo?.message} />
            </Field>
          </div>
        </div>

        {/* All day toggle + Starts / Ends time pickers (matching Copperline/Northstar screenshot) */}
        <div className="space-y-2.5">
          <Controller
            control={form.control}
            name="allDay"
            render={({ field }) => (
              <label
                htmlFor="holiday-all-day"
                className="inline-flex cursor-pointer items-center gap-2.5 text-xs text-foreground select-none"
              >
                <Checkbox
                  id="holiday-all-day"
                  checked={field.value}
                  disabled={!canMutate}
                  onCheckedChange={(checked) => field.onChange(checked)}
                />
                <span>All day</span>
              </label>
            )}
          />

          <div className={cn("grid grid-cols-2 gap-2.5", watchedAllDay && "opacity-55")}>
            <Field>
              <FieldLabel htmlFor="holiday-start-time">Starts</FieldLabel>
              <Controller
                control={form.control}
                name="startTime"
                render={({ field }) => (
                  <TimePicker
                    id="holiday-start-time"
                    value={watchedAllDay ? "08:00" : (field.value ?? "08:00")}
                    disabled={!canMutate || watchedAllDay}
                    onChange={(val) => field.onChange(val)}
                  />
                )}
              />
              <FieldError message={form.formState.errors.startTime?.message} />
            </Field>

            <Field>
              <FieldLabel htmlFor="holiday-end-time">Ends</FieldLabel>
              <Controller
                control={form.control}
                name="endTime"
                render={({ field }) => (
                  <TimePicker
                    id="holiday-end-time"
                    value={watchedAllDay ? "17:00" : (field.value ?? "17:00")}
                    disabled={!canMutate || watchedAllDay}
                    onChange={(val) => field.onChange(val)}
                  />
                )}
              />
              <FieldError message={form.formState.errors.endTime?.message} />
            </Field>
          </div>
        </div>

        {/* Office Scope & Proclamation / Location Note */}
        <Field>
          <FieldLabel htmlFor="holiday-office">Office coverage</FieldLabel>
          <Controller
            control={form.control}
            name="officeId"
            render={({ field }) => (
              <SelectMenu
                id="holiday-office"
                value={field.value ? String(field.value) : "nationwide"}
                disabled={!canMutate}
                options={officeOptions}
                onValueChange={(val) => field.onChange(val === "nationwide" ? null : Number(val))}
              />
            )}
          />
        </Field>

        <Field>
          <FieldLabel htmlFor="holiday-location">Location or proclamation ref</FieldLabel>
          <div className="relative">
            <MapPin
              className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground/75"
              aria-hidden="true"
            />
            <Input
              id="holiday-location"
              placeholder="Nationwide, city charter, or memo reference"
              disabled={!canMutate}
              className="h-9 rounded-xl pl-8.5 text-xs"
              {...form.register("locationLabel")}
            />
          </div>
          <FieldError message={form.formState.errors.locationLabel?.message} />
        </Field>

        {/* Holiday Category (Calendar type) + Statutory Pay Multiplier */}
        <div className="grid grid-cols-[1fr_96px] gap-2.5">
          <Field>
            <FieldLabel htmlFor="holiday-category">
              <span className="inline-flex items-center gap-1.5">
                <span className={cn("h-2 w-2 rounded-full", typeStyle.dotColor)} />
                <span>Holiday category</span>
              </span>
            </FieldLabel>
            <Controller
              control={form.control}
              name="holidayType"
              render={({ field }) => (
                <SelectMenu
                  id="holiday-category"
                  value={field.value}
                  disabled={!canMutate}
                  options={categoryOptions}
                  onValueChange={(val) => {
                    const nextType = val as HolidayType;
                    field.onChange(nextType);
                    form.setValue("payMultiplier", HOLIDAY_DEFAULT_MULTIPLIERS[nextType], {
                      shouldValidate: true,
                    });
                  }}
                />
              )}
            />
          </Field>

          <Field>
            <FieldLabel htmlFor="holiday-multiplier">Pay rate (×)</FieldLabel>
            <Input
              id="holiday-multiplier"
              disabled={!canMutate}
              placeholder="2.00"
              className="h-9 rounded-lg font-mono text-xs tabular-nums"
              {...form.register("payMultiplier")}
            />
            <FieldError message={form.formState.errors.payMultiplier?.message} />
          </Field>
        </div>

        {/* Paid & Recurring toggles */}
        <div className="space-y-2 pt-0.5">
          <Controller
            control={form.control}
            name="isRecurring"
            render={({ field }) => (
              <label
                htmlFor="holiday-recurring"
                className="flex cursor-pointer items-start gap-2.5 select-none"
              >
                <Checkbox
                  id="holiday-recurring"
                  checked={field.value}
                  disabled={!canMutate}
                  onCheckedChange={(checked) => field.onChange(checked)}
                  className="mt-0.5"
                />
                <span className="min-w-0">
                  <span className="block text-xs text-foreground">Recurring annually</span>
                  <span className="block text-[11px] text-muted-foreground">
                    Fixed calendar date observed every year
                  </span>
                </span>
              </label>
            )}
          />

          <Controller
            control={form.control}
            name="isPaid"
            render={({ field }) => (
              <label
                htmlFor="holiday-paid"
                className="flex cursor-pointer items-center gap-2.5 text-xs text-foreground select-none"
              >
                <Checkbox
                  id="holiday-paid"
                  checked={field.value}
                  disabled={!canMutate}
                  onCheckedChange={(checked) => field.onChange(checked)}
                />
                <span>Paid holiday / excused absence on DTR</span>
              </label>
            )}
          />
        </div>

        {/* Optional Notes */}
        <Field>
          <FieldLabel htmlFor="holiday-remarks">Notes</FieldLabel>
          <textarea
            id="holiday-remarks"
            rows={2}
            disabled={!canMutate}
            placeholder="Optional payroll instructions or announcement notes..."
            className="w-full resize-none rounded-xl border border-input bg-background px-3 py-2 text-xs text-foreground placeholder:text-muted-foreground focus-visible:border-ring focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/25 disabled:cursor-not-allowed disabled:opacity-50"
            {...form.register("remarks")}
          />
          <FieldError message={form.formState.errors.remarks?.message} />
        </Field>
      </form>
    </InspectorPanel>
  );
}
