import { isEmployeePortalAccess } from "@starter/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  createFileRoute,
  Outlet,
  redirect,
  useNavigate,
  useRouterState,
} from "@tanstack/react-router";
import { AppShell, type AppShellMeter, type AppShellNavCounts } from "@/components/app-shell";
import {
  type EmployeePortalCounts,
  type EmployeePortalProfileSummary,
  EmployeePortalShell,
} from "@/components/employee-portal-shell";
import { toast } from "@/components/ui/sonner";
import { EmployeePortalHomePage } from "@/features/employee-portal/employee-portal-home";
import { api } from "@/lib/api";
import { queryClient } from "@/lib/query-client";

function resolvePageTitle(pathname: string, isPortal = false): string {
  if (pathname === "/portal" || (pathname === "/" && isPortal)) {
    return "My Portal";
  }
  if (pathname === "/portal/profile") {
    return "My 201 Profile";
  }
  if (pathname === "/portal/attendance") {
    return "My Attendance & DTR";
  }
  if (pathname === "/portal/calendar") {
    return "Holiday Calendar";
  }
  if (pathname === "/portal/applications/leave") {
    return "My Applications / Leave";
  }
  if (pathname === "/portal/applications/overtime") {
    return "My Applications / Overtime";
  }
  if (pathname === "/portal/applications/official-business") {
    return "My Applications / Official Business & WFH";
  }
  if (pathname === "/portal/applications/corrections") {
    return "My Applications / Time Corrections";
  }
  if (pathname === "/portal/manage-requests/overtime") {
    return "Manage Request / Overtime";
  }
  if (pathname === "/portal/manage-requests/official-business") {
    return "Manage Request / Official Business & WFH";
  }
  if (pathname === "/portal/manage-requests/corrections") {
    return "Manage Request / Attendance Corrections";
  }
  if (pathname === "/portal/manage-requests/leave") {
    return "Manage Request / Leave Applications";
  }
  if (pathname.startsWith("/employees/")) {
    return `Employee 201 / ${pathname.replace("/employees/", "")}`;
  }
  if (pathname === "/employees") {
    return "Employee 201";
  }
  if (pathname === "/organization") {
    return "Organizational Setup";
  }
  if (pathname === "/setup/employee-info") {
    return "Reference Setup / Employee Information";
  }
  if (pathname === "/setup/employment") {
    return "Reference Setup / Employment";
  }
  if (pathname === "/setup/administrative") {
    return "Reference Setup / Administrative";
  }
  if (pathname === "/attendance") {
    return "Attendance & Logs";
  }
  if (pathname === "/attendance/policies") {
    return "Attendance / Policies";
  }
  if (pathname === "/attendance/schedules") {
    return "Attendance / Schedule Management";
  }
  if (pathname === "/attendance/cut-offs") {
    return "Attendance / Cut-Off Management";
  }
  if (pathname === "/attendance/calendar") {
    return "Attendance / Holiday Calendar";
  }
  if (pathname === "/applications/approver-setup") {
    return "Online Applications / Approver Setup";
  }
  if (pathname === "/applications/overtime") {
    return "Online Applications / Overtime Applications";
  }
  if (pathname === "/applications/official-business") {
    return "Online Applications / Official Business & WFH";
  }
  if (pathname === "/applications/corrections") {
    return "Online Applications / Attendance Corrections";
  }
  if (pathname === "/applications/leave") {
    return "Online Applications / Leave Management";
  }
  return "Users";
}

export const Route = createFileRoute("/_protected")({
  beforeLoad: async () => {
    try {
      const session = await queryClient.ensureQueryData({
        queryKey: ["auth", "me"],
        queryFn: api.authMe,
      });
      if (!session?.user) {
        throw redirect({ to: "/login" });
      }
      try {
        await queryClient.ensureQueryData({
          queryKey: ["rbac", "me"],
          queryFn: api.getMyAccess,
        });
      } catch {
        // Non-fatal: layout falls back gracefully if RBAC lookup fails
      }
      return { user: session.user };
    } catch (err) {
      if (err && typeof err === "object" && "to" in err) {
        throw err;
      }
      throw redirect({ to: "/login" });
    }
  },
  component: ProtectedLayout,
});

