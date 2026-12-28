import { createFileRoute } from "@tanstack/react-router";
import { LeavePage } from "@/features/leave/leave-page";

export const Route = createFileRoute("/_protected/portal/applications/leave")({
  component: () => <LeavePage portalMode="self" />,
});
