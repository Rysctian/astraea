import { isEmployeePortalAccess } from "@starter/shared";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { EmployeePortalHomePage } from "@/features/employee-portal/employee-portal-home";
import { UsersPage } from "@/features/users/users-page";
import { api } from "@/lib/api";

function ProtectedIndexPage() {
  const accessQuery = useQuery({
    queryKey: ["rbac", "me"],
    queryFn: api.getMyAccess,
    staleTime: 60_000,
  });

  if (isEmployeePortalAccess(accessQuery.data)) {
    return <EmployeePortalHomePage />;
  }

  return <UsersPage />;
}

export const Route = createFileRoute("/_protected/")({
  component: ProtectedIndexPage,
});
