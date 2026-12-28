import { zodResolver } from "@hookform/resolvers/zod";
import {
  type CreateHolidayTemplateDto,
  type CreateHolidayTypeDto,
  createHolidayTemplateSchema,
  createHolidayTypeSchema,
  HOLIDAY_DEFAULT_MULTIPLIERS,
  HOLIDAY_TYPE_COLORS,
  HOLIDAY_TYPE_LABELS,
  HOLIDAY_TYPES,
  type HolidayTemplateRecord,
  type HolidayType,
  type HolidayTypeColor,
  type HolidayTypeRecord,
} from "@starter/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Bookmark, MapPin, Pencil, Plus, Search, Tag, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { ConfirmDialog } from "@/components/ui/dialog";
import {
  Drawer,
  DrawerBody,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input, Textarea } from "@/components/ui/input";
import { SelectMenu } from "@/components/ui/select";
import { toast } from "@/components/ui/sonner";
import { TabsList, TabsTrigger } from "@/components/ui/tabs";
import { TimePicker } from "@/components/ui/time-picker";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import {
  formatCompactTime,
  getHolidayTypeLabel,
  getHolidayTypeStyle,
  HOLIDAY_COLOR_STYLES,
} from "./holiday-calendar-utils";

interface TemplateFormValues {
  name: string;
  holidayType: HolidayType;
  isPaid: boolean;
  payMultiplier: string;
  allDay: boolean;
  startTime: string | null;
  endTime: string | null;
  isRecurring: boolean;
  locationLabel: string | null;
  remarks: string | null;
  isActive: boolean;
}

interface HolidayTypeFormValues {
  name: string;
  color: HolidayTypeColor;
  defaultIsPaid: boolean;
  defaultPayMultiplier: string;
  isActive: boolean;
}

const COLOR_LABELS: Record<HolidayTypeColor, string> = {
  rose: "Rose",
  amber: "Amber",
  sky: "Sky",
  violet: "Violet",
  teal: "Teal",
  emerald: "Emerald",
  blue: "Blue",
  neutral: "Slate",
};

