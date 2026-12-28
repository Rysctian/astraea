import { createFileRoute } from "@tanstack/react-router";
import { EmployeePortalHomePage } from "@/features/employee-portal/employee-portal-home";

export const Route = createFileRoute("/_protected/portal/")({
  component: EmployeePortalHomePage,
});
