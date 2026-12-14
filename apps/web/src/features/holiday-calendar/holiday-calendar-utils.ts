import type { HolidayRecord, HolidayType } from "@starter/shared";
import {
  addDays,
  endOfMonth,
  endOfWeek,
  format,
  isSameMonth,
  isValid,
  parseISO,
  startOfMonth,
  startOfWeek,
} from "date-fns";

export interface CalendarGridDay {
  iso: string;
  date: Date;
  dayNumber: number;
  inCurrentMonth: boolean;
  isToday: boolean;
  isWeekend: boolean;
  isMonday: boolean;
  isFirstOfMonth: boolean;
}

export interface HolidayTypeStyle {
  pillBg: string;
  pillText: string;
  dotColor: string;
  timeText: string;
  badgeVariant: "purple" | "amber" | "blue" | "emerald" | "neutral";
}

export const HOLIDAY_TYPE_STYLES: Record<HolidayType, HolidayTypeStyle> = {
  regular_holiday: {
    pillBg: "bg-rose-500/12 hover:bg-rose-500/18",
    pillText: "text-rose-700 dark:text-rose-300",
    dotColor: "bg-rose-500",
    timeText: "text-rose-600 dark:text-rose-400",
    badgeVariant: "purple",
  },
  special_non_working: {
    pillBg: "bg-amber-500/14 hover:bg-amber-500/20",
    pillText: "text-amber-800 dark:text-amber-300",
    dotColor: "bg-amber-500",
    timeText: "text-amber-700 dark:text-amber-400",
    badgeVariant: "amber",
  },
  special_working: {
    pillBg: "bg-sky-500/12 hover:bg-sky-500/18",
    pillText: "text-sky-700 dark:text-sky-300",
    dotColor: "bg-sky-500",
    timeText: "text-sky-600 dark:text-sky-400",
    badgeVariant: "blue",
  },
  company_holiday: {
    pillBg: "bg-violet-500/12 hover:bg-violet-500/18",
    pillText: "text-violet-700 dark:text-violet-300",
    dotColor: "bg-violet-500",
    timeText: "text-violet-600 dark:text-violet-400",
    badgeVariant: "purple",
  },
  work_suspension: {
    pillBg: "bg-teal-500/12 hover:bg-teal-500/18",
    pillText: "text-teal-700 dark:text-teal-300",
    dotColor: "bg-teal-500",
    timeText: "text-teal-600 dark:text-teal-400",
    badgeVariant: "emerald",
  },
};

export const WEEKDAY_HEADERS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;

export function getTodayIsoLocal(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/**
 * Builds a Monday-first 6-week (42-day) grid for the given month anchor Date.
 */
export function buildMonthGrid(
  monthAnchor: Date,
  todayIso = getTodayIsoLocal(),
): CalendarGridDay[] {
  const monthStart = startOfMonth(monthAnchor);
  const monthEnd = endOfMonth(monthAnchor);
  const gridStart = startOfWeek(monthStart, { weekStartsOn: 1 });
  const gridEnd = endOfWeek(monthEnd, { weekStartsOn: 1 });

  const days: CalendarGridDay[] = [];
  let cursor = gridStart;

  while (cursor <= gridEnd || days.length < 42) {
    const iso = format(cursor, "yyyy-MM-dd");
    const dow = cursor.getDay(); // 0=Sun..6=Sat
    days.push({
      iso,
      date: cursor,
      dayNumber: cursor.getDate(),
      inCurrentMonth: isSameMonth(cursor, monthStart),
      isToday: iso === todayIso,
      isWeekend: dow === 0 || dow === 6,
      isMonday: dow === 1,
      isFirstOfMonth: cursor.getDate() === 1,
    });
    cursor = addDays(cursor, 1);
    if (days.length >= 42) break;
  }

  return days;
}

/**
 * Formats "13:00:00" -> "1p", "09:30:00" -> "9:30a" matching Copperline/Northstar compact event timestamps.
 */
export function formatCompactTime(timeStr: string | null | undefined): string {
  if (!timeStr) return "";
  const [hStr, mStr] = timeStr.split(":");
  const h = Number(hStr);
  const m = Number(mStr ?? "0");
  if (Number.isNaN(h)) return timeStr;
  const mer = h >= 12 ? "p" : "a";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return m === 0 ? `${h12}${mer}` : `${h12}:${String(m).padStart(2, "0")}${mer}`;
}

/**
 * Formats a human-readable date or multi-day span summary, e.g. "Wed, Nov 11 to Sun, Nov 15"
 */
export function formatHolidayRangeSummary(dateFrom: string, dateTo: string): string {
  if (!dateFrom) return "Select dates";
  const start = parseISO(dateFrom);
  const end = dateTo ? parseISO(dateTo) : start;
  if (!isValid(start)) return dateFrom;
  if (!isValid(end) || dateFrom === dateTo) {
    return format(start, "EEE, MMM d, yyyy");
  }
  const sameYear = start.getFullYear() === end.getFullYear();
  if (sameYear) {
    return `${format(start, "EEE, MMM d")} to ${format(end, "EEE, MMM d")}`;
  }
  return `${format(start, "MMM d, yyyy")} to ${format(end, "MMM d, yyyy")}`;
}

export function getHolidaysForDay(holidays: HolidayRecord[], iso: string): HolidayRecord[] {
  return holidays.filter((h) => h.dateFrom <= iso && iso <= h.dateTo);
}
