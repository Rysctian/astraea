import {
  addDays,
  addMonths,
  differenceInCalendarDays,
  endOfMonth,
  endOfQuarter,
  format,
  isValid,
  parseISO,
  startOfMonth,
  startOfQuarter,
  startOfYear,
  subDays,
  subMonths,
} from "date-fns";
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, X } from "lucide-react";
import { useMemo, useState } from "react";
import { PopoverContent, PopoverRoot, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"] as const;

interface PresetDef {
  id: string;
  label: string;
  getRange: (today: Date, disableFuture: boolean) => { from: string; to: string };
}

function toIso(date: Date): string {
  return format(date, "yyyy-MM-dd");
}

function parseSafe(iso: string): Date | null {
  if (!iso) return null;
  const parsed = parseISO(iso);
  return isValid(parsed) ? parsed : null;
}

const PRESETS: readonly PresetDef[] = [
  {
    id: "today",
    label: "Today",
    getRange: (today) => {
      const iso = toIso(today);
      return { from: iso, to: iso };
    },
  },
  {
    id: "yesterday",
    label: "Yesterday",
    getRange: (today) => {
      const iso = toIso(subDays(today, 1));
      return { from: iso, to: iso };
    },
  },
  {
    id: "last_7_days",
    label: "Last 7 days",
    getRange: (today) => ({
      from: toIso(subDays(today, 6)),
      to: toIso(today),
    }),
  },
  {
    id: "last_30_days",
    label: "Last 30 days",
    getRange: (today) => ({
      from: toIso(subDays(today, 29)),
      to: toIso(today),
    }),
  },
  {
    id: "this_month",
    label: "This month",
    getRange: (today, disableFuture) => ({
      from: toIso(startOfMonth(today)),
      to: toIso(disableFuture ? today : endOfMonth(today)),
    }),
  },
  {
    id: "last_month",
    label: "Last month",
    getRange: (today) => {
      const prev = subMonths(today, 1);
      return {
        from: toIso(startOfMonth(prev)),
        to: toIso(endOfMonth(prev)),
      };
    },
  },
  {
    id: "this_quarter",
    label: "This quarter",
    getRange: (today, disableFuture) => ({
      from: toIso(startOfQuarter(today)),
      to: toIso(disableFuture ? today : endOfQuarter(today)),
    }),
  },
  {
    id: "year_to_date",
    label: "Year to date",
    getRange: (today) => ({
      from: toIso(startOfYear(today)),
      to: toIso(today),
    }),
  },
];

export function formatDateRangeDisplay(from: string, to: string): string {
  const start = parseSafe(from);
  const end = parseSafe(to);
  if (!start && !end) return "";
  if (start && !end) return `${format(start, "MMM d, yyyy")} – …`;
  if (!start && end) return `… – ${format(end, "MMM d, yyyy")}`;
  if (!start || !end) return "";

  const sameDay = toIso(start) === toIso(end);
  if (sameDay) return format(start, "MMM d, yyyy");

  const sameYear = start.getFullYear() === end.getFullYear();
  const sameMonth = sameYear && start.getMonth() === end.getMonth();
  if (sameMonth) {
    return `${format(start, "MMM d")} – ${format(end, "d, yyyy")}`;
  }
  if (sameYear) {
    return `${format(start, "MMM d")} – ${format(end, "MMM d, yyyy")}`;
  }
  return `${format(start, "MMM d, yyyy")} – ${format(end, "MMM d, yyyy")}`;
}

function getInclusiveDaysCount(from: string, to: string): number {
  const start = parseSafe(from);
  const end = parseSafe(to);
  if (!start) return 0;
  if (!end) return 1;
  return Math.abs(differenceInCalendarDays(end, start)) + 1;
}

interface MonthCell {
  kind: "day";
  iso: string;
  dayNumber: number;
  inMonth: boolean;
  colIndex: number;
}

type MonthSlot = MonthCell | { kind: "blank"; key: string };

function buildMonthCells(monthAnchor: Date): MonthSlot[] {
  const first = startOfMonth(monthAnchor);
  const monthKey = format(first, "yyyy-MM");
  const totalDays = endOfMonth(monthAnchor).getDate();
  const leadingBlanks = first.getDay(); // 0=Su..6=Sa
  const cells: MonthSlot[] = [];

  for (let i = 0; i < leadingBlanks; i++) {
    cells.push({ kind: "blank", key: `${monthKey}-lead-${i}` });
  }
  for (let day = 1; day <= totalDays; day++) {
    const dt = addDays(first, day - 1);
    cells.push({
      kind: "day",
      iso: toIso(dt),
      dayNumber: day,
      inMonth: true,
      colIndex: dt.getDay(),
    });
  }
  let trail = 0;
  while (cells.length % 7 !== 0) {
    cells.push({ kind: "blank", key: `${monthKey}-trail-${trail}` });
    trail += 1;
  }
  return cells;
}

export interface DateRangePickerProps {
  id?: string;
  from: string;
  to: string;
  onChange: (range: { from: string; to: string }) => void;
  placeholder?: string;
  align?: "start" | "center" | "end";
  allowClear?: boolean;
  disableFuture?: boolean;
  disabled?: boolean;
  className?: string;
}

export function DateRangePicker({
  id,
  from,
  to,
  onChange,
  placeholder = "Date range",
  align = "end",
  allowClear = true,
  disableFuture = false,
  disabled = false,
  className,
}: DateRangePickerProps) {
  const today = useMemo(() => new Date(), []);
  const todayIso = toIso(today);

  const [open, setOpen] = useState(false);
  const [draftFrom, setDraftFrom] = useState(from);
  const [draftTo, setDraftTo] = useState(to);
  const [hoveredIso, setHoveredIso] = useState<string | null>(null);
  const [awaitingEnd, setAwaitingEnd] = useState(false);
  const [rightMonth, setRightMonth] = useState<Date>(() => startOfMonth(today));

  const leftMonth = useMemo(() => subMonths(rightMonth, 1), [rightMonth]);
  const leftCells = useMemo(() => buildMonthCells(leftMonth), [leftMonth]);
  const rightCells = useMemo(() => buildMonthCells(rightMonth), [rightMonth]);

  const handleOpenChange = (nextOpen: boolean) => {
    if (nextOpen) {
      setDraftFrom(from);
      setDraftTo(to);
      setAwaitingEnd(false);
      setHoveredIso(null);
      const anchor = parseSafe(to) ?? parseSafe(from) ?? today;
      setRightMonth(startOfMonth(anchor));
    }
    setOpen(nextOpen);
  };

  // Effective preview bounds while user hovers to select the end date
  const previewStart = useMemo(() => {
    if (!draftFrom) return "";
    if (awaitingEnd && hoveredIso && hoveredIso < draftFrom) {
      return hoveredIso;
    }
    return draftFrom;
  }, [awaitingEnd, draftFrom, hoveredIso]);

  const previewEnd = useMemo(() => {
    if (!draftFrom) return "";
    if (awaitingEnd && hoveredIso) {
      if (hoveredIso < draftFrom) return draftFrom;
      return hoveredIso;
    }
    return draftTo || draftFrom;
  }, [awaitingEnd, draftFrom, draftTo, hoveredIso]);

  const handleDayClick = (iso: string) => {
    if (disableFuture && iso > todayIso) return;

    if (!awaitingEnd || !draftFrom) {
      setDraftFrom(iso);
      setDraftTo("");
      setAwaitingEnd(true);
    } else if (iso < draftFrom) {
      setDraftFrom(iso);
      setDraftTo(draftFrom);
      setAwaitingEnd(false);
    } else {
      setDraftTo(iso);
      setAwaitingEnd(false);
    }
  };

  const handlePresetClick = (preset: PresetDef) => {
    const range = preset.getRange(today, disableFuture);
    setDraftFrom(range.from);
    setDraftTo(range.to);
    setAwaitingEnd(false);
    setHoveredIso(null);
    const endDt = parseSafe(range.to) ?? today;
    setRightMonth(startOfMonth(endDt));
  };

  const handleApply = () => {
    const nextFrom = draftFrom;
    const nextTo = draftFrom ? draftTo || draftFrom : "";
    onChange({ from: nextFrom, to: nextTo });
    setOpen(false);
  };

  const handleCancel = () => {
    setOpen(false);
  };

  const handleClear = () => {
    setDraftFrom("");
    setDraftTo("");
    setAwaitingEnd(false);
    onChange({ from: "", to: "" });
    setOpen(false);
  };

  const activePresetId = useMemo(() => {
    if (!draftFrom || !draftTo) return null;
    for (const preset of PRESETS) {
      const r = preset.getRange(today, disableFuture);
      if (r.from === draftFrom && r.to === draftTo) {
        return preset.id;
      }
    }
    return null;
  }, [disableFuture, draftFrom, draftTo, today]);

  const triggerLabel = formatDateRangeDisplay(from, to);
  const hasValue = Boolean(from || to);

  const footerLabel = formatDateRangeDisplay(previewStart, previewEnd);
  const footerDays = getInclusiveDaysCount(previewStart, previewEnd);

  const renderMonth = (monthDate: Date, cells: MonthSlot[], side: "left" | "right") => (
    <div className="w-[204px] select-none">
      {/* Month Caption & Outer Nav Arrows */}
      <div className="relative mb-2 flex h-7 items-center justify-center">
        {side === "left" ? (
          <button
            type="button"
            aria-label="Previous month"
            onClick={() => setRightMonth((prev) => subMonths(prev, 1))}
            className="absolute left-0 inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted/70 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/25"
          >
            <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        ) : null}

        <span className="text-xs font-medium tracking-tight text-foreground">
          {format(monthDate, "MMMM yyyy")}
        </span>

        {side === "right" ? (
          <button
            type="button"
            aria-label="Next month"
            onClick={() => setRightMonth((prev) => addMonths(prev, 1))}
            className="absolute right-0 inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted/70 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/25"
          >
            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        ) : null}
      </div>

      {/* Weekday Headers */}
      <div className="mb-1 grid grid-cols-7 text-center">
        {WEEKDAYS.map((wd) => (
          <div key={wd} className="py-0.5 text-[10.5px] font-normal text-muted-foreground">
            {wd}
          </div>
        ))}
      </div>

      {/* Days Grid */}
      <div className="grid grid-cols-7 gap-y-0.5">
        {cells.map((cell) => {
          if (cell.kind === "blank") {
            return <div key={cell.key} className="h-7.5" />;
          }

          const isDisabled = disableFuture && cell.iso > todayIso;
          const isToday = cell.iso === todayIso;
          const isStart = Boolean(previewStart && cell.iso === previewStart);
          const isEnd = Boolean(previewEnd && cell.iso === previewEnd);
          const isSingleDay = isStart && isEnd;
          const isInRange = Boolean(
            previewStart && previewEnd && cell.iso >= previewStart && cell.iso <= previewEnd,
          );
          const isMiddle = isInRange && !isStart && !isEnd;

          // Continuous rounded pill band behind range cells
          const bandRoundedLeft = isStart || cell.colIndex === 0;
          const bandRoundedRight = isEnd || cell.colIndex === 6;

          return (
            <div key={cell.iso} className="relative flex h-7.5 items-center justify-center">
              {/* Soft neutral range band connecting start to end */}
              {isInRange && !isSingleDay ? (
                <div
                  aria-hidden="true"
                  className={cn(
                    "pointer-events-none absolute inset-y-0.5 bg-muted/85",
                    isStart ? "left-1 right-0" : isEnd ? "left-0 right-1" : "inset-x-0",
                    bandRoundedLeft && "rounded-l-full",
                    bandRoundedRight && "rounded-r-full",
                  )}
                />
              ) : null}

              <button
                type="button"
                disabled={isDisabled}
                aria-label={format(parseISO(cell.iso), "MMMM d, yyyy")}
                aria-pressed={isStart || isEnd}
                onMouseEnter={() => {
                  if (awaitingEnd && !isDisabled) setHoveredIso(cell.iso);
                }}
                onClick={() => handleDayClick(cell.iso)}
                className={cn(
                  "relative z-10 inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-xs tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/35 disabled:cursor-not-allowed disabled:text-muted-foreground/40 disabled:hover:bg-transparent",
                  isStart || isEnd
                    ? "bg-primary font-medium text-primary-foreground"
                    : isMiddle
                      ? "font-normal text-foreground hover:bg-black/[0.06]"
                      : "font-normal text-foreground hover:bg-muted/75",
                  // Signature outer focus ring on the range start anchor (matches reference screenshot)
                  isStart &&
                    !isSingleDay &&
                    "ring-[1.5px] ring-foreground/85 ring-offset-1 ring-offset-popover",
                )}
              >
                <span>{cell.dayNumber}</span>
                {isToday ? (
                  <span
                    aria-hidden="true"
                    className={cn(
                      "absolute bottom-0.5 h-1 w-1 rounded-full",
                      isStart || isEnd ? "bg-primary-foreground" : "bg-foreground",
                    )}
                  />
                ) : null}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );

  return (
    <div className={cn("relative inline-flex items-center", className)}>
      <PopoverRoot open={open} onOpenChange={handleOpenChange}>
        <PopoverTrigger asChild>
          <button
            id={id}
            type="button"
            disabled={disabled}
            aria-expanded={open}
            className={cn(
              "inline-flex h-8 cursor-pointer items-center gap-2 rounded-lg border bg-background px-2.5 text-xs transition-colors hover:bg-muted/45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/25 disabled:cursor-not-allowed disabled:opacity-50",
              open ? "border-foreground/35 bg-muted/35" : "border-border/85",
              hasValue ? "font-medium text-foreground" : "font-normal text-muted-foreground",
              allowClear && hasValue && !disabled && "pr-7",
            )}
          >
            <CalendarIcon
              className={cn(
                "h-3.5 w-3.5 shrink-0",
                hasValue ? "text-foreground" : "text-muted-foreground",
              )}
              aria-hidden="true"
            />
            <span className="truncate tabular-nums">{triggerLabel || placeholder}</span>
          </button>
        </PopoverTrigger>

        <PopoverContent
          align={align}
          sideOffset={6}
          className="w-auto max-w-[calc(100vw-1.5rem)] overflow-hidden rounded-2xl border border-border/80 bg-popover p-0 shadow-[0_20px_50px_-16px_rgba(15,23,42,0.14),0_4px_12px_-2px_rgba(15,23,42,0.06)]"
        >
          {/* Top Two-Column Body: Presets Sidebar + Dual-Month Calendar */}
          <div className="flex flex-col sm:flex-row">
            {/* Left Presets Rail */}
            <div className="flex shrink-0 flex-row gap-1 overflow-x-auto border-b border-border/70 p-2 sm:w-[122px] sm:flex-col sm:gap-0.5 sm:overflow-visible sm:border-r sm:border-b-0 sm:p-2">
              {PRESETS.map((preset) => {
                const isActive = activePresetId === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handlePresetClick(preset)}
                    className={cn(
                      "shrink-0 cursor-pointer rounded-lg px-2.5 py-1.5 text-left text-[11.5px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/25",
                      isActive
                        ? "bg-muted font-medium text-foreground"
                        : "font-normal text-muted-foreground hover:bg-muted/50 hover:text-foreground",
                    )}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>

            {/* Dual-Month Calendar Canvas */}
            <div className="flex flex-col gap-4 p-3 sm:flex-row sm:gap-5 sm:px-4 sm:py-3">
              {renderMonth(leftMonth, leftCells, "left")}
              {renderMonth(rightMonth, rightCells, "right")}
            </div>
          </div>

          {/* Footer Summary & Action Buttons */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/70 px-3.5 py-2.5 sm:px-4">
            <div className="min-w-0">
              <p className="truncate text-xs font-medium tabular-nums text-foreground">
                {footerLabel || "All dates"}
              </p>
              <p className="text-[11px] tabular-nums text-muted-foreground">
                {footerDays > 0
                  ? `${footerDays} ${footerDays === 1 ? "day" : "days"}`
                  : "Pick a preset or select dates"}
              </p>
            </div>

            <div className="flex items-center gap-1.5">
              {allowClear && (draftFrom || draftTo || hasValue) ? (
                <button
                  type="button"
                  onClick={handleClear}
                  className="inline-flex h-7.5 cursor-pointer items-center justify-center rounded-full px-2.5 text-[11.5px] font-normal text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground"
                >
                  Clear
                </button>
              ) : null}

              <button
                type="button"
                onClick={handleCancel}
                className="inline-flex h-7.5 cursor-pointer items-center justify-center rounded-full px-3 text-[11.5px] font-normal text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={handleApply}
                className="inline-flex h-7.5 cursor-pointer items-center justify-center rounded-full bg-primary px-4 text-[11.5px] font-medium text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/30"
              >
                Apply
              </button>
            </div>
          </div>
        </PopoverContent>
      </PopoverRoot>

      {allowClear && hasValue && !disabled ? (
        <button
          type="button"
          aria-label="Clear date range"
          onClick={() => onChange({ from: "", to: "" })}
          className="absolute right-1.5 inline-flex h-4.5 w-4.5 cursor-pointer items-center justify-center rounded-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <X className="h-3 w-3" aria-hidden="true" />
        </button>
      ) : null}
    </div>
  );
}