function ProtectedLayout() {
  const { user } = Route.useRouteContext();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const pathname = useRouterState({ select: (state) => state.location.pathname });

  const accessQuery = useQuery({
    queryKey: ["rbac", "me"],
    queryFn: api.getMyAccess,
    staleTime: 60_000,
  });

  const isPortalUser = isEmployeePortalAccess(accessQuery.data);

  const sidebarCountsQuery = useQuery({
    queryKey: ["sidebar", "counts"],
    staleTime: 60_000,
    enabled: !isPortalUser && !accessQuery.isPending,
    queryFn: async () => {
      const [employees, users, ot, ob, corr, leave] = await Promise.allSettled([
        api.listEmployees({ page: 1, pageSize: 1 }),
        api.listUsers({ page: 1, pageSize: 1 }),
        api.listOvertimeApplications({ page: 1, pageSize: 1, status: "pending" }),
        api.listOfficialBusinessApplications({ page: 1, pageSize: 1, statuses: "pending" }),
        api.listCorrectionApplications({ page: 1, pageSize: 1, statuses: "pending" }),
        api.listLeaveApplications({ page: 1, pageSize: 1, status: "pending" }),
      ]);

      const employeesTotal = employees.status === "fulfilled" ? employees.value.meta.total : 0;
      const usersTotal = users.status === "fulfilled" ? users.value.meta.total : 0;
      const pendingOvertime = ot.status === "fulfilled" ? ot.value.meta.total : 0;
      const pendingOb = ob.status === "fulfilled" ? ob.value.meta.total : 0;
      const pendingCorrections = corr.status === "fulfilled" ? corr.value.meta.total : 0;
      const pendingLeave = leave.status === "fulfilled" ? leave.value.meta.total : 0;
      const pendingApplications = pendingOvertime + pendingOb + pendingCorrections + pendingLeave;

      return {
        counts: {
          employees: employeesTotal,
          users: usersTotal,
          pendingApplications,
          pendingOvertime,
          pendingOb,
          pendingCorrections,
          pendingLeave,
        } satisfies AppShellNavCounts,
      };
    },
  });

  const navCounts = sidebarCountsQuery.data?.counts;

  const workspaceMeter: AppShellMeter | undefined = navCounts
    ? navCounts.pendingApplications && navCounts.pendingApplications > 0
      ? {
          label: "Pending queue",
          caption: `${navCounts.pendingApplications} awaiting review`,
          pct: Math.min(100, navCounts.pendingApplications * 15),
          to: "/applications/leave",
        }
      : {
          label: "Workforce",
          caption: `${navCounts.employees ?? 0} employees · ${navCounts.users ?? 0} users`,
          pct:
            navCounts.employees && navCounts.employees > 0
              ? Math.min(100, Math.round(((navCounts.users ?? 0) / navCounts.employees) * 100))
              : 100,
          to: "/employees",
        }
    : undefined;

  const portalSummaryQuery = useQuery({
    queryKey: ["portal", "counts", user.employeeId ?? "self"],
    staleTime: 30_000,
    enabled: isPortalUser,
    queryFn: async () => {
      const year = new Date().getFullYear();
      const [
        employee,
        credits,
        approvalsOt,
        approvalsOb,
        approvalsCorr,
        approvalsLeave,
        mineOt,
        mineOb,
        mineCorr,
        mineLeave,
      ] = await Promise.all([
        user.employeeId
          ? api.getEmployee(user.employeeId).catch(() => null)
          : Promise.resolve(null),
        api.getMyLeaveCredits(year).catch(() => []),
        api
          .listOvertimeApplications({
            scope: "approvals",
            status: "pending",
            page: 1,
            pageSize: 20,
          })
          .catch(() => null),
        api
          .listOfficialBusinessApplications({
            scope: "approvals",
            statuses: "pending",
            page: 1,
            pageSize: 20,
          })
          .catch(() => null),
        api
          .listCorrectionApplications({
            scope: "approvals",
            statuses: "pending",
            page: 1,
            pageSize: 20,
          })
          .catch(() => null),
        api
          .listLeaveApplications({ scope: "approvals", status: "pending", page: 1, pageSize: 20 })
          .catch(() => null),
        api
          .listOvertimeApplications({ scope: "mine", status: "pending", page: 1, pageSize: 1 })
          .catch(() => null),
        api
          .listOfficialBusinessApplications({
            scope: "mine",
            statuses: "pending",
            page: 1,
            pageSize: 1,
          })
          .catch(() => null),
        api
          .listCorrectionApplications({
            scope: "mine",
            statuses: "pending",
            page: 1,
            pageSize: 1,
          })
          .catch(() => null),
        api
          .listLeaveApplications({ scope: "mine", status: "pending", page: 1, pageSize: 1 })
          .catch(() => null),
      ]);

      const manageOvertime =
        approvalsOt?.data.filter((r) => r.canApprove || r.canDisapprove).length ?? 0;
      const manageOb = approvalsOb?.data.filter((r) => r.canApprove || r.canDisapprove).length ?? 0;
      const manageCorrections =
        approvalsCorr?.data.filter((r) => r.canApprove || r.canDisapprove).length ?? 0;
      const manageLeave =
        approvalsLeave?.data.filter((r) => r.canApprove || r.canDisapprove).length ?? 0;

      const leaveAvailableDays = credits.reduce((sum, c) => sum + c.availableCredits, 0);
      const leaveAllocatedDays = credits.reduce((sum, c) => sum + c.allocatedCredits, 0);

      const counts: EmployeePortalCounts = {
        myPendingOvertime: mineOt?.meta.total ?? 0,
        myPendingOb: mineOb?.meta.total ?? 0,
        myPendingCorrections: mineCorr?.meta.total ?? 0,
        myPendingLeave: mineLeave?.meta.total ?? 0,
        manageOvertime,
        manageOb,
        manageCorrections,
        manageLeave,
        manageTotal: manageOvertime + manageOb + manageCorrections + manageLeave,
        leaveAvailableDays,
        leaveAllocatedDays,
      };

      const profileSummary: EmployeePortalProfileSummary | null = employee?.employee
        ? {
            employeeId: employee.employee.employeeId,
            position: employee.employee.position,
            department: employee.employee.department,
          }
        : null;

      return { counts, profileSummary };
    },
  });

  const logoutMutation = useMutation({
    mutationFn: api.logout,
    onSuccess: async () => {
      qc.removeQueries({ queryKey: ["auth", "me"] });
      qc.removeQueries({ queryKey: ["rbac", "me"] });
      qc.removeQueries({ queryKey: ["portal"] });
      toast.success("Signed out");
      await navigate({ to: "/login", replace: true });
    },
    onError: (err: Error) => {
      toast.error("Failed to sign out", { description: err.message });
    },
  });

  if (isPortalUser) {
    const canRenderPortalPath = pathname === "/" || pathname.startsWith("/portal");
    return (
      <EmployeePortalShell
        user={user}
        profileSummary={portalSummaryQuery.data?.profileSummary ?? null}
        counts={portalSummaryQuery.data?.counts}
        onSignOut={() => logoutMutation.mutate()}
        isSigningOut={logoutMutation.isPending}
        currentPath={pathname}
        pageTitle={resolvePageTitle(pathname, true)}
      >
        {canRenderPortalPath ? <Outlet /> : <EmployeePortalHomePage />}
      </EmployeePortalShell>
    );
  }

  return (
    <AppShell
      user={user}
      onSignOut={() => logoutMutation.mutate()}
      isSigningOut={logoutMutation.isPending}
      currentPath={pathname}
      pageTitle={resolvePageTitle(pathname, false)}
      navCounts={navCounts}
      workspaceMeter={workspaceMeter}
    >
      <Outlet />
    </AppShell>
  );
}
