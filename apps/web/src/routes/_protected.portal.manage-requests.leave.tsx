import { createFileRoute } from "@tanstack/react-router";
import { LeavePage } from "@/features/leave/leave-page";

export const Route = createFileRoute("/_protected/portal/manage-requests/leave")({
  component: () => <LeavePage portalMode="approver" />,
});
