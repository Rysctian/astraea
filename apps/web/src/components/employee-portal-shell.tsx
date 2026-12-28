import { Link } from "@tanstack/react-router";
import {
  AlarmClockPlus,
  ArrowRight,
  Briefcase,
  CalendarCheck2,
  CalendarDays,
  ChevronRight,
  ChevronsUpDown,
  ClipboardCheck,
  Clock,
  Compass,
  FilePenLine,
  Home,
  LogOut,
  type LucideIcon,
  Menu,
  Plus,
  UserRound,
  X,
} from "lucide-react";
import { Fragment, type ReactNode, useState } from "react";
import { ThemeToggle } from "@/components/theme-toggle";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { GradientAvatar } from "@/components/ui/kpi-strip";
import type { ApiUser } from "@/lib/api";
import { cn } from "@/lib/utils";
import { WorkspaceActionsProvider } from "@/lib/workspace-actions";

export type PortalRoutePath =
  | "/portal"
  | "/portal/profile"
  | "/portal/attendance"
  | "/portal/calendar"
  | "/portal/applications/leave"
  | "/portal/applications/overtime"
  | "/portal/applications/official-business"
  | "/portal/applications/corrections"
  | "/portal/manage-requests/overtime"
  | "/portal/manage-requests/official-business"
  | "/portal/manage-requests/corrections"
  | "/portal/manage-requests/leave";

export interface EmployeePortalCounts {
  myPendingOvertime?: number;
  myPendingOb?: number;
  myPendingCorrections?: number;
  myPendingLeave?: number;
  manageTotal?: number;
  manageOvertime?: number;
  manageOb?: number;
  manageCorrections?: number;
  manageLeave?: number;
  leaveAvailableDays?: number;
  leaveAllocatedDays?: number;
}

export interface EmployeePortalProfileSummary {
  employeeId: string;
  position: string | null;
  department: string | null;
}

interface PortalNavItem {
  label: string;
  to: PortalRoutePath;
  icon: LucideIcon;
  countKey?: keyof EmployeePortalCounts;
}

const WORKSPACE_LINKS: readonly PortalNavItem[] = [
  { label: "Overview", to: "/portal", icon: Home },
  { label: "My Information", to: "/portal/profile", icon: UserRound },
  { label: "My Attendance", to: "/portal/attendance", icon: Clock },
  { label: "Holiday Calendar", to: "/portal/calendar", icon: CalendarDays },
];

const MY_APPLICATIONS_LINKS: readonly PortalNavItem[] = [
  {
    label: "Leave Requests",
    to: "/portal/applications/leave",
    icon: CalendarCheck2,
    countKey: "myPendingLeave",
  },
  {
    label: "Overtime",
    to: "/portal/applications/overtime",
    icon: AlarmClockPlus,
    countKey: "myPendingOvertime",
  },
  {
    label: "Official Business / WFH",
    to: "/portal/applications/official-business",
    icon: Briefcase,
    countKey: "myPendingOb",
  },
  {
    label: "Time Corrections",
    to: "/portal/applications/corrections",
    icon: FilePenLine,
    countKey: "myPendingCorrections",
  },
];

const MANAGE_REQUEST_CHILDREN: readonly PortalNavItem[] = [
  {
    label: "Overtime Applications",
    to: "/portal/manage-requests/overtime",
    icon: AlarmClockPlus,
    countKey: "manageOvertime",
  },
  {
    label: "Official Business / WFH",
    to: "/portal/manage-requests/official-business",
    icon: Briefcase,
    countKey: "manageOb",
  },
  {
    label: "Attendance Corrections",
    to: "/portal/manage-requests/corrections",
    icon: FilePenLine,
    countKey: "manageCorrections",
  },
  {
    label: "Leave Applications",
    to: "/portal/manage-requests/leave",
    icon: CalendarCheck2,
    countKey: "manageLeave",
  },
];

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "U";
  if (parts.length === 1) return (parts[0] ?? "U").slice(0, 2).toUpperCase();
  return `${parts[0]?.[0] ?? ""}${parts[parts.length - 1]?.[0] ?? ""}`.toUpperCase();
}

function isPortalLinkActive(to: PortalRoutePath, currentPath: string): boolean {
  if (to === "/portal") {
    return currentPath === "/" || currentPath === "/portal" || currentPath === "/portal/";
  }
  return currentPath.startsWith(to);
}

