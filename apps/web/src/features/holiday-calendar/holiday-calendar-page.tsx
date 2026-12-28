import {
  type CreateHolidayDto,
  HOLIDAY_TYPES,
  type HolidayRecord,
  type HolidayType,
} from "@starter/shared";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ColumnVisibilityState, SortingState } from "@tanstack/react-table";
import { addMonths, format, subMonths } from "date-fns";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  List,
  PanelRight,
  Pencil,
  Plus,
  Search,
  SlidersHorizontal,
  Sparkles,
  Trash2,
} from "lucide-react";
import { useCallback, useMemo, useRef, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { type ServerColumnDef, ServerDataTable } from "@/components/ui/data-table";
import { ConfirmDialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { SelectMenu } from "@/components/ui/select";
import { toast } from "@/components/ui/sonner";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import { useWorkspaceActions } from "@/lib/workspace-actions";
import {
  buildMonthGrid,
  formatCompactTime,
  formatHolidayRangeSummary,
  getHolidaysForDay,
  getHolidayTypeLabel,
  getHolidayTypeStyle,
  getTodayIsoLocal,
  WEEKDAY_HEADERS,
} from "./holiday-calendar-utils";
import { HolidayInspector } from "./holiday-inspector";
import { HolidaySetupPanel } from "./holiday-setup-panel";

const MAX_VISIBLE_PER_DAY = 3;

export function HolidayCalendarPage() {
  const queryClient = useQueryClient();
  const searchInputRef = useRef<HTMLInputElement>(null);
  const todayIso = getTodayIsoLocal();

  const [viewMode, setViewMode] = useState<"calendar" | "list" | "setup">("calendar");
  const [monthAnchor, setMonthAnchor] = useState<Date>(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<"all" | HolidayType>("all");
  const [officeScope, setOfficeScope] = useState<string>("all");

  // List view pagination & sorting state
  const [listPage, setListPage] = useState(1);
  const [listPageSize, setListPageSize] = useState(20);
  const [listSorting, setListSorting] = useState<SortingState>([{ id: "dateFrom", desc: false }]);
  const [listColumnVisibility, setListColumnVisibility] = useState<ColumnVisibilityState>({});
  const [deleteTarget, setDeleteTarget] = useState<HolidayRecord | null>(null);

  // Right-hand side inspector state (open by default on desktop when creating/editing, toggleable via PanelRight icon)
  const [inspectorOpen, setInspectorOpen] = useState(false);
  const [inspectorMode, setInspectorMode] = useState<"create" | "edit">("create");
  const [selectedHoliday, setSelectedHoliday] = useState<HolidayRecord | null>(null);
  const [draftDate, setDraftDate] = useState<string>(todayIso);
  const [previewRange, setPreviewRange] = useState<{ from: string; to: string } | null>(null);

  const openNewHoliday = (dateIso = todayIso) => {
    setSelectedHoliday(null);
    setInspectorMode("create");
    setDraftDate(dateIso);
    setPreviewRange({ from: dateIso, to: dateIso });
    setInspectorOpen(true);
  };

  const openEditHoliday = useCallback((holiday: HolidayRecord) => {
    setSelectedHoliday(holiday);
    setInspectorMode("edit");
    setDraftDate(holiday.dateFrom);
    setPreviewRange({ from: holiday.dateFrom, to: holiday.dateTo });
    setInspectorOpen(true);
  }, []);

  const closeInspector = () => {
    setInspectorOpen(false);
    setPreviewRange(null);
  };

  const { registerCreateHandler, registerSearchFocusHandler } = useWorkspaceActions();
  registerCreateHandler(() => openNewHoliday(todayIso));
  registerSearchFocusHandler(() => searchInputRef.current?.focus());

  // Permissions check (graceful fallback for admins/HR roles)
  const accessQuery = useQuery({
    queryKey: ["rbac", "me"],
    queryFn: api.getMyAccess,
    staleTime: 60_000,
  });

  const canMutate = useMemo(() => {
    const access = accessQuery.data;
    if (!access) return true;
    const roleCode = access.role?.code ?? "";
    if (roleCode === "admin" || roleCode === "super_admin" || roleCode === "hr_manager") {
      return true;
    }
    const perm =
      access.permissions.holiday_calendar ??
      access.permissions.cut_off_management ??
      access.permissions.schedule_management;
    if (perm) {
      return Boolean(perm.canCreate || perm.canUpdate);
    }
    return false;
  }, [accessQuery.data]);

  const orgOptionsQuery = useQuery({
    queryKey: ["organization", "options"],
    queryFn: api.getOrgActiveOptions,
    staleTime: 60_000,
  });
  const offices = orgOptionsQuery.data?.offices ?? [];

  const templatesQuery = useQuery({
    queryKey: ["holidays", "templates"],
    queryFn: () => api.listHolidayTemplates({}),
    staleTime: 60_000,
  });
  const holidayTemplates = templatesQuery.data ?? [];

  const holidayTypesQuery = useQuery({
    queryKey: ["holidays", "types"],
    queryFn: () => api.listHolidayTypes(),
    staleTime: 60_000,
  });
  const holidayTypes = holidayTypesQuery.data ?? [];

  // Build 42-day grid for current month
  const gridDays = useMemo(() => buildMonthGrid(monthAnchor, todayIso), [monthAnchor, todayIso]);
  const gridFrom = gridDays[0]?.iso ?? format(monthAnchor, "yyyy-MM-01");
  const gridTo = gridDays[gridDays.length - 1]?.iso ?? format(monthAnchor, "yyyy-MM-28");
  const activeYear = monthAnchor.getFullYear();

  const calendarHolidaysQuery = useQuery({
    queryKey: [
      "holidays",
      "calendar",
      { from: gridFrom, to: gridTo, search, typeFilter, officeScope },
    ],
    queryFn: () =>
      api.listHolidays({
        from: gridFrom,
        to: gridTo,
        search: search.trim() || undefined,
        holidayType: typeFilter,
        officeScope,
        page: 1,
        pageSize: 250,
        sortBy: "dateFrom",
        sortDir: "asc",
      }),
    placeholderData: keepPreviousData,
  });

  const activeListSort = listSorting[0];
  const listSortBy = (
    activeListSort && ["dateFrom", "title", "holidayType", "createdAt"].includes(activeListSort.id)
      ? activeListSort.id
      : "dateFrom"
  ) as "dateFrom" | "title" | "holidayType" | "createdAt";
  const listSortDir = activeListSort?.desc ? "desc" : "asc";

  const listHolidaysQuery = useQuery({
    queryKey: [
      "holidays",
      "list",
      {
        year: activeYear,
        search,
        typeFilter,
        officeScope,
        page: listPage,
        pageSize: listPageSize,
        sortBy: listSortBy,
        sortDir: listSortDir,
      },
    ],
    queryFn: () =>
      api.listHolidays({
        year: activeYear,
        search: search.trim() || undefined,
        holidayType: typeFilter,
        officeScope,
        page: listPage,
        pageSize: listPageSize,
        sortBy: listSortBy,
        sortDir: listSortDir,
      }),
    placeholderData: keepPreviousData,
    enabled: viewMode === "list",
  });

  const calendarHolidays = calendarHolidaysQuery.data?.data ?? [];

  // Count holidays strictly touching the active month for the header subtitle
  const monthStartIso = format(monthAnchor, "yyyy-MM-01");
  const monthEndIso = format(
    new Date(monthAnchor.getFullYear(), monthAnchor.getMonth() + 1, 0),
    "yyyy-MM-dd",
  );
  const activeMonthHolidays = useMemo(
    () => calendarHolidays.filter((h) => h.dateFrom <= monthEndIso && h.dateTo >= monthStartIso),
    [calendarHolidays, monthEndIso, monthStartIso],
  );

  const monthTypeCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const h of activeMonthHolidays) {
      counts[h.holidayType] = (counts[h.holidayType] ?? 0) + 1;
    }
    return counts;
  }, [activeMonthHolidays]);

  const invalidateHolidays = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["holidays"] }),
      queryClient.invalidateQueries({ queryKey: ["attendance"] }),
    ]);
  };

  const createMutation = useMutation({
    mutationFn: (dto: CreateHolidayDto) => api.createHoliday(dto),
    onSuccess: async (created) => {
      toast.success("Holiday tagged", {
        description: `${created.title} (${formatHolidayRangeSummary(created.dateFrom, created.dateTo)})`,
      });
      closeInspector();
      await invalidateHolidays();
    },
    onError: (err: Error) => {
      toast.error("Failed to create holiday", { description: err.message });
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, dto }: { id: number; dto: CreateHolidayDto }) => api.updateHoliday(id, dto),
    onSuccess: async (updated) => {
      toast.success("Holiday updated", {
        description: updated.title,
      });
      setSelectedHoliday(updated);
      setPreviewRange({ from: updated.dateFrom, to: updated.dateTo });
      await invalidateHolidays();
    },
    onError: (err: Error) => {
      toast.error("Failed to update holiday", { description: err.message });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => api.deleteHoliday(id),
    onSuccess: async () => {
      toast.success("Holiday removed");
      setDeleteTarget(null);
      closeInspector();
      await invalidateHolidays();
    },
    onError: (err: Error) => {
      toast.error("Failed to remove holiday", { description: err.message });
    },
  });

  const loadPresetsMutation = useMutation({
    mutationFn: (year: number) => api.loadPhilippineHolidayPresets({ year }),
    onSuccess: async (res) => {
      if (res.insertedCount === 0) {
        toast.info(`All ${res.year} Philippine statutory holidays are already tagged.`);
      } else {
        toast.success(`Loaded ${res.insertedCount} Philippine holidays for ${res.year}`, {
          description:
            res.skippedCount > 0 ? `${res.skippedCount} existing entries skipped.` : undefined,
        });
      }
      await invalidateHolidays();
    },
    onError: (err: Error) => {
      toast.error("Failed to load presets", { description: err.message });
    },
  });

  const handleInspectorSubmit = (dto: CreateHolidayDto) => {
    if (inspectorMode === "edit" && selectedHoliday) {
      updateMutation.mutate({ id: selectedHoliday.id, dto });
    } else {
      createMutation.mutate(dto);
    }
  };

  const officeFilterOptions = useMemo(
    () => [
      { value: "all", label: "All offices" },
      { value: "nationwide", label: "Nationwide only" },
      ...offices.map((o) => ({ value: String(o.id), label: o.label })),
    ],
    [offices],
  );

  const listColumns = useMemo<ServerColumnDef<HolidayRecord>[]>(
    () => [
      {
        id: "title",
        accessorKey: "title",
        header: "Holiday / Tag",
        enableSorting: true,
        cell: ({ row }) => {
          const item = row.original;
          const style = getHolidayTypeStyle(item.holidayType, holidayTypes);
          return (
            <div className="flex min-w-0 items-center gap-2.5">
              <span className={cn("h-2 w-2 shrink-0 rounded-full", style.dotColor)} />
              <div className="min-w-0">
                <p className="truncate text-xs font-medium text-foreground">{item.title}</p>
                {item.remarks ? (
                  <p className="truncate text-[11px] text-muted-foreground">{item.remarks}</p>
                ) : null}
              </div>
            </div>
          );
        },
      },
      {
        id: "dateFrom",
        accessorKey: "dateFrom",
        header: "Date / Schedule",
        enableSorting: true,
        cell: ({ row }) => {
          const item = row.original;
          return (
            <div className="space-y-0.5">
              <p className="text-xs tabular-nums text-foreground">
                {formatHolidayRangeSummary(item.dateFrom, item.dateTo)}
              </p>
              <p className="text-[11px] text-muted-foreground">
                {item.allDay
                  ? "All day"
                  : `${formatCompactTime(item.startTime)} – ${formatCompactTime(item.endTime)}`}
                {item.isRecurring ? " · Annual" : ""}
              </p>
            </div>
          );
        },
      },
      {
        id: "holidayType",
        accessorKey: "holidayType",
        header: "Category",
        enableSorting: true,
        cell: ({ row }) => {
          const item = row.original;
          const style = getHolidayTypeStyle(item.holidayType, holidayTypes);
          return (
            <Badge variant={style.badgeVariant}>
              {getHolidayTypeLabel(item.holidayType, holidayTypes)}
            </Badge>
          );
        },
      },
      {
        id: "coverage",
        header: "Coverage",
        enableSorting: false,
        cell: ({ row }) => {
          const item = row.original;
          return (
            <span className="text-xs text-muted-foreground">
              {item.officeName ? `${item.officeName} (${item.officeCode})` : "Nationwide"}
            </span>
          );
        },
      },
      {
        id: "payMultiplier",
        header: "Pay Rate",
        enableSorting: false,
        cell: ({ row }) => (
          <span className="font-mono text-xs tabular-nums text-foreground">
            {row.original.payMultiplier}×
          </span>
        ),
      },
      {
        id: "actions",
        header: "",
        enableSorting: false,
        cell: ({ row }) => {
          const item = row.original;
          return (
            <div className="flex items-center justify-end gap-1">
              <Button
                type="button"
                size="icon"
                variant="ghost"
                aria-label={`Edit ${item.title}`}
                onClick={() => openEditHoliday(item)}
                className="h-7 w-7"
              >
                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
              {canMutate ? (
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  aria-label={`Delete ${item.title}`}
                  onClick={() => setDeleteTarget(item)}
                  className="h-7 w-7 text-muted-foreground hover:text-destructive"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </Button>
              ) : null}
            </div>
          );
        },
      },
    ],
    [canMutate, holidayTypes, openEditHoliday],
  );

  // Determine highlighted day range on calendar grid when inspector is open
  const activeHighlightRange = inspectorOpen ? previewRange : null;

  return (
    <div className="flex min-h-0 flex-1">
      {/* Main Calendar Canvas */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Copperline / Northstar Top Calendar Header Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/75 px-5 py-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[13px] font-normal text-muted-foreground">Calendar</span>
            <ChevronRight
              className="h-3.5 w-3.5 shrink-0 text-muted-foreground/55"
              aria-hidden="true"
            />
            <h1 className="text-[13.5px] font-medium tracking-tight text-foreground">
              {viewMode === "calendar"
                ? format(monthAnchor, "MMMM yyyy")
                : `${activeYear} Holiday Directory`}
            </h1>
            <span className="text-xs font-normal tabular-nums text-muted-foreground">
              {viewMode === "calendar"
                ? `${activeMonthHolidays.length} ${activeMonthHolidays.length === 1 ? "holiday" : "holidays"}`
                : `${listHolidaysQuery.data?.meta.total ?? 0} tagged`}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Search input */}
            <div className="relative">
              <Search
                className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground/80"
                aria-hidden="true"
              />
              <Input
                ref={searchInputRef}
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setListPage(1);
                }}
                placeholder="Filter holidays"
                aria-label="Filter holidays"
                className="h-8 w-40 rounded-lg border-border/80 pl-8 text-xs sm:w-48"
              />
            </div>

            {/* Office filter */}
            <SelectMenu
              value={officeScope}
              onValueChange={(val) => {
                setOfficeScope(val);
                setListPage(1);
              }}
              options={officeFilterOptions}
              align="end"
              className="h-8 w-36 text-xs font-normal"
            />

            {/* 1-click PH Statutory Holidays Preset Loader */}
            {canMutate ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={loadPresetsMutation.isPending}
                onClick={() => loadPresetsMutation.mutate(activeYear)}
                title={`Load standard Philippine holidays for ${activeYear}`}
                className="h-8 gap-1.5 rounded-lg border-border/80 px-2.5 text-xs font-normal text-muted-foreground hover:text-foreground"
              >
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden xl:inline">
                  {loadPresetsMutation.isPending ? "Loading..." : `Load ${activeYear} PH`}
                </span>
              </Button>
            ) : null}

            {/* Today & Month Navigation */}
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  const now = new Date();
                  setMonthAnchor(new Date(now.getFullYear(), now.getMonth(), 1));
                }}
                className="inline-flex h-8 cursor-pointer items-center justify-center rounded-lg border border-border/80 bg-background px-2.5 text-xs font-normal text-foreground transition-colors hover:bg-muted/55 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/25"
              >
                Today
              </button>

              <button
                type="button"
                aria-label="Previous month"
                onClick={() => setMonthAnchor((prev) => subMonths(prev, 1))}
                className="inline-flex h-8 w-7 cursor-pointer items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/25"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label="Next month"
                onClick={() => setMonthAnchor((prev) => addMonths(prev, 1))}
                className="inline-flex h-8 w-7 cursor-pointer items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/25"
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {/* View mode switcher (Month Grid vs Table List) */}
            <fieldset
              aria-label="Calendar view mode"
              className="inline-flex h-8 items-center rounded-lg border border-border/80 bg-muted/35 p-0.5"
            >
              <button
                type="button"
                aria-label="Month grid view"
                aria-pressed={viewMode === "calendar"}
                onClick={() => setViewMode("calendar")}
                className={cn(
                  "inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-md transition-colors",
                  viewMode === "calendar"
                    ? "bg-background text-foreground shadow-2xs"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label="Holiday list view"
                aria-pressed={viewMode === "list"}
                onClick={() => setViewMode("list")}
                className={cn(
                  "inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-md transition-colors",
                  viewMode === "list"
                    ? "bg-background text-foreground shadow-2xs"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                <List className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              {canMutate ? (
                <button
                  type="button"
                  aria-label="Holiday setup"
                  aria-pressed={viewMode === "setup"}
                  title="Holiday Setup (Reusable Names & Types)"
                  onClick={() => {
                    closeInspector();
                    setViewMode("setup");
                  }}
                  className={cn(
                    "inline-flex h-7 cursor-pointer items-center justify-center gap-1 rounded-md px-2 text-[11.5px] transition-colors",
                    viewMode === "setup"
                      ? "bg-background font-medium text-foreground shadow-2xs"
                      : "font-normal text-muted-foreground hover:text-foreground",
                  )}
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="hidden xl:inline">Setup</span>
                </button>
              ) : null}
            </fieldset>

            {/* Primary + New holiday CTA */}
            {canMutate ? (
              <Button
                type="button"
                size="sm"
                onClick={() => openNewHoliday(todayIso)}
                className="h-8 gap-1.5 rounded-lg px-3 text-xs font-medium"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>New holiday</span>
              </Button>
            ) : null}

            {/* Right Inspector Pane Toggle (matches Copperline/Northstar screenshot icon) */}
            <button
              type="button"
              aria-label="Toggle holiday inspector panel"
              aria-pressed={inspectorOpen}
              onClick={() => {
                if (inspectorOpen) {
                  closeInspector();
                } else {
                  openNewHoliday(todayIso);
                }
              }}
              className={cn(
                "inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/25",
                inspectorOpen
                  ? "border-foreground/25 bg-muted text-foreground"
                  : "border-border/80 bg-background text-muted-foreground hover:bg-muted/55 hover:text-foreground",
              )}
            >
              <PanelRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Subtle Category Filter Strip with Colored Dots & Live Counts */}
        {viewMode !== "setup" ? (
          <div className="flex flex-wrap items-center gap-1.5 border-b border-border/65 bg-muted/15 px-5 py-2">
            <button
              type="button"
              onClick={() => {
                setTypeFilter("all");
                setListPage(1);
              }}
              className={cn(
                "inline-flex cursor-pointer items-center gap-1.5 rounded-md px-2.5 py-1 text-[11.5px] transition-colors",
                typeFilter === "all"
                  ? "bg-background font-medium text-foreground shadow-2xs ring-1 ring-border/80"
                  : "font-normal text-muted-foreground hover:bg-background/60 hover:text-foreground",
              )}
            >
              <span>All categories</span>
              <span className="tabular-nums text-[11px] text-muted-foreground">
                {activeMonthHolidays.length}
              </span>
            </button>

            {(holidayTypes.length > 0 ? holidayTypes.map((ht) => ht.code) : [...HOLIDAY_TYPES]).map(
              (t) => {
                const style = getHolidayTypeStyle(t, holidayTypes);
                const active = typeFilter === t;
                return (
                  <button
                    key={t}
                    type="button"
                    onClick={() => {
                      setTypeFilter(active ? "all" : t);
                      setListPage(1);
                    }}
                    className={cn(
                      "inline-flex cursor-pointer items-center gap-1.5 rounded-md px-2.5 py-1 text-[11.5px] transition-colors",
                      active
                        ? "bg-background font-medium text-foreground shadow-2xs ring-1 ring-border/80"
                        : "font-normal text-muted-foreground hover:bg-background/60 hover:text-foreground",
                    )}
                  >
                    <span className={cn("h-1.5 w-1.5 rounded-full", style.dotColor)} />
                    <span>{getHolidayTypeLabel(t, holidayTypes)}</span>
                    <span className="tabular-nums text-[11px] text-muted-foreground">
                      {monthTypeCounts[t] ?? 0}
                    </span>
                  </button>
                );
              },
            )}
          </div>
        ) : null}

        {/* View 1: Full-Bleed Northstar / Copperline 6x7 Month Calendar Grid */}
        {viewMode === "calendar" ? (
          <div className="flex min-h-0 flex-1 flex-col overflow-x-auto">
            <div className="flex min-w-[760px] flex-1 flex-col">
              {/* Weekday Header Row */}
              <div className="grid grid-cols-7 border-b border-border/75 bg-background">
                {WEEKDAY_HEADERS.map((weekday) => (
                  <div
                    key={weekday}
                    className="px-3 py-2 text-[11.5px] font-normal text-muted-foreground"
                  >
                    {weekday}
                  </div>
                ))}
              </div>

              {/* 42-Day 6-Week Hairline Grid */}
              <div className="grid flex-1 grid-cols-7 grid-rows-6 divide-x divide-y divide-border/65 border-b border-border/65">
                {gridDays.map((day, idx) => {
                  const dayHolidays = getHolidaysForDay(calendarHolidays, day.iso);
                  const visibleHolidays = dayHolidays.slice(0, MAX_VISIBLE_PER_DAY);
                  const overflowCount = Math.max(0, dayHolidays.length - MAX_VISIBLE_PER_DAY);
                  const inSelectedSpan = Boolean(
                    activeHighlightRange &&
                      activeHighlightRange.from <= day.iso &&
                      day.iso <= activeHighlightRange.to,
                  );

                  return (
                    // biome-ignore lint/a11y/useSemanticElements: day cell contains nested interactive holiday chip buttons
                    <div
                      key={day.iso}
                      role="button"
                      tabIndex={0}
                      aria-label={`${format(day.date, "EEEE, MMMM d, yyyy")} (${dayHolidays.length} holidays)`}
                      onClick={() => {
                        if (canMutate) {
                          openNewHoliday(day.iso);
                        } else if (dayHolidays[0]) {
                          openEditHoliday(dayHolidays[0]);
                        }
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          if (canMutate) {
                            openNewHoliday(day.iso);
                          } else if (dayHolidays[0]) {
                            openEditHoliday(dayHolidays[0]);
                          }
                        }
                      }}
                      className={cn(
                        "group relative flex min-h-[116px] cursor-pointer flex-col gap-1.5 p-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring/30 xl:min-h-[126px]",
                        idx % 7 === 0 && "border-l-0",
                        inSelectedSpan
                          ? "bg-muted/60"
                          : !day.inCurrentMonth
                            ? "bg-muted/20 hover:bg-muted/35"
                            : "bg-background hover:bg-muted/25",
                      )}
                    >
                      {/* Day Number Header */}
                      <div className="flex items-center justify-between">
                        <span
                          className={cn(
                            "inline-flex items-center justify-center text-xs tabular-nums",
                            day.isToday
                              ? "h-6 w-6 rounded-full bg-foreground font-medium text-background"
                              : day.inCurrentMonth
                                ? "h-6 px-1 font-normal text-foreground"
                                : "h-6 px-1 font-normal text-muted-foreground/55",
                          )}
                        >
                          {day.isFirstOfMonth && !day.isToday
                            ? format(day.date, "MMM d")
                            : day.dayNumber}
                        </span>

                        {canMutate ? (
                          <span
                            aria-hidden="true"
                            className="inline-flex h-5 w-5 items-center justify-center rounded text-muted-foreground/0 transition-colors group-hover:text-muted-foreground/70"
                          >
                            <Plus className="h-3 w-3" />
                          </span>
                        ) : null}
                      </div>

                      {/* Holiday & Suspension Pills */}
                      <div className="flex flex-col gap-1">
                        {visibleHolidays.map((holiday) => {
                          const style = getHolidayTypeStyle(holiday.holidayType, holidayTypes);
                          const isSelected = selectedHoliday?.id === holiday.id && inspectorOpen;
                          const isMultiDay = holiday.dateFrom < holiday.dateTo;
                          const continuesLeft = isMultiDay && holiday.dateFrom < day.iso;
                          const continuesRight = isMultiDay && holiday.dateTo > day.iso;

                          if (!holiday.allDay) {
                            // Partial-day / timed suspension row (e.g. "1p Afternoon typhoon suspension")
                            return (
                              <button
                                key={holiday.id}
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openEditHoliday(holiday);
                                }}
                                title={`${holiday.title} (${formatCompactTime(holiday.startTime)}–${formatCompactTime(holiday.endTime)})`}
                                className={cn(
                                  "flex w-full cursor-pointer items-center gap-1.5 truncate rounded-[5px] border border-dashed border-border/90 px-1.5 py-0.5 text-left text-[11.5px] transition-colors hover:bg-muted/65",
                                  isSelected && "ring-1 ring-foreground/45 bg-muted/70",
                                  !holiday.isActive && "opacity-50 line-through",
                                )}
                              >
                                <span
                                  className={cn(
                                    "shrink-0 font-normal tabular-nums",
                                    style.timeText,
                                  )}
                                >
                                  {formatCompactTime(holiday.startTime) || "All"}
                                </span>
                                <span className="truncate font-normal text-foreground">
                                  {holiday.title}
                                </span>
                              </button>
                            );
                          }

                          return (
                            <button
                              key={holiday.id}
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                openEditHoliday(holiday);
                              }}
                              title={`${holiday.title} · ${getHolidayTypeLabel(holiday.holidayType, holidayTypes)}${holiday.officeName ? ` (${holiday.officeName})` : " (Nationwide)"}`}
                              className={cn(
                                "flex w-full cursor-pointer items-center justify-between gap-1 truncate rounded-[5px] px-2 py-0.5 text-left text-[11.5px] font-normal transition-all",
                                style.pillBg,
                                style.pillText,
                                continuesLeft && "rounded-l-none pl-1.5",
                                continuesRight && "rounded-r-none pr-1.5",
                                isSelected && "ring-1 ring-foreground/40",
                                !holiday.isActive && "opacity-45 line-through",
                              )}
                            >
                              <span className="truncate">{holiday.title}</span>
                              {holiday.officeCode ? (
                                <span className="shrink-0 rounded bg-black/[0.06] px-1 text-[9.5px] uppercase tracking-tight">
                                  {holiday.officeCode}
                                </span>
                              ) : null}
                            </button>
                          );
                        })}

                        {overflowCount > 0 ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              const nextHidden = dayHolidays[MAX_VISIBLE_PER_DAY];
                              if (nextHidden) openEditHoliday(nextHidden);
                            }}
                            className="cursor-pointer px-1.5 text-left text-[11px] font-normal text-muted-foreground transition-colors hover:text-foreground"
                          >
                            {overflowCount} more
                          </button>
                        ) : null}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        ) : viewMode === "setup" ? (
          /* View 3: Reusable Holiday Setup Catalog */
          <HolidaySetupPanel
            templates={holidayTemplates}
            holidayTypes={holidayTypes}
            isPending={templatesQuery.isPending}
            canMutate={canMutate}
          />
        ) : (
          /* View 2: Server-Paginated Holiday Directory Table */
          <div className="flex-1 px-6 py-5">
            <ServerDataTable
              columns={listColumns}
              data={listHolidaysQuery.data?.data ?? []}
              meta={
                listHolidaysQuery.data?.meta ?? {
                  page: listPage,
                  pageSize: listPageSize,
                  total: 0,
                  totalPages: 1,
                }
              }
              sorting={listSorting}
              onSortingChange={(updater) => {
                setListSorting(updater);
                setListPage(1);
              }}
              columnVisibility={listColumnVisibility}
              onColumnVisibilityChange={setListColumnVisibility}
              isPending={listHolidaysQuery.isPending}
              isFetching={listHolidaysQuery.isFetching}
              emptyState={`No holidays tagged for ${activeYear}.`}
              isRowSelected={(row) => Boolean(inspectorOpen && selectedHoliday?.id === row.id)}
              onRowClick={(row) => openEditHoliday(row)}
              onPageChange={setListPage}
              onPageSizeChange={(next) => {
                setListPageSize(next);
                setListPage(1);
              }}
            />
          </div>
        )}
      </div>

      {/* Right-Hand Non-Modal Northstar Inspector Panel */}
      <HolidayInspector
        key={
          inspectorMode === "edit" && selectedHoliday
            ? `edit-${selectedHoliday.id}-${selectedHoliday.updatedAt}`
            : `create-${draftDate}`
        }
        open={inspectorOpen}
        mode={inspectorMode}
        holiday={selectedHoliday}
        defaultDate={draftDate}
        offices={offices}
        templates={holidayTemplates}
        holidayTypes={holidayTypes}
        canMutate={canMutate}
        isSaving={createMutation.isPending || updateMutation.isPending}
        isDeleting={deleteMutation.isPending}
        onClose={closeInspector}
        onManageSetup={() => {
          closeInspector();
          setViewMode("setup");
        }}
        onDateRangePreviewChange={(range) => setPreviewRange(range)}
        onSubmitHoliday={handleInspectorSubmit}
        onDeleteHoliday={(id) => deleteMutation.mutate(id)}
      />

      {/* Delete confirmation dialog from Table List view */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(next) => {
          if (!next) setDeleteTarget(null);
        }}
        title="Remove holiday tag"
        description={
          deleteTarget
            ? `Remove "${deleteTarget.title}" (${formatHolidayRangeSummary(deleteTarget.dateFrom, deleteTarget.dateTo)}) from the calendar?`
            : ""
        }
        confirmLabel="Remove holiday"
        isPending={deleteMutation.isPending}
        onConfirm={() => {
          if (deleteTarget) deleteMutation.mutate(deleteTarget.id);
        }}
      />
    </div>
  );
}
