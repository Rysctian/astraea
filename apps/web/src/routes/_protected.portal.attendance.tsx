import { createFileRoute } from "@tanstack/react-router";
import { AttendancePage } from "@/features/attendance/attendance-page";

export const Route = createFileRoute("/_protected/portal/attendance")({
  component: () => <AttendancePage selfOnly />,
});