function HolidayTypeDrawer({
  open,
  holidayType,
  onOpenChange,
  onSaved,
}: {
  open: boolean;
  holidayType: HolidayTypeRecord | null;
  onOpenChange: (open: boolean) => void;
  onSaved: () => void;
}) {
  const isEdit = holidayType !== null;

  const initialValues: HolidayTypeFormValues = holidayType
    ? {
        name: holidayType.name,
        color: holidayType.color,
        defaultIsPaid: holidayType.defaultIsPaid,
        defaultPayMultiplier: holidayType.defaultPayMultiplier,
        isActive: holidayType.isActive,
      }
    : {
        name: "",
        color: "blue",
        defaultIsPaid: true,
        defaultPayMultiplier: "1.00",
        isActive: true,
      };

  const form = useForm<HolidayTypeFormValues>({
    resolver: zodResolver(createHolidayTypeSchema) as never,
    values: initialValues,
  });

  const watchedColor = form.watch("color");

  const saveMutation = useMutation({
    mutationFn: (dto: CreateHolidayTypeDto) =>
      holidayType
        ? api.updateHolidayType(holidayType.id, {
            name: dto.name,
            color: dto.color,
            defaultIsPaid: dto.defaultIsPaid,
            defaultPayMultiplier: dto.defaultPayMultiplier,
            isActive: dto.isActive,
          })
        : api.createHolidayType(dto),
    onSuccess: (saved) => {
      toast.success(isEdit ? "Holiday type updated" : "Holiday type added", {
        description: `${saved.name} (${saved.defaultIsPaid ? "With Pay" : "Without Pay"} · ${Number(saved.defaultPayMultiplier).toFixed(2)}×)`,
      });
      onSaved();
      onOpenChange(false);
    },
    onError: (err: Error) => {
      toast.error(isEdit ? "Failed to update holiday type" : "Failed to add holiday type", {
        description: err.message,
      });
    },
  });

  const handleSubmit = form.handleSubmit((values) => {
    const parsed = createHolidayTypeSchema.parse(values);
    saveMutation.mutate(parsed);
  });

  return (
    <Drawer direction="right" open={open} onOpenChange={onOpenChange}>
      <DrawerContent size="md">
        <DrawerHeader>
          <DrawerTitle>{isEdit ? "Edit holiday type" : "Add holiday type"}</DrawerTitle>
          <DrawerDescription>
            Create a custom holiday or suspension category with its default color and pay rule.
          </DrawerDescription>
        </DrawerHeader>

        <DrawerBody>
          <form id="holiday-type-form" noValidate onSubmit={handleSubmit} className="space-y-4">
            <Field>
              <FieldLabel htmlFor="ht-name" required>
                Type name
              </FieldLabel>
              <Input
                id="ht-name"
                placeholder="e.g. Local Fiesta, Paid Suspension, Wellness Day"
                {...form.register("name")}
              />
              <FieldError message={form.formState.errors.name?.message} />
            </Field>

            <Field>
              <FieldLabel>Calendar badge color</FieldLabel>
              <Controller
                control={form.control}
                name="color"
                render={({ field }) => (
                  <div className="grid grid-cols-4 gap-2 pt-0.5">
                    {HOLIDAY_TYPE_COLORS.map((colorKey) => {
                      const style = HOLIDAY_COLOR_STYLES[colorKey];
                      const active = field.value === colorKey;
                      return (
                        <button
                          key={colorKey}
                          type="button"
                          onClick={() => field.onChange(colorKey)}
                          className={cn(
                            "flex cursor-pointer items-center gap-2 rounded-lg border px-2.5 py-2 text-xs transition-colors",
                            active
                              ? "border-foreground bg-muted/60 font-medium text-foreground"
                              : "border-border/80 bg-background font-normal text-muted-foreground hover:bg-muted/35 hover:text-foreground",
                          )}
                        >
                          <span
                            className={cn("h-2.5 w-2.5 shrink-0 rounded-full", style.dotColor)}
                          />
                          <span className="truncate">{COLOR_LABELS[colorKey]}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              />
            </Field>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field>
                <FieldLabel htmlFor="ht-pay-rule" required>
                  Default pay rule
                </FieldLabel>
                <Controller
                  control={form.control}
                  name="defaultIsPaid"
                  render={({ field }) => (
                    <SelectMenu
                      id="ht-pay-rule"
                      value={field.value ? "paid" : "unpaid"}
                      options={[
                        { value: "paid", label: "With Pay" },
                        { value: "unpaid", label: "Without Pay" },
                      ]}
                      onValueChange={(val) => {
                        const nextPaid = val === "paid";
                        field.onChange(nextPaid);
                        if (!nextPaid) {
                          form.setValue("defaultPayMultiplier", "0.00", { shouldValidate: true });
                        } else if (form.getValues("defaultPayMultiplier") === "0.00") {
                          form.setValue("defaultPayMultiplier", "1.00", { shouldValidate: true });
                        }
                      }}
                    />
                  )}
                />
              </Field>

              <Field>
                <FieldLabel htmlFor="ht-multiplier" required>
                  Default pay rate (×)
                </FieldLabel>
                <Input
                  id="ht-multiplier"
                  placeholder="1.00"
                  className="font-mono text-xs tabular-nums"
                  {...form.register("defaultPayMultiplier")}
                />
                <FieldError message={form.formState.errors.defaultPayMultiplier?.message} />
              </Field>
            </div>

            {/* Live Badge Preview */}
            <div className="rounded-xl border border-border/70 bg-muted/20 p-3">
              <p className="text-[11px] text-muted-foreground">Calendar pill preview</p>
              <div className="mt-2 inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs">
                <span
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded px-2 py-0.5 text-xs font-normal",
                    HOLIDAY_COLOR_STYLES[watchedColor].pillBg,
                    HOLIDAY_COLOR_STYLES[watchedColor].pillText,
                  )}
                >
                  <span
                    className={cn(
                      "h-1.5 w-1.5 rounded-full",
                      HOLIDAY_COLOR_STYLES[watchedColor].dotColor,
                    )}
                  />
                  <span>{form.watch("name").trim() || "Sample Holiday"}</span>
                </span>
              </div>
            </div>
          </form>
        </DrawerBody>

        <DrawerFooter>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={saveMutation.isPending}
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            form="holiday-type-form"
            size="sm"
            disabled={saveMutation.isPending}
          >
            {saveMutation.isPending ? "Saving..." : isEdit ? "Save changes" : "Add holiday type"}
          </Button>
        </DrawerFooter>
      </DrawerContent>
    </Drawer>
  );
}

function HolidayTemplateDrawer({
  open,
  template,
  holidayTypes,
  onOpenChange,
  onSaved,
}: {
  open: boolean;
  template: HolidayTemplateRecord | null;
  holidayTypes: HolidayTypeRecord[];
  onOpenChange: (open: boolean) => void;
  onSaved: () => void;
}) {
  const isEdit = template !== null;
  const fallbackType = holidayTypes[0]?.code ?? "regular_holiday";

  const initialValues: TemplateFormValues = template
    ? {
        name: template.name,
        holidayType: template.holidayType,
        isPaid: template.isPaid,
        payMultiplier: template.payMultiplier,
        allDay: template.allDay,
        startTime: template.startTime ? template.startTime.slice(0, 5) : "13:00",
        endTime: template.endTime ? template.endTime.slice(0, 5) : "17:00",
        isRecurring: template.isRecurring,
        locationLabel: template.locationLabel ?? "",
        remarks: template.remarks ?? "",
        isActive: template.isActive,
      }
    : {
        name: "",
        holidayType: fallbackType,
        isPaid: holidayTypes[0]?.defaultIsPaid ?? true,
        payMultiplier:
          holidayTypes[0]?.defaultPayMultiplier ??
          HOLIDAY_DEFAULT_MULTIPLIERS[fallbackType] ??
          "2.00",
        allDay: true,
        startTime: "13:00",
        endTime: "17:00",
        isRecurring: true,
        locationLabel: "",
        remarks: "",
        isActive: true,
      };

  const form = useForm<TemplateFormValues>({
    resolver: zodResolver(createHolidayTemplateSchema) as never,
    values: initialValues,
  });

  const watchedType = form.watch("holidayType");
  const watchedAllDay = form.watch("allDay");
  const typeStyle = getHolidayTypeStyle(watchedType, holidayTypes);

  const saveMutation = useMutation({
    mutationFn: (dto: CreateHolidayTemplateDto) =>
      template ? api.updateHolidayTemplate(template.id, dto) : api.createHolidayTemplate(dto),
    onSuccess: (saved) => {
      toast.success(isEdit ? "Holiday setup updated" : "Holiday setup saved", {
        description: `${saved.name} (${getHolidayTypeLabel(saved.holidayType, holidayTypes)} · ${saved.isPaid ? "With Pay" : "Without Pay"})`,
      });
      onSaved();
      onOpenChange(false);
    },
    onError: (err: Error) => {
      toast.error(isEdit ? "Failed to update holiday setup" : "Failed to save holiday setup", {
        description: err.message,
      });
    },
  });

  const categoryOptions =
    holidayTypes.length > 0
      ? holidayTypes.map((t) => ({ value: t.code, label: t.name }))
      : HOLIDAY_TYPES.map((t) => ({
          value: t,
          label: HOLIDAY_TYPE_LABELS[t] ?? t,
        }));

  const payStatusOptions = [
    { value: "paid", label: "With Pay" },
    { value: "unpaid", label: "Without Pay" },
  ];

  const handleSubmit = form.handleSubmit((values) => {
    const parsed = createHolidayTemplateSchema.parse({
      ...values,
      startTime: values.allDay ? null : values.startTime,
      endTime: values.allDay ? null : values.endTime,
    });
    saveMutation.mutate(parsed);
  });

  return (
    <Drawer direction="right" open={open} onOpenChange={onOpenChange}>
      <DrawerContent size="md">
        <DrawerHeader>
          <DrawerTitle>{isEdit ? "Edit holiday setup" : "Add holiday setup"}</DrawerTitle>
          <DrawerDescription>
            Save a reusable holiday or suspension preset so you can pick it directly when tagging
            dates on the calendar.
          </DrawerDescription>
        </DrawerHeader>

        <DrawerBody>
          <form id="holiday-template-form" noValidate onSubmit={handleSubmit} className="space-y-4">
            <Field>
              <FieldLabel htmlFor="tpl-name" required>
                Holiday name
              </FieldLabel>
              <Input
                id="tpl-name"
                placeholder="e.g. New Year's Day, Typhoon Work Suspension"
                {...form.register("name")}
              />
              <FieldError message={form.formState.errors.name?.message} />
            </Field>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field>
                <FieldLabel htmlFor="tpl-type" required>
                  <span className="inline-flex items-center gap-1.5">
                    <span className={cn("h-2 w-2 rounded-full", typeStyle.dotColor)} />
                    <span>Holiday type</span>
                  </span>
                </FieldLabel>
                <Controller
                  control={form.control}
                  name="holidayType"
                  render={({ field }) => (
                    <SelectMenu
                      id="tpl-type"
                      value={field.value}
                      options={categoryOptions}
                      onValueChange={(val) => {
                        field.onChange(val);
                        const matched = holidayTypes.find((t) => t.code === val);
                        if (matched) {
                          form.setValue("isPaid", matched.defaultIsPaid, { shouldValidate: true });
                          form.setValue("payMultiplier", matched.defaultPayMultiplier, {
                            shouldValidate: true,
                          });
                        } else if (HOLIDAY_DEFAULT_MULTIPLIERS[val]) {
                          form.setValue("payMultiplier", HOLIDAY_DEFAULT_MULTIPLIERS[val], {
                            shouldValidate: true,
                          });
                        }
                      }}
                    />
                  )}
                />
              </Field>

              <Field>
                <FieldLabel htmlFor="tpl-pay-status" required>
                  Pay rule
                </FieldLabel>
                <Controller
                  control={form.control}
                  name="isPaid"
                  render={({ field }) => (
                    <SelectMenu
                      id="tpl-pay-status"
                      value={field.value ? "paid" : "unpaid"}
                      options={payStatusOptions}
                      onValueChange={(val) => {
                        const nextPaid = val === "paid";
                        field.onChange(nextPaid);
                        const matched = holidayTypes.find((t) => t.code === watchedType);
                        const defaultMult =
                          matched?.defaultPayMultiplier ??
                          HOLIDAY_DEFAULT_MULTIPLIERS[watchedType] ??
                          "1.00";
                        form.setValue("payMultiplier", nextPaid ? defaultMult : "0.00", {
                          shouldValidate: true,
                        });
                      }}
                    />
                  )}
                />
              </Field>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Field>
                <FieldLabel htmlFor="tpl-multiplier">Pay rate (×)</FieldLabel>
                <Input
                  id="tpl-multiplier"
                  placeholder="2.00"
                  className="font-mono text-xs tabular-nums"
                  {...form.register("payMultiplier")}
                />
                <FieldError message={form.formState.errors.payMultiplier?.message} />
              </Field>

              <Field>
                <FieldLabel htmlFor="tpl-location" optional>
                  Default location / ref
                </FieldLabel>
                <div className="relative">
                  <MapPin
                    className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground/75"
                    aria-hidden="true"
                  />
                  <Input
                    id="tpl-location"
                    placeholder="Nationwide, NCR, or memo ref"
                    className="pl-8.5"
                    {...form.register("locationLabel")}
                  />
                </div>
                <FieldError message={form.formState.errors.locationLabel?.message} />
              </Field>
            </div>

            <div className="space-y-2.5 rounded-xl border border-border/70 bg-muted/20 p-3">
              <Controller
                control={form.control}
                name="allDay"
                render={({ field }) => (
                  <label
                    htmlFor="tpl-all-day"
                    className="inline-flex cursor-pointer items-center gap-2.5 text-xs text-foreground select-none"
                  >
                    <Checkbox
                      id="tpl-all-day"
                      checked={field.value}
                      onCheckedChange={(checked) => field.onChange(checked)}
                    />
                    <span>All day by default</span>
                  </label>
                )}
              />

              {!watchedAllDay ? (
                <div className="grid grid-cols-2 gap-2.5 pt-1">
                  <Field>
                    <FieldLabel htmlFor="tpl-start-time">Starts</FieldLabel>
                    <Controller
                      control={form.control}
                      name="startTime"
                      render={({ field }) => (
                        <TimePicker
                          id="tpl-start-time"
                          value={field.value ?? "13:00"}
                          onChange={(val) => field.onChange(val)}
                        />
                      )}
                    />
                    <FieldError message={form.formState.errors.startTime?.message} />
                  </Field>

                  <Field>
                    <FieldLabel htmlFor="tpl-end-time">Ends</FieldLabel>
                    <Controller
                      control={form.control}
                      name="endTime"
                      render={({ field }) => (
                        <TimePicker
                          id="tpl-end-time"
                          value={field.value ?? "17:00"}
                          onChange={(val) => field.onChange(val)}
                        />
                      )}
                    />
                    <FieldError message={form.formState.errors.endTime?.message} />
                  </Field>
                </div>
              ) : null}

              <Controller
                control={form.control}
                name="isRecurring"
                render={({ field }) => (
                  <label
                    htmlFor="tpl-recurring"
                    className="flex cursor-pointer items-start gap-2.5 pt-1 select-none"
                  >
                    <Checkbox
                      id="tpl-recurring"
                      checked={field.value}
                      onCheckedChange={(checked) => field.onChange(checked)}
                      className="mt-0.5"
                    />
                    <span className="min-w-0">
                      <span className="block text-xs text-foreground">Recurring annually</span>
                      <span className="block text-[11px] text-muted-foreground">
                        Pre-checks annual recurrence when tagging on the calendar
                      </span>
                    </span>
                  </label>
                )}
              />
            </div>

            <Field>
              <FieldLabel htmlFor="tpl-remarks" optional>
                Default notes
              </FieldLabel>
              <Textarea
                id="tpl-remarks"
                rows={2}
                placeholder="Optional payroll guidance or standard announcement note..."
                className="min-h-[68px] resize-none"
                {...form.register("remarks")}
              />
              <FieldError message={form.formState.errors.remarks?.message} />
            </Field>
          </form>
        </DrawerBody>

        <DrawerFooter>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={saveMutation.isPending}
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            form="holiday-template-form"
            size="sm"
            disabled={saveMutation.isPending}
          >
            {saveMutation.isPending ? "Saving..." : isEdit ? "Save changes" : "Save holiday setup"}
          </Button>
        </DrawerFooter>
      </DrawerContent>
    </Drawer>
  );
}

export function HolidaySetupPanel({
  templates,
  holidayTypes,
  isPending,
  canMutate,
}: {
  templates: HolidayTemplateRecord[];
  holidayTypes: HolidayTypeRecord[];
  isPending: boolean;
  canMutate: boolean;
}) {
  const queryClient = useQueryClient();
  const [setupTab, setSetupTab] = useState<"presets" | "types">("presets");
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [payFilter, setPayFilter] = useState<"all" | "paid" | "unpaid">("all");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<HolidayTemplateRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<HolidayTemplateRecord | null>(null);

  const [typeDrawerOpen, setTypeDrawerOpen] = useState(false);
  const [editingType, setEditingType] = useState<HolidayTypeRecord | null>(null);
  const [deleteTypeTarget, setDeleteTypeTarget] = useState<HolidayTypeRecord | null>(null);

  const filteredTemplates = useMemo(() => {
    const q = search.trim().toLowerCase();
    return templates.filter((tpl) => {
      if (typeFilter !== "all" && tpl.holidayType !== typeFilter) return false;
      if (payFilter === "paid" && !tpl.isPaid) return false;
      if (payFilter === "unpaid" && tpl.isPaid) return false;
      if (
        q &&
        !tpl.name.toLowerCase().includes(q) &&
        !(tpl.locationLabel ?? "").toLowerCase().includes(q) &&
        !(tpl.remarks ?? "").toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [templates, search, typeFilter, payFilter]);

  const deleteMutation = useMutation({
    mutationFn: (id: number) => api.deleteHolidayTemplate(id),
    onSuccess: () => {
      toast.success("Holiday setup removed");
      setDeleteTarget(null);
      void queryClient.invalidateQueries({ queryKey: ["holidays", "templates"] });
    },
    onError: (err: Error) => {
      toast.error("Failed to remove holiday setup", { description: err.message });
    },
  });

  const deleteTypeMutation = useMutation({
    mutationFn: (id: number) => api.deleteHolidayType(id),
    onSuccess: () => {
      toast.success("Holiday type deleted");
      setDeleteTypeTarget(null);
      void queryClient.invalidateQueries({ queryKey: ["holidays", "types"] });
    },
    onError: (err: Error) => {
      toast.error("Failed to delete holiday type", { description: err.message });
    },
  });

  const typeFilterOptions = [
    { value: "all", label: "All types" },
    ...(holidayTypes.length > 0
      ? holidayTypes.map((t) => ({ value: t.code, label: t.name }))
      : HOLIDAY_TYPES.map((t) => ({ value: t, label: HOLIDAY_TYPE_LABELS[t] ?? t }))),
  ];

  const payFilterOptions = [
    { value: "all", label: "All pay rules" },
    { value: "paid", label: "With Pay" },
    { value: "unpaid", label: "Without Pay" },
  ];

  return (
    <div className="flex flex-1 flex-col gap-4 overflow-y-auto p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-medium tracking-tight text-foreground">
            Holiday Setup Catalog
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Manage custom holiday types and reusable holiday presets (With Pay / Without Pay) for
            one-click tagging on the calendar.
          </p>
        </div>

        {canMutate ? (
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setEditingType(null);
                setTypeDrawerOpen(true);
              }}
              className="h-8 gap-1.5 rounded-lg px-3 text-xs font-normal"
            >
              <Tag className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Add holiday type</span>
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={() => {
                setEditingTemplate(null);
                setDrawerOpen(true);
              }}
              className="h-8 gap-1.5 rounded-lg px-3 text-xs font-medium"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Add holiday setup</span>
            </Button>
          </div>
        ) : null}
      </div>

      {/* Sub-tabs: Holiday Presets vs Holiday Types */}
      <div>
        <TabsList aria-label="Holiday setup sections">
          <TabsTrigger active={setupTab === "presets"} onClick={() => setSetupTab("presets")}>
            <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Holiday Presets ({templates.length})</span>
          </TabsTrigger>
          <TabsTrigger active={setupTab === "types"} onClick={() => setSetupTab("types")}>
            <Tag className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Holiday Types ({holidayTypes.length})</span>
          </TabsTrigger>
        </TabsList>
      </div>

      {setupTab === "presets" ? (
        <>
          {/* Filter Bar */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-64">
              <Search
                className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search holiday setup..."
                className="h-8 rounded-lg pl-8 text-xs"
              />
            </div>

            <SelectMenu
              value={typeFilter}
              onValueChange={setTypeFilter}
              options={typeFilterOptions}
              className="h-8 w-44 text-xs font-normal"
            />

            <SelectMenu
              value={payFilter}
              onValueChange={(v) => setPayFilter(v as "all" | "paid" | "unpaid")}
              options={payFilterOptions}
              className="h-8 w-36 text-xs font-normal"
            />

            <span className="ml-auto text-xs tabular-nums text-muted-foreground">
              {filteredTemplates.length} {filteredTemplates.length === 1 ? "preset" : "presets"}
            </span>
          </div>

          {/* Presets Table */}
          <div className="overflow-x-auto rounded-xl border border-border/80 bg-background">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-border/75 bg-muted/25 text-[11px] text-muted-foreground">
                  <th className="px-4 py-2.5 font-medium">Holiday Name</th>
                  <th className="px-4 py-2.5 font-medium">Category</th>
                  <th className="px-4 py-2.5 font-medium">Pay Rule</th>
                  <th className="px-4 py-2.5 font-medium">Default Schedule</th>
                  <th className="px-4 py-2.5 font-medium">Coverage / Ref</th>
                  {canMutate ? (
                    <th className="px-4 py-2.5 text-right font-medium">Actions</th>
                  ) : null}
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {isPending ? (
                  <tr>
                    <td
                      colSpan={canMutate ? 6 : 5}
                      className="px-4 py-10 text-center text-xs text-muted-foreground"
                    >
                      Loading holiday setup catalog...
                    </td>
                  </tr>
                ) : filteredTemplates.length === 0 ? (
                  <tr>
                    <td colSpan={canMutate ? 6 : 5} className="px-4 py-12 text-center">
                      <div className="mx-auto flex max-w-sm flex-col items-center gap-1.5">
                        <Bookmark className="h-5 w-5 text-muted-foreground/60" aria-hidden="true" />
                        <p className="text-xs font-medium text-foreground">
                          No holiday setups found
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          Add reusable holiday names and suspension presets so you never have to
                          retype them on the calendar.
                        </p>
                      </div>
                    </td>
                  </tr>
                ) : (
                  filteredTemplates.map((tpl) => {
                    const style = getHolidayTypeStyle(tpl.holidayType, holidayTypes);
                    return (
                      <tr key={tpl.id} className="transition-colors hover:bg-muted/25">
                        <td className="px-4 py-2.5">
                          <p className="font-medium text-foreground">{tpl.name}</p>
                          {tpl.remarks ? (
                            <p className="mt-0.5 max-w-xs truncate text-[11px] text-muted-foreground">
                              {tpl.remarks}
                            </p>
                          ) : null}
                        </td>
                        <td className="px-4 py-2.5">
                          <Badge variant={style.badgeVariant} className="font-normal">
                            <span
                              className={cn("mr-1.5 h-1.5 w-1.5 rounded-full", style.dotColor)}
                            />
                            {getHolidayTypeLabel(tpl.holidayType, holidayTypes)}
                          </Badge>
                        </td>
                        <td className="px-4 py-2.5">
                          <div className="flex items-center gap-1.5">
                            <Badge
                              variant={tpl.isPaid ? "emerald" : "amber"}
                              className="font-normal"
                            >
                              {tpl.isPaid ? "With Pay" : "Without Pay"}
                            </Badge>
                            <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
                              {Number(tpl.payMultiplier).toFixed(2)}×
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-2.5 text-muted-foreground">
                          <span>
                            {tpl.allDay
                              ? "All day"
                              : `${formatCompactTime(tpl.startTime)} – ${formatCompactTime(tpl.endTime)}`}
                          </span>
                          {tpl.isRecurring ? (
                            <span className="ml-1.5 rounded bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">
                              Recurring
                            </span>
                          ) : null}
                        </td>
                        <td className="px-4 py-2.5 text-muted-foreground">
                          {tpl.locationLabel || "—"}
                        </td>
                        {canMutate ? (
                          <td className="px-4 py-2.5 text-right">
                            <div className="inline-flex items-center gap-1">
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="h-7 w-7"
                                aria-label={`Edit ${tpl.name}`}
                                onClick={() => {
                                  setEditingTemplate(tpl);
                                  setDrawerOpen(true);
                                }}
                              >
                                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                aria-label={`Delete ${tpl.name}`}
                                className="h-7 w-7 text-muted-foreground hover:text-destructive"
                                onClick={() => setDeleteTarget(tpl)}
                              >
                                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              </Button>
                            </div>
                          </td>
                        ) : null}
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </>
      ) : (
        /* Holiday Types Table */
        <div className="overflow-x-auto rounded-xl border border-border/80 bg-background">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-border/75 bg-muted/25 text-[11px] text-muted-foreground">
                <th className="px-4 py-2.5 font-medium">Holiday Type</th>
                <th className="px-4 py-2.5 font-medium">Code</th>
                <th className="px-4 py-2.5 font-medium">Default Pay Rule</th>
                <th className="px-4 py-2.5 font-medium">Origin</th>
                {canMutate ? <th className="px-4 py-2.5 text-right font-medium">Actions</th> : null}
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {holidayTypes.map((ht) => {
                const style = HOLIDAY_COLOR_STYLES[ht.color] ?? HOLIDAY_COLOR_STYLES.neutral;
                return (
                  <tr key={ht.id} className="transition-colors hover:bg-muted/25">
                    <td className="px-4 py-2.5">
                      <Badge variant={style.badgeVariant} className="font-normal">
                        <span className={cn("mr-1.5 h-1.5 w-1.5 rounded-full", style.dotColor)} />
                        {ht.name}
                      </Badge>
                    </td>
                    <td className="px-4 py-2.5 font-mono text-[11px] text-muted-foreground">
                      {ht.code}
                    </td>
                    <td className="px-4 py-2.5">
                      <div className="flex items-center gap-1.5">
                        <Badge
                          variant={ht.defaultIsPaid ? "emerald" : "amber"}
                          className="font-normal"
                        >
                          {ht.defaultIsPaid ? "With Pay" : "Without Pay"}
                        </Badge>
                        <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
                          {Number(ht.defaultPayMultiplier).toFixed(2)}×
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-2.5 text-muted-foreground">
                      {ht.isSystem ? (
                        <span className="rounded bg-muted px-1.5 py-0.5 text-[10.5px]">
                          Built-in
                        </span>
                      ) : (
                        <span className="rounded bg-primary/10 px-1.5 py-0.5 text-[10.5px] text-foreground">
                          Custom
                        </span>
                      )}
                    </td>
                    {canMutate ? (
                      <td className="px-4 py-2.5 text-right">
                        <div className="inline-flex items-center gap-1">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7"
                            aria-label={`Edit type ${ht.name}`}
                            onClick={() => {
                              setEditingType(ht);
                              setTypeDrawerOpen(true);
                            }}
                          >
                            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          </Button>
                          {!ht.isSystem ? (
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              aria-label={`Delete type ${ht.name}`}
                              className="h-7 w-7 text-muted-foreground hover:text-destructive"
                              onClick={() => setDeleteTypeTarget(ht)}
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </Button>
                          ) : null}
                        </div>
                      </td>
                    ) : null}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <HolidayTemplateDrawer
        key={`tpl-drawer-${editingTemplate?.id ?? "new"}-${drawerOpen ? "open" : "closed"}`}
        open={drawerOpen}
        template={editingTemplate}
        holidayTypes={holidayTypes}
        onOpenChange={setDrawerOpen}
        onSaved={() => {
          void queryClient.invalidateQueries({ queryKey: ["holidays", "templates"] });
        }}
      />

      <HolidayTypeDrawer
        key={`type-drawer-${editingType?.id ?? "new"}-${typeDrawerOpen ? "open" : "closed"}`}
        open={typeDrawerOpen}
        holidayType={editingType}
        onOpenChange={setTypeDrawerOpen}
        onSaved={() => {
          void queryClient.invalidateQueries({ queryKey: ["holidays", "types"] });
        }}
      />

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title={`Remove "${deleteTarget?.name ?? ""}"?`}
        description="This removes the reusable preset from Holiday Setup. Already tagged dates on the calendar will not be affected."
        confirmLabel="Remove preset"
        isPending={deleteMutation.isPending}
        onConfirm={() => {
          if (deleteTarget) deleteMutation.mutate(deleteTarget.id);
        }}
      />

      <ConfirmDialog
        open={deleteTypeTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTypeTarget(null);
        }}
        title={`Delete holiday type "${deleteTypeTarget?.name ?? ""}"?`}
        description="Custom holiday types can only be deleted when no calendar holidays or setup presets reference them."
        confirmLabel="Delete type"
        isPending={deleteTypeMutation.isPending}
        onConfirm={() => {
          if (deleteTypeTarget) deleteTypeMutation.mutate(deleteTypeTarget.id);
        }}
      />
    </div>
  );
}
