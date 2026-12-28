import { zodResolver } from "@hookform/resolvers/zod";
import {
  type CreateHolidayDto,
  createHolidaySchema,
  HOLIDAY_DEFAULT_MULTIPLIERS,
  HOLIDAY_TYPE_LABELS,
  HOLIDAY_TYPES,
  type HolidayRecord,
  type HolidayTemplateRecord,
  type HolidayType,
  type HolidayTypeRecord,
  type OrgOptionItem,
} from "@starter/shared";
import {
  Bookmark,
  Check,
  ChevronDown,
  Clock,
  MapPin,
  Search,
  SlidersHorizontal,
  Trash2,
} from "lucide-react";
import { useMemo, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/calendar";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input, Textarea } from "@/components/ui/input";
import { InspectorPanel } from "@/components/ui/inspector";
import { Popover } from "@/components/ui/popover";
import { SelectMenu } from "@/components/ui/select";
import { TimePicker } from "@/components/ui/time-picker";
import { cn } from "@/lib/utils";
import {
  formatHolidayRangeSummary,
  getHolidayTypeLabel,
  getHolidayTypeStyle,
} from "./holiday-calendar-utils";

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
  templates = [],
  holidayTypes = [],
  canMutate,
  isSaving,
  isDeleting,
  onClose,
  onManageSetup,
  onDateRangePreviewChange,
  onSubmitHoliday,
  onDeleteHoliday,
}: {
  open: boolean;
  mode: "create" | "edit";
  holiday: HolidayRecord | null;
  defaultDate: string;
  offices: OrgOptionItem[];
  templates?: HolidayTemplateRecord[];
  holidayTypes?: HolidayTypeRecord[];
  canMutate: boolean;
  isSaving: boolean;
  isDeleting: boolean;
  onClose: () => void;
  onManageSetup?: () => void;
  onDateRangePreviewChange?: (range: { from: string; to: string }) => void;
  onSubmitHoliday: (dto: CreateHolidayDto) => void;
  onDeleteHoliday: (id: number) => void;
}) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [templatePickerOpen, setTemplatePickerOpen] = useState(false);
  const [templateSearch, setTemplateSearch] = useState("");
  const [selectedTemplateId, setSelectedTemplateId] = useState<number | null>(null);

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
          payMultiplier: HOLIDAY_DEFAULT_MULTIPLIERS.regular_holiday ?? "2.00",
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
  const typeStyle = getHolidayTypeStyle(watchedType, holidayTypes);

  const officeOptions = [
    { value: "nationwide", label: "Nationwide (All Offices)" },
    ...offices.map((o) => ({ value: String(o.id), label: `${o.label} (${o.code})` })),
  ];

  const categoryOptions =
    holidayTypes.length > 0
      ? holidayTypes.map((t) => ({ value: t.code, label: t.name }))
      : HOLIDAY_TYPES.map((t) => ({
          value: t,
          label: HOLIDAY_TYPE_LABELS[t] ?? t,
        }));

  const activeTemplates = useMemo(() => templates.filter((tpl) => tpl.isActive), [templates]);

  const filteredTemplates = useMemo(() => {
    const q = templateSearch.trim().toLowerCase();
    if (!q) return activeTemplates;
    return activeTemplates.filter(
      (tpl) =>
        tpl.name.toLowerCase().includes(q) ||
        getHolidayTypeLabel(tpl.holidayType, holidayTypes).toLowerCase().includes(q) ||
        (tpl.isPaid ? "with pay" : "without pay").includes(q),
    );
  }, [activeTemplates, holidayTypes, templateSearch]);

  const selectedTemplate = useMemo(
    () => activeTemplates.find((tpl) => tpl.id === selectedTemplateId) ?? null,
    [activeTemplates, selectedTemplateId],
  );

  const applyTemplate = (tpl: HolidayTemplateRecord) => {
    setSelectedTemplateId(tpl.id);
    form.setValue("title", tpl.name, { shouldValidate: true });
    form.setValue("holidayType", tpl.holidayType, { shouldValidate: true });
    form.setValue("isPaid", tpl.isPaid, { shouldValidate: true });
    form.setValue("payMultiplier", tpl.payMultiplier, { shouldValidate: true });
    form.setValue("allDay", tpl.allDay, { shouldValidate: true });
    form.setValue("startTime", tpl.startTime ? tpl.startTime.slice(0, 5) : "08:00", {
      shouldValidate: true,
    });
    form.setValue("endTime", tpl.endTime ? tpl.endTime.slice(0, 5) : "17:00", {
      shouldValidate: true,
    });
    form.setValue("isRecurring", tpl.isRecurring, { shouldValidate: true });
    form.setValue("locationLabel", tpl.locationLabel ?? "", { shouldValidate: true });
    form.setValue("remarks", tpl.remarks ?? "", { shouldValidate: true });
    setTemplatePickerOpen(false);
    setTemplateSearch("");
  };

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
        {/* Quick Select from Holiday Setup Catalog */}
        {mode === "create" && canMutate ? (
          <div className="space-y-1.5 rounded-xl border border-border/80 bg-muted/20 p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-foreground">
                <Bookmark className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
                <span>Select from Holiday Setup</span>
              </span>
              {onManageSetup ? (
                <button
                  type="button"
                  onClick={onManageSetup}
                  className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-normal text-muted-foreground transition-colors hover:text-foreground"
                >
                  <SlidersHorizontal className="h-3 w-3" aria-hidden="true" />
                  <span>Manage setup</span>
                </button>
              ) : null}
            </div>

            <Popover
              open={templatePickerOpen}
              onOpenChange={setTemplatePickerOpen}
              align="start"
              className="w-[300px] p-2"
              trigger={
                <button
                  type="button"
                  aria-label="Choose from saved holidays"
                  onClick={() => setTemplatePickerOpen((o) => !o)}
                  className="flex h-9 w-full cursor-pointer items-center justify-between gap-2 rounded-lg border border-input bg-background px-3 text-xs text-foreground transition-colors hover:bg-muted/35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/25"
                >
                  {selectedTemplate ? (
                    <span className="flex min-w-0 items-center gap-2">
                      <span
                        className={cn(
                          "h-2 w-2 shrink-0 rounded-full",
                          getHolidayTypeStyle(selectedTemplate.holidayType, holidayTypes).dotColor,
                        )}
                      />
                      <span className="truncate font-medium">{selectedTemplate.name}</span>
                    </span>
                  ) : (
                    <span className="truncate text-muted-foreground">
                      {activeTemplates.length > 0
                        ? "Pick a saved holiday or suspension..."
                        : "No saved setups yet — click Manage setup"}
                    </span>
                  )}
                  <ChevronDown
                    className="h-3.5 w-3.5 shrink-0 text-muted-foreground"
                    aria-hidden="true"
                  />
                </button>
              }
            >
              <div className="space-y-2">
                <div className="relative">
                  <Search
                    className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground"
                    aria-hidden="true"
                  />
                  <Input
                    value={templateSearch}
                    onChange={(e) => setTemplateSearch(e.target.value)}
                    placeholder="Search holiday or suspension..."
                    className="h-8 rounded-lg pl-8 text-xs"
                  />
                </div>

                <div className="max-h-56 space-y-0.5 overflow-y-auto">
                  {filteredTemplates.length === 0 ? (
                    <p className="px-2 py-4 text-center text-[11px] text-muted-foreground">
                      No matching holiday setups.
                    </p>
                  ) : (
                    filteredTemplates.map((tpl) => {
                      const tplStyle = getHolidayTypeStyle(tpl.holidayType, holidayTypes);
                      const isPicked = selectedTemplateId === tpl.id;
                      return (
                        <button
                          key={tpl.id}
                          type="button"
                          onClick={() => applyTemplate(tpl)}
                          className={cn(
                            "flex w-full cursor-pointer items-start justify-between gap-2 rounded-lg px-2.5 py-2 text-left transition-colors hover:bg-muted/60",
                            isPicked && "bg-muted/70",
                          )}
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <span
                                className={cn(
                                  "h-1.5 w-1.5 shrink-0 rounded-full",
                                  tplStyle.dotColor,
                                )}
                              />
                              <span className="truncate text-xs font-medium text-foreground">
                                {tpl.name}
                              </span>
                            </div>
                            <div className="mt-0.5 flex flex-wrap items-center gap-1.5 pl-3 text-[10.5px] text-muted-foreground">
                              <span>{getHolidayTypeLabel(tpl.holidayType, holidayTypes)}</span>
                              <span>·</span>
                              <span className={tpl.isPaid ? "text-emerald-700" : "text-amber-700"}>
                                {tpl.isPaid ? "With Pay" : "Without Pay"}
                              </span>
                              <span>·</span>
                              <span className="font-mono tabular-nums">
                                {Number(tpl.payMultiplier).toFixed(2)}×
                              </span>
                            </div>
                          </div>
                          {isPicked ? (
                            <Check
                              className="mt-0.5 h-3.5 w-3.5 shrink-0 text-foreground"
                              aria-hidden="true"
                            />
                          ) : null}
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            </Popover>
          </div>
        ) : null}

        <Field>
          <FieldLabel htmlFor="holiday-title" required>
            Title
          </FieldLabel>
          <Input
            id="holiday-title"
            placeholder="Add a holiday or suspension title"
            disabled={!canMutate}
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
          <FieldLabel htmlFor="holiday-location" optional>
            Location or proclamation ref
          </FieldLabel>
          <div className="relative">
            <MapPin
              className="pointer-events-none absolute top-1/2 left-3.5 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground/75"
              aria-hidden="true"
            />
            <Input
              id="holiday-location"
              placeholder="Nationwide, city charter, or memo reference"
              disabled={!canMutate}
              className="pl-9"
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
                    const matched = holidayTypes.find((t) => t.code === nextType);
                    if (matched) {
                      form.setValue("isPaid", matched.defaultIsPaid, { shouldValidate: true });
                      form.setValue("payMultiplier", matched.defaultPayMultiplier, {
                        shouldValidate: true,
                      });
                    } else if (HOLIDAY_DEFAULT_MULTIPLIERS[nextType]) {
                      form.setValue("payMultiplier", HOLIDAY_DEFAULT_MULTIPLIERS[nextType], {
                        shouldValidate: true,
                      });
                    }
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
          <FieldLabel htmlFor="holiday-remarks" optional>
            Notes
          </FieldLabel>
          <Textarea
            id="holiday-remarks"
            rows={2}
            disabled={!canMutate}
            placeholder="Optional payroll instructions or announcement notes..."
            className="min-h-[72px] resize-none"
            {...form.register("remarks")}
          />
          <FieldError message={form.formState.errors.remarks?.message} />
        </Field>
      </form>
    </InspectorPanel>
  );
}
