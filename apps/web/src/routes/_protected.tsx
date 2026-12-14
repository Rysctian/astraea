import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  createFileRoute,
  Outlet,
  redirect,
  useNavigate,
  useRouterState,
} from "@tanstack/react-router";
import { AppShell, type AppShellMeter, type AppShellNavCounts } from "@/components/app-shell";
import { toast } from "@/components/ui/sonner";
import { api } from "@/lib/api";
import { queryClient } from "@/lib/query-client";

function resolvePageTitle(pathname: string): string {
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

  const sidebarCountsQuery = useQuery({
    queryKey: ["sidebar", "counts"],
    staleTime: 60_000,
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

  const logoutMutation = useMutation({
    mutationFn: api.logout,
    onSuccess: async () => {
      qc.removeQueries({ queryKey: ["auth", "me"] });
      toast.success("Signed out");
      await navigate({ to: "/login", replace: true });
    },
    onError: (err: Error) => {
      toast.error("Failed to sign out", { description: err.message });
    },
  });

  return (
    <AppShell
      user={user}
      onSignOut={() => logoutMutation.mutate()}
      isSigningOut={logoutMutation.isPending}
      currentPath={pathname}
      pageTitle={resolvePageTitle(pathname)}
      navCounts={navCounts}
      workspaceMeter={workspaceMeter}
    >
      <Outlet />
    </AppShell>
  );
}
