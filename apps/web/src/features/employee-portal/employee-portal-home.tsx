import { HOLIDAY_TYPE_LABELS } from "@starter/shared";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import {
  AlarmClockPlus,
  ArrowRight,
  Briefcase,
  CalendarCheck2,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FilePenLine,
  UserRound,
} from "lucide-react";
import { useMemo } from "react";
import type { PortalRoutePath } from "@/components/employee-portal-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { GradientAvatar, KpiStrip } from "@/components/ui/kpi-strip";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import { formatShortTimestamp } from "../approver-setup/approver-setup-utils";
import { HOLIDAY_TYPE_STYLES } from "../holiday-calendar/holiday-calendar-utils";
import { APPROVAL_STATUS_META, formatDateShort } from "../overtime/overtime-utils";

function getGreetingPrefix(hour = new Date().getHours()): string {
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "U";
  if (parts.length === 1) return (parts[0] ?? "U").slice(0, 2).toUpperCase();
  return `${parts[0]?.[0] ?? ""}${parts[parts.length - 1]?.[0] ?? ""}`.toUpperCase();
}

export function EmployeePortalHomePage() {
  const todayIso = useMemo(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  }, []);
  const currentYear = new Date().getFullYear();

  const authQuery = useQuery({
    queryKey: ["auth", "me"],
    queryFn: api.authMe,
  });

  const user = authQuery.data?.user ?? null;
  const employeeId = user?.employeeId ?? null;

  const employeeQuery = useQuery({
    queryKey: ["employees", employeeId],
    queryFn: () => api.getEmployee(employeeId ?? ""),
    enabled: Boolean(employeeId),
  });

  const creditsQuery = useQuery({
    queryKey: ["leave", "my-credits", currentYear],
    queryFn: () => api.getMyLeaveCredits(currentYear),
    enabled: Boolean(employeeId),
  });

  const holidaysQuery = useQuery({
    queryKey: ["holidays", "portal-upcoming", todayIso],
    queryFn: () =>
      api.listHolidays({
        from: todayIso,
        isActive: "true",
        page: 1,
        pageSize: 5,
        sortBy: "dateFrom",
        sortDir: "asc",
      }),
  });

  // My own applications (scope = "mine")
  const myOtQuery = useQuery({
    queryKey: ["overtime", "portal-home", "mine"],
    queryFn: () => api.listOvertimeApplications({ scope: "mine", page: 1, pageSize: 4 }),
    enabled: Boolean(employeeId),
  });
  const myObQuery = useQuery({
    queryKey: ["official-business", "portal-home", "mine"],
    queryFn: () => api.listOfficialBusinessApplications({ scope: "mine", page: 1, pageSize: 4 }),
    enabled: Boolean(employeeId),
  });
  const myCorrQuery = useQuery({
    queryKey: ["corrections", "portal-home", "mine"],
    queryFn: () => api.listCorrectionApplications({ scope: "mine", page: 1, pageSize: 4 }),
    enabled: Boolean(employeeId),
  });
  const myLeaveQuery = useQuery({
    queryKey: ["leave", "portal-home", "mine"],
    queryFn: () => api.listLeaveApplications({ scope: "mine", page: 1, pageSize: 4 }),
    enabled: Boolean(employeeId),
  });

  // Team approvals awaiting this employee's review (scope = "approvals", status = "pending")
  const teamOtQuery = useQuery({
    queryKey: ["overtime", "portal-home", "approvals"],
    queryFn: () =>
      api.listOvertimeApplications({
        scope: "approvals",
        status: "pending",
        page: 1,
        pageSize: 4,
      }),
    enabled: Boolean(employeeId),
  });
  const teamObQuery = useQuery({
    queryKey: ["official-business", "portal-home", "approvals"],
    queryFn: () =>
      api.listOfficialBusinessApplications({
        scope: "approvals",
        statuses: "pending",
        page: 1,
        pageSize: 4,
      }),
    enabled: Boolean(employeeId),
  });
  const teamCorrQuery = useQuery({
    queryKey: ["corrections", "portal-home", "approvals"],
    queryFn: () =>
      api.listCorrectionApplications({
        scope: "approvals",
        statuses: "pending",
        page: 1,
        pageSize: 4,
      }),
    enabled: Boolean(employeeId),
  });
  const teamLeaveQuery = useQuery({
    queryKey: ["leave", "portal-home", "approvals"],
    queryFn: () =>
      api.listLeaveApplications({
        scope: "approvals",
        status: "pending",
        page: 1,
        pageSize: 4,
      }),
    enabled: Boolean(employeeId),
  });

  const empDetail = employeeQuery.data ?? null;
  const emp = empDetail?.employee ?? null;
  const supervisor = empDetail?.supervisor ?? null;
  const displayName = emp
    ? [emp.firstName, emp.middleName, emp.lastName].filter(Boolean).join(" ")
    : (user?.name ?? "Employee");

  const paidCredits = (creditsQuery.data ?? []).filter((c) => c.isPaid);
  const totalAvailableLeave = paidCredits.reduce((sum, c) => sum + c.availableCredits, 0);

  const myRecentFeed = useMemo(() => {
    const items = [
      ...(myLeaveQuery.data?.data ?? []).map((r) => ({
        key: `lv-${r.id}`,
        module: "Leave",
        summary: `${r.leaveTypeCode} · ${r.totalDays} day(s)`,
        detail: `${formatDateShort(r.dateFrom)}${r.dateTo !== r.dateFrom ? ` – ${formatDateShort(r.dateTo)}` : ""}`,
        status: r.status,
        submittedAt: r.submittedAt,
        to: "/portal/applications/leave" as PortalRoutePath,
      })),
      ...(myOtQuery.data?.data ?? []).map((r) => ({
        key: `ot-${r.id}`,
        module: "Overtime",
        summary: `${(r.totalRequestedSeconds / 3600).toFixed(1)}h · ${r.slotCount} slot(s)`,
        detail: r.reason,
        status: r.status,
        submittedAt: r.submittedAt,
        to: "/portal/applications/overtime" as PortalRoutePath,
      })),
      ...(myObQuery.data?.data ?? []).map((r) => ({
        key: `ob-${r.id}`,
        module: r.obType === "wfh" ? "WFH" : "Official Business",
        summary: r.destination ?? "Remote work arrangement",
        detail: r.reason,
        status: r.status,
        submittedAt: r.submittedAt,
        to: "/portal/applications/official-business" as PortalRoutePath,
      })),
      ...(myCorrQuery.data?.data ?? []).map((r) => ({
        key: `corr-${r.id}`,
        module: "Time Correction",
        summary: `${r.dateCount} date(s)`,
        detail: r.reason,
        status: r.status,
        submittedAt: r.submittedAt,
        to: "/portal/applications/corrections" as PortalRoutePath,
      })),
    ];
    return items.sort((a, b) => b.submittedAt.localeCompare(a.submittedAt)).slice(0, 6);
  }, [myCorrQuery.data, myLeaveQuery.data, myObQuery.data, myOtQuery.data]);

  const myPendingCount = myRecentFeed.filter((i) => i.status === "pending").length;

  const teamQueue = useMemo(() => {
    const items = [
      ...(teamLeaveQuery.data?.data ?? []).map((r) => ({
        key: `tm-lv-${r.id}`,
        employeeName: r.employeeName,
        employeeId: r.employeeId,
        module: "Leave",
        summary: `${r.leaveTypeCode} · ${r.totalDays} day(s) (${formatDateShort(r.dateFrom)})`,
        submittedAt: r.submittedAt,
        to: "/portal/manage-requests/leave" as PortalRoutePath,
      })),
      ...(teamOtQuery.data?.data ?? []).map((r) => ({
        key: `tm-ot-${r.id}`,
        employeeName: r.employeeName,
        employeeId: r.employeeId,
        module: "Overtime",
        summary: `${(r.totalRequestedSeconds / 3600).toFixed(1)}h overtime request`,
        submittedAt: r.submittedAt,
        to: "/portal/manage-requests/overtime" as PortalRoutePath,
      })),
      ...(teamObQuery.data?.data ?? []).map((r) => ({
        key: `tm-ob-${r.id}`,
        employeeName: r.employeeName,
        employeeId: r.employeeId,
        module: r.obType === "wfh" ? "WFH" : "OB",
        summary: r.destination ?? r.reason,
        submittedAt: r.submittedAt,
        to: "/portal/manage-requests/official-business" as PortalRoutePath,
      })),
      ...(teamCorrQuery.data?.data ?? []).map((r) => ({
        key: `tm-corr-${r.id}`,
        employeeName: r.employeeName,
        employeeId: r.employeeId,
        module: "Correction",
        summary: `${r.dateCount} punch date(s)`,
        submittedAt: r.submittedAt,
        to: "/portal/manage-requests/corrections" as PortalRoutePath,
      })),
    ];
    return items.sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));
  }, [teamCorrQuery.data, teamLeaveQuery.data, teamObQuery.data, teamOtQuery.data]);

  const totalPendingApprovals =
    (teamOtQuery.data?.meta.total ?? 0) +
    (teamObQuery.data?.meta.total ?? 0) +
    (teamCorrQuery.data?.meta.total ?? 0) +
    (teamLeaveQuery.data?.meta.total ?? 0);

  const upcomingHolidays = holidaysQuery.data?.data ?? [];

  const quickActions: Array<{
    title: string;
    caption: string;
    to: PortalRoutePath;
    icon: typeof CalendarCheck2;
  }> = [
    {
      title: "Apply Leave",
      caption: "Vacation, sick, or emergency leave",
      to: "/portal/applications/leave",
      icon: CalendarCheck2,
    },
    {
      title: "File Overtime",
      caption: "Extra hours outside shift",
      to: "/portal/applications/overtime",
      icon: AlarmClockPlus,
    },
    {
      title: "Official Business / WFH",
      caption: "Client visits or remote days",
      to: "/portal/applications/official-business",
      icon: Briefcase,
    },
    {
      title: "Time Correction",
      caption: "Fix missed biometric punches",
      to: "/portal/applications/corrections",
      icon: FilePenLine,
    },
  ];

  return (
    <div className="flex flex-1 flex-col gap-5 px-6 py-5">
      {/* Personal Greeting & 201 Profile Strip */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <GradientAvatar
            seed={employeeId ?? user?.email ?? "emp"}
            initials={getInitials(displayName)}
            size="md"
            className="h-11 w-11 text-sm"
          />
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg font-medium tracking-tight text-foreground">
                {getGreetingPrefix()}, {emp?.firstName ?? displayName.split(" ")[0]}
              </h1>
              {employeeId ? (
                <span className="rounded-md border border-border/80 bg-muted/40 px-2 py-0.5 font-mono text-[11px] text-foreground">
                  {employeeId}
                </span>
              ) : null}
            </div>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {[emp?.position, emp?.department, emp?.office].filter(Boolean).join(" · ") ||
                "Welcome to your self-service employee portal"}
              {supervisor ? ` · Reports to ${supervisor.firstName} ${supervisor.lastName}` : ""}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Link to="/portal/attendance">
            <Button type="button" variant="outline" size="sm">
              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
              <span>My Attendance</span>
            </Button>
          </Link>
          <Link to="/portal/profile">
            <Button type="button" size="sm">
              <UserRound className="h-3.5 w-3.5" aria-hidden="true" />
              <span>View My 201 Details</span>
            </Button>
          </Link>
        </div>
      </div>

      {/* Quick Apply Cards */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {quickActions.map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.to}
              to={card.to}
              className="group flex items-center justify-between gap-3 rounded-2xl border border-border/80 bg-background px-4 py-3.5 transition-colors hover:border-foreground/25 hover:bg-muted/25"
            >
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-border/80 bg-muted/40 text-foreground transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-xs font-medium text-foreground">{card.title}</p>
                  <p className="truncate text-[11px] text-muted-foreground">{card.caption}</p>
                </div>
              </div>
              <ArrowRight
                className="h-3.5 w-3.5 shrink-0 text-muted-foreground/70 transition-transform group-hover:translate-x-0.5 group-hover:text-foreground"
                aria-hidden="true"
              />
            </Link>
          );
        })}
      </div>

      {/* Northstar Hairline KPI Strip */}
      <KpiStrip
        className="-mx-6"
        items={[
          {
            id: "leave-bal",
            label: "Available paid leave",
            value: totalAvailableLeave.toFixed(1),
            sublabel: "days",
            delta: { text: `${paidCredits.length} active balance(s)`, tone: "neutral" },
          },
          {
            id: "my-pending",
            label: "My pending requests",
            value: myPendingCount,
            delta: { text: "Recent self submissions", tone: "neutral" },
          },
          {
            id: "manage-queue",
            label: "Manage Request queue",
            value: totalPendingApprovals,
            delta: {
              text: totalPendingApprovals > 0 ? "Awaiting your decision" : "All caught up",
              tone: totalPendingApprovals > 0 ? "negative" : "positive",
            },
          },
          {
            id: "holidays",
            label: "Upcoming holidays",
            value: upcomingHolidays.length,
            delta: { text: upcomingHolidays[0]?.title ?? "None scheduled", tone: "neutral" },
          },
        ]}
      />

      {/* Two-Column Activity & Reference Grid */}
      <div className="grid gap-5 lg:grid-cols-3">
        {/* Left 2 Columns: Manage Request Approvals Queue + My Recent Applications */}
        <div className="space-y-5 lg:col-span-2">
          {/* Manage Request (Approver Inbox) */}
          <section className="rounded-2xl border border-border/80 bg-background">
            <div className="flex items-center justify-between border-b border-border/75 px-4 py-3">
              <div className="flex items-center gap-2">
                <ClipboardCheck className="h-4 w-4 text-foreground" aria-hidden="true" />
                <h2 className="text-[13px] font-medium text-foreground">
                  Manage Request · Awaiting Your Decision
                </h2>
              </div>
              {totalPendingApprovals > 0 ? (
                <Badge variant="amber">{totalPendingApprovals} pending</Badge>
              ) : (
                <Badge variant="emerald">Clear</Badge>
              )}
            </div>

            {teamQueue.length === 0 ? (
              <div className="flex items-center gap-2.5 px-4 py-5 text-xs text-muted-foreground">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                <span>No pending team applications are currently waiting for your approval.</span>
              </div>
            ) : (
              <div className="divide-y divide-border/65">
                {teamQueue.slice(0, 6).map((item) => (
                  <div
                    key={item.key}
                    className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="truncate text-xs font-medium text-foreground">
                          {item.employeeName}
                        </p>
                        <Badge variant="blue">{item.module}</Badge>
                      </div>
                      <p className="mt-0.5 truncate text-[11.5px] text-muted-foreground">
                        {item.summary} · {formatShortTimestamp(item.submittedAt)}
                      </p>
                    </div>
                    <Link to={item.to}>
                      <Button type="button" variant="outline" size="sm" className="h-7.5 text-xs">
                        <span>Review</span>
                        <ArrowRight className="h-3 w-3" aria-hidden="true" />
                      </Button>
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* My Recent Applications */}
          <section className="rounded-2xl border border-border/80 bg-background">
            <div className="flex items-center justify-between border-b border-border/75 px-4 py-3">
              <h2 className="text-[13px] font-medium text-foreground">My Recent Applications</h2>
              <Link
                to="/portal/applications/leave"
                className="text-xs text-muted-foreground transition-colors hover:text-foreground"
              >
                View all →
              </Link>
            </div>

            {myRecentFeed.length === 0 ? (
              <div className="px-4 py-6 text-center text-xs text-muted-foreground">
                You have not submitted any online applications yet.
              </div>
            ) : (
              <div className="divide-y divide-border/65">
                {myRecentFeed.map((item) => {
                  const meta = APPROVAL_STATUS_META[item.status];
                  return (
                    <Link
                      key={item.key}
                      to={item.to}
                      className="flex items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-muted/25"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-medium text-foreground">{item.module}</span>
                          <span className="text-[11px] text-muted-foreground">{item.summary}</span>
                        </div>
                        <p className="mt-0.5 truncate text-[11.5px] text-muted-foreground">
                          {item.detail}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2.5">
                        <span className="hidden text-[11px] tabular-nums text-muted-foreground sm:inline">
                          {formatShortTimestamp(item.submittedAt)}
                        </span>
                        <Badge variant={meta.variant} dotColor={meta.dotColor}>
                          {meta.label}
                        </Badge>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        {/* Right Column: Leave Credits & Upcoming Holidays */}
        <div className="space-y-5">
          <section className="rounded-2xl border border-border/80 bg-background">
            <div className="flex items-center justify-between border-b border-border/75 px-4 py-3">
              <h2 className="text-[13px] font-medium text-foreground">
                My Leave Credits ({currentYear})
              </h2>
              <Link
                to="/portal/applications/leave"
                className="text-[11.5px] text-muted-foreground hover:text-foreground"
              >
                Apply →
              </Link>
            </div>
            <div className="divide-y divide-border/65">
              {(creditsQuery.data ?? []).length === 0 ? (
                <p className="px-4 py-4 text-xs text-muted-foreground">
                  No leave balances allocated for {currentYear} yet.
                </p>
              ) : (
                (creditsQuery.data ?? []).map((credit) => (
                  <div
                    key={credit.id}
                    className="flex items-center justify-between gap-3 px-4 py-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-medium text-foreground">
                        {credit.leaveTypeName}
                      </p>
                      <p className="text-[11px] tabular-nums text-muted-foreground">
                        {credit.usedCredits} used · {credit.pendingCredits} pending ·{" "}
                        {credit.allocatedCredits} total
                      </p>
                    </div>
                    <span className="shrink-0 font-mono text-sm font-medium tabular-nums text-foreground">
                      {credit.availableCredits.toFixed(1)}
                    </span>
                  </div>
                ))
              )}
            </div>
          </section>

          <section className="rounded-2xl border border-border/80 bg-background">
            <div className="flex items-center justify-between border-b border-border/75 px-4 py-3">
              <div className="flex items-center gap-1.5">
                <CalendarDays className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
                <h2 className="text-[13px] font-medium text-foreground">Upcoming Holidays</h2>
              </div>
              <Link
                to="/portal/calendar"
                className="text-[11.5px] text-muted-foreground hover:text-foreground"
              >
                Calendar →
              </Link>
            </div>
            <div className="divide-y divide-border/65">
              {upcomingHolidays.length === 0 ? (
                <p className="px-4 py-4 text-xs text-muted-foreground">
                  No upcoming holidays tagged.
                </p>
              ) : (
                upcomingHolidays.map((h) => {
                  const style =
                    HOLIDAY_TYPE_STYLES[h.holidayType] ?? HOLIDAY_TYPE_STYLES.regular_holiday;
                  return (
                    <div key={h.id} className="flex items-start justify-between gap-2.5 px-4 py-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={cn("h-1.5 w-1.5 shrink-0 rounded-full", style?.dotColor)}
                          />
                          <p className="truncate text-xs font-medium text-foreground">{h.title}</p>
                        </div>
                        <p className="mt-0.5 text-[11px] tabular-nums text-muted-foreground">
                          {formatDateShort(h.dateFrom)}
                          {h.dateTo !== h.dateFrom ? ` – ${formatDateShort(h.dateTo)}` : ""}
                          {h.officeName ? ` · ${h.officeName}` : " · Nationwide"}
                        </p>
                      </div>
                      <Badge variant={style?.badgeVariant ?? "neutral"} className="shrink-0">
                        {HOLIDAY_TYPE_LABELS[h.holidayType] ?? h.holidayType}
                      </Badge>
                    </div>
                  );
                })
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
