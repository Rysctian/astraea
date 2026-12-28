import { createFileRoute } from "@tanstack/react-router";
import { EmployeePortalProfilePage } from "@/features/employee-portal/employee-portal-profile";

export const Route = createFileRoute("/_protected/portal/profile")({
  component: EmployeePortalProfilePage,
});