function resolveFirstPendingManageRoute(counts?: EmployeePortalCounts): PortalRoutePath {
  if ((counts?.manageLeave ?? 0) > 0) return "/portal/manage-requests/leave";
  if ((counts?.manageOvertime ?? 0) > 0) return "/portal/manage-requests/overtime";
  if ((counts?.manageOb ?? 0) > 0) return "/portal/manage-requests/official-business";
  if ((counts?.manageCorrections ?? 0) > 0) return "/portal/manage-requests/corrections";
  return "/portal/manage-requests/overtime";
}

function PortalBreadcrumb({ title }: { title: string }) {
  const segments = title
    .split(" / ")
    .map((s) => s.trim())
    .filter(Boolean);

  if (segments.length <= 1) {
    return (
      <span className="truncate text-[13.5px] font-medium tracking-tight text-foreground">
        {title}
      </span>
    );
  }

  return (
    <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1.5 text-[13px]">
      {segments.map((segment, index) => {
        const isLast = index === segments.length - 1;
        return (
          <Fragment key={segment}>
            {index > 0 ? (
              <ChevronRight
                className="h-3.5 w-3.5 shrink-0 text-muted-foreground/55"
                aria-hidden="true"
              />
            ) : null}
            <span
              className={cn(
                "truncate",
                isLast
                  ? "font-medium tracking-tight text-foreground"
                  : "font-normal text-muted-foreground",
              )}
            >
              {segment}
            </span>
          </Fragment>
        );
      })}
    </nav>
  );
}

