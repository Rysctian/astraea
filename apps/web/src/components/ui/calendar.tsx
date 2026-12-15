import {
  addDays,
  addMonths,
  endOfMonth,
  endOfWeek,
  format,
  isSameMonth,
  isValid,
  parseISO,
  startOfMonth,
  startOfWeek,
  subMonths,
} from "date-fns";
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, X } from "lucide-react";
import { type ComponentProps, useMemo, useState } from "react";
import { DayPicker } from "react-day-picker";
import { buttonVariants } from "@/components/ui/button";
import { PopoverContent, PopoverRoot, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"] as const;

function toIso(date: Date): string {
  return format(date, "yyyy-MM-dd");
}

function buildSingleMonthDays(monthAnchor: Date): Array<{
  iso: string;
  dayNumber: number;
  inCurrentMonth: boolean;
}> {
  const monthStart = startOfMonth(monthAnchor);
  const monthEnd = endOfMonth(monthAnchor);
  const gridStart = startOfWeek(monthStart, { weekStartsOn: 0 });
  const gridEnd = endOfWeek(monthEnd, { weekStartsOn: 0 });

  const days: Array<{ iso: string; dayNumber: number; inCurrentMonth: boolean }> = [];
  let cursor = gridStart;
  while (cursor <= gridEnd || days.length < 42) {
    days.push({
      iso: toIso(cursor),
      dayNumber: cursor.getDate(),
      inCurrentMonth: isSameMonth(cursor, monthStart),
    });
    cursor = addDays(cursor, 1);
    if (days.length >= 42) break;
  }
  return days;
}

function CalendarChevron({ orientation }: { orientation?: string }) {
  return orientation === "left" ? (
    <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
  ) : (
    <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
  );
}

export function Calendar({
  className,
  classNames,
  showOutsideDays = true,
  ...props
}: ComponentProps<typeof DayPicker>) {
  return (
    <DayPicker
      data-slot="calendar"
      showOutsideDays={showOutsideDays}
      className={cn("p-3", className)}
      classNames={{
        months: "flex flex-col gap-3 sm:flex-row",
        month: "flex flex-col gap-2.5",
        month_caption: "relative flex h-7 items-center justify-center",
        caption_label: "text-xs font-medium text-foreground",
        nav: "flex items-center gap-1",
        button_previous: cn(
          buttonVariants({ variant: "ghost", size: "icon" }),
          "absolute left-0 h-6 w-6 p-0 text-muted-foreground hover:text-foreground",
        ),
        button_next: cn(
          buttonVariants({ variant: "ghost", size: "icon" }),
          "absolute right-0 h-6 w-6 p-0 text-muted-foreground hover:text-foreground",
        ),
        month_grid: "w-full border-collapse",
        weekdays: "flex",
        weekday: "w-8 text-center text-[10.5px] font-normal text-muted-foreground",
        week: "mt-0.5 flex w-full",
        day: "relative h-8 w-8 p-0 text-center text-xs focus-within:relative focus-within:z-20",
        day_button: cn(
          buttonVariants({ variant: "ghost", size: "icon" }),
          "h-7.5 w-7.5 rounded-full p-0 text-xs font-normal aria-selected:opacity-100",
        ),
        selected:
          "[&>button]:bg-primary [&>button]:font-medium [&>button]:text-primary-foreground [&>button]:hover:bg-primary [&>button]:hover:text-primary-foreground",
        today: "[&>button]:font-medium [&>button]:text-foreground",
        outside: "text-muted-foreground/45",
        disabled: "text-muted-foreground/35",
        hidden: "invisible",
        ...classNames,
      }}
      components={{
        Chevron: CalendarChevron,
      }}
      {...props}
    />
  );
}

export function DatePicker({
  id,
  value,
  onChange,
  placeholder = "Pick a date",
  disabled = false,
  allowClear = true,
  className,
}: {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  allowClear?: boolean;
  className?: string;
}) {
  const today = useMemo(() => new Date(), []);
  const todayIso = toIso(today);

  const [open, setOpen] = useState(false);
  const parsed = value ? parseISO(value) : undefined;
  const selected = parsed && isValid(parsed) ? parsed : undefined;
  const selectedIso = selected ? toIso(selected) : "";

  const [viewMonth, setViewMonth] = useState<Date>(() => startOfMonth(selected ?? today));
  const days = useMemo(() => buildSingleMonthDays(viewMonth), [viewMonth]);

  const handleOpenChange = (nextOpen: boolean) => {
    if (nextOpen) {
      setViewMonth(startOfMonth(selected ?? today));
    }
    setOpen(nextOpen);
  };

  return (
    <div className="relative flex w-full items-center">
      <PopoverRoot open={open} onOpenChange={handleOpenChange}>
        <PopoverTrigger asChild>
          <button
            id={id}
            type="button"
            disabled={disabled}
            aria-expanded={open}
            className={cn(
              "flex h-9.5 w-full cursor-pointer items-center gap-2 rounded-xl border border-border/95 bg-background px-3.5 py-1.5 text-left text-[12.5px] font-normal text-foreground transition-[color,box-shadow,border-color] hover:border-foreground/25 focus-visible:border-foreground/45 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-foreground/8 disabled:cursor-not-allowed disabled:opacity-50",
              open && "border-foreground/45 ring-3 ring-foreground/8",
              allowClear && selected && !disabled && "pr-8",
              !selected && "text-muted-foreground/80",
              className,
            )}
          >
            <CalendarIcon
              className="h-3.5 w-3.5 shrink-0 text-muted-foreground/80"
              aria-hidden="true"
            />
            <span className="truncate tabular-nums">
              {selected ? format(selected, "MMM d, yyyy") : placeholder}
            </span>
          </button>
        </PopoverTrigger>

        <PopoverContent
          align="start"
          sideOffset={6}
          className="w-[244px] rounded-2xl border border-border/80 bg-popover p-3.5 shadow-[0_18px_40px_-14px_rgba(15,23,42,0.14),0_2px_8px_-2px_rgba(15,23,42,0.06)]"
        >
          {/* Left-aligned Month/Year + Right-aligned Today & Prev/Next */}
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <span className="text-[13px] font-medium tracking-tight text-foreground">
              {format(viewMonth, "MMMM yyyy")}
            </span>

            <div className="flex items-center gap-0.5">
              <button
                type="button"
                onClick={() => {
                  setViewMonth(startOfMonth(today));
                  onChange(todayIso);
                  setOpen(false);
                }}
                className="mr-1 cursor-pointer rounded-md px-1.5 py-0.5 text-[11.5px] font-normal text-muted-foreground transition-colors hover:bg-muted/70 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/25"
              >
                Today
              </button>
              <button
                type="button"
                aria-label="Previous month"
                onClick={() => setViewMonth((prev) => subMonths(prev, 1))}
                className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted/70 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/25"
              >
                <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label="Next month"
                onClick={() => setViewMonth((prev) => addMonths(prev, 1))}
                className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted/70 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/25"
              >
                <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Weekday Headers */}
          <div className="mb-1 grid grid-cols-7 text-center">
            {WEEKDAYS.map((wd) => (
              <div key={wd} className="py-0.5 text-[10.5px] font-normal text-muted-foreground">
                {wd}
              </div>
            ))}
          </div>

          {/* 6x7 Compact Day Grid */}
          <div className="grid grid-cols-7 gap-y-0.5">
            {days.map((day) => {
              const isSelected = Boolean(selectedIso && day.iso === selectedIso);
              const isToday = day.iso === todayIso;
              return (
                <div key={day.iso} className="flex h-8 items-center justify-center">
                  <button
                    type="button"
                    aria-label={format(parseISO(day.iso), "MMMM d, yyyy")}
                    aria-pressed={isSelected}
                    onClick={() => {
                      onChange(day.iso);
                      setOpen(false);
                    }}
                    className={cn(
                      "relative inline-flex h-7.5 w-7.5 cursor-pointer items-center justify-center rounded-full text-xs tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/30",
                      isSelected
                        ? "bg-primary font-medium text-primary-foreground"
                        : day.inCurrentMonth
                          ? "font-normal text-foreground hover:bg-muted/75"
                          : "font-normal text-muted-foreground/45 hover:bg-muted/50 hover:text-muted-foreground",
                    )}
                  >
                    <span>{day.dayNumber}</span>
                    {isToday ? (
                      <span
                        aria-hidden="true"
                        className={cn(
                          "absolute bottom-0.5 h-1 w-1 rounded-full",
                          isSelected ? "bg-primary-foreground" : "bg-foreground",
                        )}
                      />
                    ) : null}
                  </button>
                </div>
              );
            })}
          </div>
        </PopoverContent>
      </PopoverRoot>

      {allowClear && selected && !disabled ? (
        <button
          type="button"
          aria-label="Clear date"
          onClick={() => onChange("")}
          className="absolute right-2.5 inline-flex h-4 w-4 cursor-pointer items-center justify-center rounded-sm text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          <X className="h-3 w-3" aria-hidden="true" />
        </button>
      ) : null}
    </div>
  );
}
