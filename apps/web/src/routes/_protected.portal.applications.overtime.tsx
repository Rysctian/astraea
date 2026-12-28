import { createFileRoute } from "@tanstack/react-router";
import { OvertimePage } from "@/features/overtime/overtime-page";

export const Route = createFileRoute("/_protected/portal/applications/overtime")({
  component: () => <OvertimePage portalMode="self" />,
});