export function EmployeePortalShell({
  user,
  profileSummary,
  counts,
  onSignOut,
  isSigningOut,
  currentPath = "/portal",
  pageTitle = "Overview",
  children,
}: {
  user: ApiUser;
  profileSummary?: EmployeePortalProfileSummary | null;
  counts?: EmployeePortalCounts;
  onSignOut: () => void;
  isSigningOut: boolean;
  currentPath?: string;
  pageTitle?: string;
  children: ReactNode;
}) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [manageOverride, setManageOverride] = useState<boolean | null>(null);

  const manageTotal = counts?.manageTotal ?? 0;
  const isManageRoute = currentPath.startsWith("/portal/manage-requests");
  const isManageExpanded = manageOverride ?? (isManageRoute || manageTotal > 0);
  const initials = getInitials(user.name);
  const empIdLabel = profileSummary?.employeeId ?? user.employeeId ?? "No 201 ID";
  const roleSubtitle =
    [profileSummary?.position, profileSummary?.department].filter(Boolean).join(" · ") ||
    "Employee Self-Service";

  const availableLeave = counts?.leaveAvailableDays;
  const allocatedLeave = counts?.leaveAllocatedDays;
  const leavePct =
    availableLeave !== undefined && allocatedLeave && allocatedLeave > 0
      ? Math.min(100, Math.max(4, Math.round((availableLeave / allocatedLeave) * 100)))
      : 100;

  const firstPendingManageRoute = resolveFirstPendingManageRoute(counts);

  return (
    <WorkspaceActionsProvider>
      <div className="flex min-h-svh w-full bg-sidebar text-foreground">
        {/* Mobile Backdrop */}
        <button
          type="button"
          aria-label="Close portal menu"
          tabIndex={mobileOpen ? 0 : -1}
          onClick={() => setMobileOpen(false)}
          className={cn(
            "fixed inset-0 z-40 bg-black/30 backdrop-blur-[1px] transition-opacity duration-200 md:hidden",
            mobileOpen ? "pointer-events-auto opacity-100" : "pointer-events-none opacity-0",
          )}
        />

        {/* Dedicated Employee Self-Service Portal Rail */}
        <aside
          className={cn(
            "fixed inset-y-0 left-0 z-50 flex w-[256px] shrink-0 flex-col bg-sidebar text-sidebar-foreground transition-transform duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] md:sticky md:top-0 md:z-auto md:h-svh md:translate-x-0",
            mobileOpen
              ? "translate-x-0 border-r border-sidebar-border shadow-xl md:border-r-0 md:shadow-none"
              : "-translate-x-full md:translate-x-0",
          )}
        >
          {/* Portal Brand Header */}
          <div className="flex h-12 shrink-0 items-center justify-between gap-2 px-3.5 pt-1">
            <Link
              to="/portal"
              onClick={() => setMobileOpen(false)}
              className="flex min-w-0 items-center gap-2 rounded-lg px-1 py-1 transition-colors hover:bg-black/[0.035] dark:hover:bg-white/[0.06]"
            >
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground">
                <Compass className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
              <span className="truncate text-[13.5px] font-medium tracking-tight text-foreground">
                Astraea Portal
              </span>
            </Link>
            <span className="hidden rounded-md border border-border/80 bg-background px-1.5 py-0.5 text-[10px] font-normal text-muted-foreground md:inline-block">
              Self-Service
            </span>
            <button
              type="button"
              aria-label="Close navigation"
              onClick={() => setMobileOpen(false)}
              className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-muted-foreground hover:bg-muted md:hidden"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          {/* Employee Identity Card */}
          <div className="px-3 pt-1 pb-2">
            <div className="rounded-2xl border border-border/80 bg-background p-3 shadow-2xs">
              <div className="flex items-center gap-2.5">
                <GradientAvatar
                  seed={user.employeeId ?? user.email}
                  initials={initials}
                  size="sm"
                />
                <div className="min-w-0 flex-1 leading-tight">
                  <p className="truncate text-xs font-medium text-foreground">{user.name}</p>
                  <p className="mt-0.5 truncate text-[11px] font-normal text-muted-foreground">
                    {roleSubtitle}
                  </p>
                </div>
              </div>
              <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-border/60 pt-2">
                <span className="rounded-md bg-muted/75 px-1.5 py-0.5 font-mono text-[10.5px] font-normal text-foreground">
                  {empIdLabel}
                </span>
                <Link
                  to="/portal/profile"
                  onClick={() => setMobileOpen(false)}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-muted-foreground transition-colors hover:text-foreground"
                >
                  <span>My 201 details</span>
                  <ArrowRight className="h-3 w-3" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </div>

          {/* Scrollable Portal Navigation */}
          <div className="sidebar-scroll flex flex-1 flex-col gap-4 overflow-y-auto px-3 py-1.5">
            {/* Group 1: My Workspace */}
            <div>
              <p className="mb-1 px-2 text-[11px] font-normal text-muted-foreground">
                My workspace
              </p>
              <ul className="space-y-0.5">
                {WORKSPACE_LINKS.map((item) => {
                  const Icon = item.icon;
                  const active = isPortalLinkActive(item.to, currentPath);
                  return (
                    <li key={item.to}>
                      <Link
                        to={item.to}
                        onClick={() => setMobileOpen(false)}
                        className={cn(
                          "group flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[12.5px] transition-colors",
                          active
                            ? "bg-black/[0.06] font-medium text-foreground dark:bg-white/[0.08]"
                            : "font-normal text-muted-foreground hover:bg-black/[0.035] dark:hover:bg-white/[0.06] hover:text-foreground",
                        )}
                      >
                        <Icon
                          className={cn(
                            "h-3.5 w-3.5 shrink-0",
                            active
                              ? "text-foreground"
                              : "text-muted-foreground group-hover:text-foreground",
                          )}
                          aria-hidden="true"
                        />
                        <span className="truncate">{item.label}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>

            {/* Group 2: My Applications */}
            <div>
              <p className="mb-1 px-2 text-[11px] font-normal text-muted-foreground">
                My applications
              </p>
              <ul className="space-y-0.5">
                {MY_APPLICATIONS_LINKS.map((item) => {
                  const Icon = item.icon;
                  const active = isPortalLinkActive(item.to, currentPath);
                  const countVal = item.countKey && counts ? counts[item.countKey] : undefined;
                  return (
                    <li key={item.to}>
                      <Link
                        to={item.to}
                        onClick={() => setMobileOpen(false)}
                        className={cn(
                          "group flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-[12.5px] transition-colors",
                          active
                            ? "bg-black/[0.06] font-medium text-foreground dark:bg-white/[0.08]"
                            : "font-normal text-muted-foreground hover:bg-black/[0.035] dark:hover:bg-white/[0.06] hover:text-foreground",
                        )}
                      >
                        <span className="flex min-w-0 items-center gap-2.5">
                          <Icon
                            className={cn(
                              "h-3.5 w-3.5 shrink-0",
                              active
                                ? "text-foreground"
                                : "text-muted-foreground group-hover:text-foreground",
                            )}
                            aria-hidden="true"
                          />
                          <span className="truncate">{item.label}</span>
                        </span>
                        {countVal !== undefined && countVal > 0 ? (
                          <span className="shrink-0 tabular-nums text-[11px] font-normal text-muted-foreground">
                            {countVal}
                          </span>
                        ) : null}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>

            {/* Group 3: Team Approvals — Collapsible "Manage Request" Parent Nav */}
            <div>
              <p className="mb-1 px-2 text-[11px] font-normal text-muted-foreground">
                Team approvals
              </p>
              <div>
                <button
                  type="button"
                  aria-expanded={isManageExpanded}
                  onClick={() => setManageOverride(!isManageExpanded)}
                  className={cn(
                    "group flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-[12.5px] transition-colors",
                    isManageRoute
                      ? "bg-black/[0.05] font-medium text-foreground dark:bg-white/[0.07]"
                      : "font-medium text-foreground/90 hover:bg-black/[0.035] dark:hover:bg-white/[0.06]",
                  )}
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    <ClipboardCheck
                      className="h-3.5 w-3.5 shrink-0 text-foreground"
                      aria-hidden="true"
                    />
                    <span className="truncate">Manage Request</span>
                  </span>
                  <span className="flex shrink-0 items-center gap-1.5">
                    {manageTotal > 0 ? (
                      <span className="rounded-full bg-primary px-1.5 py-0.2 text-[10.5px] font-medium tabular-nums text-primary-foreground">
                        {manageTotal}
                      </span>
                    ) : null}
                    <ChevronRight
                      className={cn(
                        "h-3.5 w-3.5 text-muted-foreground transition-transform duration-200",
                        isManageExpanded && "rotate-90 text-foreground",
                      )}
                      aria-hidden="true"
                    />
                  </span>
                </button>

                {isManageExpanded ? (
                  <ul className="mt-1 ml-4 space-y-0.5 border-l border-sidebar-border pl-2">
                    {MANAGE_REQUEST_CHILDREN.map((child) => {
                      const ChildIcon = child.icon;
                      const active = isPortalLinkActive(child.to, currentPath);
                      const countVal =
                        child.countKey && counts ? counts[child.countKey] : undefined;
                      return (
                        <li key={child.to}>
                          <Link
                            to={child.to}
                            onClick={() => setMobileOpen(false)}
                            className={cn(
                              "group flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-[12px] transition-colors",
                              active
                                ? "bg-black/[0.06] font-medium text-foreground dark:bg-white/[0.08]"
                                : "font-normal text-muted-foreground hover:bg-black/[0.035] dark:hover:bg-white/[0.06] hover:text-foreground",
                            )}
                          >
                            <span className="flex min-w-0 items-center gap-2">
                              <ChildIcon
                                className={cn(
                                  "h-3.5 w-3.5 shrink-0",
                                  active
                                    ? "text-foreground"
                                    : "text-muted-foreground group-hover:text-foreground",
                                )}
                                aria-hidden="true"
                              />
                              <span className="truncate">{child.label}</span>
                            </span>
                            {countVal !== undefined && countVal > 0 ? (
                              <span className="shrink-0 tabular-nums text-[11px] font-normal text-foreground">
                                {countVal}
                              </span>
                            ) : null}
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                ) : null}
              </div>
            </div>
          </div>

          {/* Portal Rail Footer: Leave Balance Meter + User Menu */}
          <div className="shrink-0 space-y-2 border-t border-sidebar-border/80 p-3">
            {availableLeave !== undefined ? (
              <Link
                to="/portal/applications/leave"
                onClick={() => setMobileOpen(false)}
                className="block rounded-xl border border-border/80 bg-background px-3 py-2.5 transition-colors hover:border-input"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[12px] font-medium text-foreground">Available leave</span>
                  <ChevronRight className="h-3 w-3 text-muted-foreground/70" aria-hidden="true" />
                </div>
                <p className="mt-0.5 text-[11px] tabular-nums text-muted-foreground">
                  {availableLeave.toFixed(1)} days remaining
                </p>
                <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-primary transition-all duration-300"
                    style={{ width: `${leavePct}%` }}
                  />
                </div>
              </Link>
            ) : null}

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  aria-label="Account options"
                  className="group flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-black/[0.04] dark:hover:bg-white/[0.06]"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <GradientAvatar seed={user.email} initials={initials} size="sm" />
                    <div className="min-w-0 leading-tight">
                      <p className="truncate text-[12px] font-medium text-foreground">
                        {user.name}
                      </p>
                      <p className="truncate text-[11px] text-muted-foreground">{user.email}</p>
                    </div>
                  </div>
                  <ChevronsUpDown
                    className="h-3.5 w-3.5 shrink-0 text-muted-foreground/65 group-hover:text-foreground"
                    aria-hidden="true"
                  />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent side="top" align="center" sideOffset={8} className="w-56">
                <div className="px-2.5 py-2">
                  <p className="truncate text-xs font-medium text-foreground">{user.name}</p>
                  <p className="truncate text-[11px] text-muted-foreground">{user.email}</p>
                </div>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <Link to="/portal/profile">
                    <UserRound aria-hidden="true" />
                    <span>My Information</span>
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem
                  variant="destructive"
                  disabled={isSigningOut}
                  onSelect={() => onSignOut()}
                >
                  <LogOut aria-hidden="true" />
                  <span>Sign out</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </aside>

        {/* Northstar Floating Inset Canvas */}
        <div className="flex min-w-0 flex-1 flex-col p-2 pl-2 md:pl-0">
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-border/80 bg-background shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
            <header className="sticky top-0 z-30 flex h-13 shrink-0 items-center justify-between gap-3 border-b border-border/75 bg-background/95 px-5 backdrop-blur-xs">
              <div className="flex min-w-0 items-center gap-2.5">
                <button
                  type="button"
                  aria-label="Open portal navigation"
                  onClick={() => setMobileOpen(true)}
                  className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-border/80 bg-background text-muted-foreground hover:bg-muted/60 hover:text-foreground md:hidden"
                >
                  <Menu className="h-4 w-4" aria-hidden="true" />
                </button>
                <PortalBreadcrumb title={pageTitle} />
              </div>

              <div className="flex items-center gap-2">
                {manageTotal > 0 ? (
                  <Link
                    to={firstPendingManageRoute}
                    className="hidden items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-[11.5px] font-medium text-amber-800 transition-colors hover:bg-amber-500/15 sm:inline-flex dark:text-amber-300"
                  >
                    <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                    <span>{manageTotal} awaiting your approval</span>
                  </Link>
                ) : null}

                <ThemeToggle />

                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button
                      type="button"
                      className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg bg-primary px-3 text-xs font-medium text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/25"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>File Request</span>
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-56">
                    <DropdownMenuLabel>New online application</DropdownMenuLabel>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem asChild>
                      <Link to="/portal/applications/leave">
                        <CalendarCheck2 aria-hidden="true" />
                        <span>Leave Request</span>
                      </Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem asChild>
                      <Link to="/portal/applications/overtime">
                        <AlarmClockPlus aria-hidden="true" />
                        <span>Overtime Application</span>
                      </Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem asChild>
                      <Link to="/portal/applications/official-business">
                        <Briefcase aria-hidden="true" />
                        <span>Official Business / WFH</span>
                      </Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem asChild>
                      <Link to="/portal/applications/corrections">
                        <FilePenLine aria-hidden="true" />
                        <span>Time Correction</span>
                      </Link>
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>

                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button
                      type="button"
                      aria-label="Open user menu"
                      className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/25"
                    >
                      <GradientAvatar seed={user.email} initials={initials} size="sm" />
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-56">
                    <DropdownMenuLabel>Signed in as</DropdownMenuLabel>
                    <div className="px-2.5 pb-2">
                      <p className="truncate text-xs font-medium text-foreground">{user.name}</p>
                      <p className="truncate text-[11px] text-muted-foreground">{user.email}</p>
                    </div>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem asChild>
                      <Link to="/portal/profile">
                        <UserRound aria-hidden="true" />
                        <span>My Information</span>
                      </Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      variant="destructive"
                      disabled={isSigningOut}
                      onSelect={() => onSignOut()}
                    >
                      <LogOut aria-hidden="true" />
                      <span>Sign out</span>
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </header>

            <main className="flex min-h-0 flex-1 flex-col bg-background">{children}</main>
          </div>
        </div>
      </div>
    </WorkspaceActionsProvider>
  );
}
