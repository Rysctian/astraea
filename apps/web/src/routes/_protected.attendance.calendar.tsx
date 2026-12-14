import { createFileRoute } from "@tanstack/react-router";
import { HolidayCalendarPage } from "@/features/holiday-calendar/holiday-calendar-page";

export const Route = createFileRoute("/_protected/attendance/calendar")({
  component: HolidayCalendarPage,
});
