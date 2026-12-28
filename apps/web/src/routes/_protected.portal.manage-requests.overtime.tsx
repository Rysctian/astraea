import { createFileRoute } from "@tanstack/react-router";
import { OvertimePage } from "@/features/overtime/overtime-page";

export const Route = createFileRoute("/_protected/portal/manage-requests/overtime")({
  component: () => <OvertimePage portalMode="approver" />,
});
