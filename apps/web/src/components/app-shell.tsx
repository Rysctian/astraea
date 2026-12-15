import { Link } from "@tanstack/react-router";
import {
  AlarmClockPlus,
  BadgeCheck,
  Bell,
  BookOpen,
  Briefcase,
  Building2,
  CalendarCheck2,
  CalendarClock,
  CalendarDays,
  CalendarRange,
  ChevronRight,
  ChevronsUpDown,
  ClipboardCheck,
  Clock,
  Compass,
  FilePenLine,
  FileText,
  FolderKanban,
  GitBranch,
  Landmark,
  LogOut,
  type LucideIcon,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  UserCog,
  Wallet,
} from "lucide-react";
import { Fragment, type ReactNode, useState } from "react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { GradientAvatar } from "@/components/ui/kpi-strip";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
  sidebarMenuButtonClasses,
  useSidebar,
} from "@/components/ui/sidebar";
import type { ApiUser } from "@/lib/api";
import { cn } from "@/lib/utils";
import { useWorkspaceActions, WorkspaceActionsProvider } from "@/lib/workspace-actions";

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) {
    return "U";
  }
  if (parts.length === 1) {
    return (parts[0] ?? "U").slice(0, 2).toUpperCase();
  }
  return `${parts[0]?.[0] ?? ""}${parts[parts.length - 1]?.[0] ?? ""}`.toUpperCase();
}

type AppRoutePath =
  | "/"
  | "/employees"
  | "/organization"
  | "/setup/employee-info"
  | "/setup/employment"
  | "/setup/administrative"
  | "/attendance"
  | "/attendance/policies"
  | "/attendance/schedules"
  | "/attendance/cut-offs"
  | "/attendance/calendar"
  | "/applications/approver-setup"
  | "/applications/overtime"
  | "/applications/official-business"
  | "/applications/corrections"
  | "/applications/leave";

export interface AppShellNavCounts {
  employees?: number;
  users?: number;
  pendingApplications?: number;
  pendingOvertime?: number;
  pendingOb?: number;
  pendingCorrections?: number;
  pendingLeave?: number;
}

export interface AppShellMeter {
  label: string;
  caption: string;
  pct: number;
  to?: AppRoutePath;
}

interface NavChild {
  label: string;
  to: AppRoutePath;
  icon: LucideIcon;
  countKey?: keyof AppShellNavCounts;
}

interface NavItem {
  id: string;
  label: string;
  icon: LucideIcon;
  to?: AppRoutePath;
  matchPrefix?: string;
  badge?: string;
  countKey?: keyof AppShellNavCounts;
  children?: readonly NavChild[];
}

interface NavSection {
  id: string;
  label: string;
  items: readonly NavItem[];
}

const NAV_SECTIONS: readonly NavSection[] = [
  {
    id: "people",
    label: "People & access",
    items: [
      {
        id: "employee-201-mod",
        label: "Employee 201",
        icon: FolderKanban,
        to: "/employees",
        matchPrefix: "/employees",
        countKey: "employees",
      },
      {
        id: "user-management",
        label: "User Management",
        icon: ShieldCheck,
        to: "/",
        matchPrefix: "/",
        countKey: "users",
      },
    ],
  },
  {
    id: "operations",
    label: "Time & operations",
    items: [
      {
        id: "attendance",
        label: "Attendance",
        icon: Clock,
        matchPrefix: "/attendance",
        children: [
          { label: "Attendance & Logs", to: "/attendance", icon: Clock },
          { label: "Holiday Calendar", to: "/attendance/calendar", icon: CalendarDays },
          { label: "Attendance Policies", to: "/attendance/policies", icon: SlidersHorizontal },
          { label: "Schedule Management", to: "/attendance/schedules", icon: CalendarClock },
          { label: "Cut-Off Management", to: "/attendance/cut-offs", icon: CalendarRange },
        ],
      },
      {
        id: "online-applications",
        label: "Online Applications",
        icon: ClipboardCheck,
        matchPrefix: "/applications",
        countKey: "pendingApplications",
        children: [
          { label: "Approver Setup", to: "/applications/approver-setup", icon: GitBranch },
          {
            label: "Overtime Applications",
            to: "/applications/overtime",
            icon: AlarmClockPlus,
            countKey: "pendingOvertime",
          },
          {
            label: "Official Business / WFH",
            to: "/applications/official-business",
            icon: Briefcase,
            countKey: "pendingOb",
          },
          {
            label: "Attendance Corrections",
            to: "/applications/corrections",
            icon: FilePenLine,
            countKey: "pendingCorrections",
          },
          {
            label: "Leave Management",
            to: "/applications/leave",
            icon: CalendarCheck2,
            countKey: "pendingLeave",
          },
        ],
      },
    ],
  },
  {
    id: "organization",
    label: "Organization",
    items: [
      {
        id: "org-setup",
        label: "Organizational Setup",
        icon: Building2,
        to: "/organization",
        matchPrefix: "/organization",
      },
      {
        id: "ref-setup",
        label: "Reference Setup",
        icon: BookOpen,
        matchPrefix: "/setup",
        children: [
          { label: "Employee Information", to: "/setup/employee-info", icon: UserCog },
          { label: "Employment", to: "/setup/employment", icon: BadgeCheck },
          { label: "Administrative", to: "/setup/administrative", icon: Landmark },
        ],
      },
    ],
  },
  {
    id: "upcoming",
    label: "Upcoming",
    items: [
      {
        id: "payroll",
        label: "Payroll",
        icon: Wallet,
        badge: "Soon",
      },
      {
        id: "policies",
        label: "Policies",
        icon: FileText,
        badge: "Soon",
      },
    ],
  },
];

function getInitialExpandedIds(currentPath: string): string[] {
  if (currentPath.startsWith("/setup")) {
    return ["ref-setup"];
  }
  if (currentPath.startsWith("/attendance")) {
    return ["attendance"];
  }
  if (currentPath.startsWith("/applications")) {
    return ["online-applications"];
  }
  return [];
}

function isChildRouteActive(childPath: AppRoutePath, currentPath: string): boolean {
  if (childPath === "/" || childPath === "/attendance") {
    return currentPath === childPath;
  }
  return currentPath.startsWith(childPath);
}

function isModuleActive(mod: NavItem, currentPath: string): boolean {
  if (mod.matchPrefix === undefined) return false;
  return mod.matchPrefix === "/" ? currentPath === "/" : currentPath.startsWith(mod.matchPrefix);
}

function PageBreadcrumb({ title }: { title: string }) {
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

function AppShellInner({
  user,
  onSignOut,
  isSigningOut,
  currentPath,
  pageTitle,
  navCounts,
  workspaceMeter,
  children,
}: {
  user: ApiUser;
  onSignOut: () => void;
  isSigningOut: boolean;
  currentPath: string;
  pageTitle: string;
  navCounts?: AppShellNavCounts;
  workspaceMeter?: AppShellMeter;
  children: ReactNode;
}) {
  const { open, mobileOpen, setMobileOpen } = useSidebar();
  const { triggerSearchFocus } = useWorkspaceActions();
  const [expandedModules, setExpandedModules] = useState<string[]>(() =>
    getInitialExpandedIds(currentPath),
  );
  const initials = getInitials(user.name);
  const isCollapsed = !open && !mobileOpen;

  const toggleModule = (moduleId: string) => {
    setExpandedModules((prev) =>
      prev.includes(moduleId) ? prev.filter((id) => id !== moduleId) : [...prev, moduleId],
    );
  };

  return (
    <>
      <Sidebar>
        <SidebarHeader>
          <Link
            to="/"
            onClick={() => setMobileOpen(false)}
            title={isCollapsed ? "Astraea HRIS" : undefined}
            className={cn(
              "group flex min-w-0 items-center rounded-lg transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring/25",
              isCollapsed ? "justify-center p-1" : "gap-2 px-1.5 py-1 hover:bg-black/[0.035]",
            )}
          >
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground">
              <Compass className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
            {!isCollapsed ? (
              <span className="truncate text-[13.5px] font-medium tracking-tight text-foreground">
                Astraea HRIS
              </span>
            ) : null}
          </Link>
          {!isCollapsed ? <SidebarTrigger /> : null}
        </SidebarHeader>

        {/* Embedded sidebar search trigger (Northstar anatomy) */}
        <div className={cn("shrink-0 pt-1 pb-1.5", isCollapsed ? "px-2" : "px-2.5")}>
          {isCollapsed ? (
            <button
              type="button"
              onClick={triggerSearchFocus}
              aria-label="Search or jump to..."
              title="Search or jump to... (⌘K)"
              className="mx-auto flex h-8.5 w-8.5 cursor-pointer items-center justify-center rounded-lg border border-border/80 bg-background text-muted-foreground transition-colors hover:border-input hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/25"
            >
              <Search className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              onClick={triggerSearchFocus}
              className="flex h-8 w-full cursor-pointer items-center justify-between rounded-lg border border-border/80 bg-background px-2.5 text-xs text-muted-foreground transition-colors hover:border-input hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/25"
            >
              <span className="flex items-center gap-2 truncate">
                <Search
                  className="h-3.5 w-3.5 shrink-0 text-muted-foreground/80"
                  aria-hidden="true"
                />
                <span className="truncate">Search or jump to...</span>
              </span>
              <kbd className="rounded border border-border/80 bg-sidebar px-1 py-0.5 font-sans text-[10px] font-medium text-muted-foreground">
                ⌘K
              </kbd>
            </button>
          )}
        </div>

        <SidebarContent>
          {NAV_SECTIONS.map((section) => (
            <SidebarGroup key={section.id}>
              <SidebarGroupLabel>{section.label}</SidebarGroupLabel>
              <SidebarMenu>
                {section.items.map((mod) => {
                  const Icon = mod.icon;
                  const hasMultipleChildren = Boolean(mod.children && mod.children.length > 1);
                  const singleTarget =
                    mod.to ??
                    (mod.children && mod.children.length === 1 ? mod.children[0]?.to : undefined);
                  const isActive = isModuleActive(mod, currentPath);
                  const isExpanded =
                    hasMultipleChildren && !isCollapsed && expandedModules.includes(mod.id);
                  const modCount = mod.countKey && navCounts ? navCounts[mod.countKey] : undefined;

                  if (hasMultipleChildren && mod.children) {
                    if (isCollapsed) {
                      return (
                        <SidebarMenuItem key={mod.id}>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <SidebarMenuButton
                                isActive={isActive}
                                collapsed
                                aria-label={mod.label}
                                title={mod.label}
                              >
                                <Icon
                                  className={cn(
                                    "h-4 w-4 shrink-0 transition-colors duration-150",
                                    isActive
                                      ? "text-foreground"
                                      : "text-muted-foreground group-hover:text-foreground",
                                  )}
                                  aria-hidden="true"
                                />
                              </SidebarMenuButton>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent
                              side="right"
                              align="start"
                              sideOffset={10}
                              className="w-56"
                            >
                              <DropdownMenuLabel className="flex items-center gap-2 text-foreground">
                                <Icon
                                  className="h-3.5 w-3.5 text-muted-foreground"
                                  aria-hidden="true"
                                />
                                <span>{mod.label}</span>
                              </DropdownMenuLabel>
                              <DropdownMenuSeparator />
                              {mod.children.map((child) => {
                                const ChildIcon = child.icon;
                                const childActive = isChildRouteActive(child.to, currentPath);
                                const childCount =
                                  child.countKey && navCounts
                                    ? navCounts[child.countKey]
                                    : undefined;
                                return (
                                  <DropdownMenuItem key={child.to} asChild>
                                    <Link
                                      to={child.to}
                                      className={cn(
                                        "flex w-full items-center justify-between gap-2",
                                        childActive && "bg-muted font-medium text-foreground",
                                      )}
                                    >
                                      <span className="flex min-w-0 items-center gap-2">
                                        <ChildIcon
                                          className={cn(
                                            "h-3.5 w-3.5 shrink-0",
                                            childActive
                                              ? "text-foreground"
                                              : "text-muted-foreground",
                                          )}
                                          aria-hidden="true"
                                        />
                                        <span className="truncate">{child.label}</span>
                                      </span>
                                      {childCount !== undefined && childCount > 0 ? (
                                        <span className="text-[11px] tabular-nums text-muted-foreground">
                                          {childCount}
                                        </span>
                                      ) : null}
                                    </Link>
                                  </DropdownMenuItem>
                                );
                              })}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </SidebarMenuItem>
                      );
                    }

                    return (
                      <SidebarMenuItem key={mod.id}>
                        <SidebarMenuButton
                          isActive={isActive && !isExpanded}
                          aria-expanded={isExpanded}
                          onClick={() => toggleModule(mod.id)}
                          className={cn(isActive && isExpanded && "font-medium text-foreground")}
                        >
                          <Icon
                            className={cn(
                              "h-3.5 w-3.5 shrink-0 transition-colors duration-150",
                              isActive
                                ? "text-foreground"
                                : "text-muted-foreground group-hover:text-foreground",
                            )}
                            aria-hidden="true"
                          />
                          <span className="flex-1 truncate">{mod.label}</span>
                          {modCount !== undefined && modCount > 0 ? (
                            <span className="text-[11px] font-normal tabular-nums text-muted-foreground">
                              {modCount}
                            </span>
                          ) : null}
                          <ChevronRight
                            className={cn(
                              "h-3.5 w-3.5 shrink-0 text-muted-foreground/60 transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
                              isExpanded && "rotate-90 text-foreground",
                            )}
                            aria-hidden="true"
                          />
                        </SidebarMenuButton>

                        <div
                          className={cn(
                            "grid transition-[grid-template-rows,opacity] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
                            isExpanded
                              ? "grid-rows-[1fr] opacity-100"
                              : "grid-rows-[0fr] opacity-0",
                          )}
                        >
                          <div className="overflow-hidden">
                            <ul className="ml-4 mt-0.5 flex flex-col gap-0.5 border-l border-sidebar-border/80 pl-2 pb-1">
                              {mod.children.map((child) => {
                                const ChildIcon = child.icon;
                                const childActive = isChildRouteActive(child.to, currentPath);
                                const childCount =
                                  child.countKey && navCounts
                                    ? navCounts[child.countKey]
                                    : undefined;
                                return (
                                  <li key={child.to} className="list-none">
                                    <Link
                                      to={child.to}
                                      onClick={() => setMobileOpen(false)}
                                      tabIndex={isExpanded ? 0 : -1}
                                      className={cn(
                                        "group/child flex h-7.5 w-full items-center gap-2 rounded-lg px-2 text-left text-[12px] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring/25 motion-reduce:transition-none",
                                        childActive
                                          ? "bg-sidebar-accent font-medium text-sidebar-accent-foreground"
                                          : "text-muted-foreground hover:bg-black/[0.035] hover:text-foreground dark:hover:bg-white/[0.05]",
                                      )}
                                    >
                                      {/* <ChildIcon
                                        className={cn(
                                          "h-3.5 w-3.5 shrink-0 transition-colors duration-150",
                                          childActive
                                            ? "text-foreground"
                                            : "text-muted-foreground/75 group-hover/child:text-foreground",
                                        )}
                                        aria-hidden="true"
                                      /> */}
                                      <span className="flex-1 truncate">{child.label}</span>
                                      {childCount !== undefined && childCount > 0 ? (
                                        <span className="text-[11px] tabular-nums text-muted-foreground">
                                          {childCount}
                                        </span>
                                      ) : null}
                                    </Link>
                                  </li>
                                );
                              })}
                            </ul>
                          </div>
                        </div>
                      </SidebarMenuItem>
                    );
                  }

                  if (singleTarget) {
                    return (
                      <SidebarMenuItem key={mod.id}>
                        <Link
                          to={singleTarget}
                          onClick={() => setMobileOpen(false)}
                          data-active={isActive}
                          aria-label={isCollapsed ? mod.label : undefined}
                          title={isCollapsed ? mod.label : undefined}
                          className={sidebarMenuButtonClasses(isActive, false, isCollapsed)}
                        >
                          <Icon
                            className={cn(
                              "h-3.5 w-3.5 shrink-0 transition-colors duration-150",
                              isActive
                                ? "text-foreground"
                                : "text-muted-foreground group-hover:text-foreground",
                            )}
                            aria-hidden="true"
                          />
                          {!isCollapsed ? (
                            <>
                              <span className="flex-1 truncate">{mod.label}</span>
                              {modCount !== undefined && modCount > 0 ? (
                                <span className="text-[11px] font-normal tabular-nums text-muted-foreground">
                                  {modCount}
                                </span>
                              ) : null}
                            </>
                          ) : null}
                        </Link>
                      </SidebarMenuItem>
                    );
                  }

                  return (
                    <SidebarMenuItem key={mod.id}>
                      <div
                        aria-disabled="true"
                        title={isCollapsed ? `${mod.label} (Coming soon)` : undefined}
                        className={sidebarMenuButtonClasses(false, true, isCollapsed)}
                      >
                        <Icon className="h-3.5 w-3.5 shrink-0 opacity-50" aria-hidden="true" />
                        {!isCollapsed ? (
                          <>
                            <span className="flex-1 truncate">{mod.label}</span>
                            {mod.badge ? (
                              <span className="text-[10.5px] font-normal text-muted-foreground/70">
                                {mod.badge}
                              </span>
                            ) : null}
                          </>
                        ) : null}
                      </div>
                    </SidebarMenuItem>
                  );
                })}
              </SidebarMenu>
            </SidebarGroup>
          ))}
        </SidebarContent>

        <SidebarFooter>
          {/* Optional Northstar usage / workspace meter card */}
          {!isCollapsed && workspaceMeter ? (
            workspaceMeter.to ? (
              <Link
                to={workspaceMeter.to}
                onClick={() => setMobileOpen(false)}
                className="block rounded-xl border border-border/80 bg-background px-3 py-2.5 transition-colors hover:border-input"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[12px] font-medium text-foreground">
                    {workspaceMeter.label}
                  </span>
                  <ChevronRight className="h-3 w-3 text-muted-foreground/70" aria-hidden="true" />
                </div>
                <p className="mt-0.5 text-[11px] tabular-nums text-muted-foreground">
                  {workspaceMeter.caption}
                </p>
                <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-primary transition-all duration-300"
                    style={{ width: `${Math.max(4, Math.min(100, workspaceMeter.pct))}%` }}
                  />
                </div>
              </Link>
            ) : (
              <div className="rounded-xl border border-border/80 bg-background px-3 py-2.5">
                <span className="text-[12px] font-medium text-foreground">
                  {workspaceMeter.label}
                </span>
                <p className="mt-0.5 text-[11px] tabular-nums text-muted-foreground">
                  {workspaceMeter.caption}
                </p>
                <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-primary transition-all duration-300"
                    style={{ width: `${Math.max(4, Math.min(100, workspaceMeter.pct))}%` }}
                  />
                </div>
              </div>
            )
          ) : null}

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              {isCollapsed ? (
                <button
                  type="button"
                  aria-label="Account options"
                  title={`${user.name} (${user.email})`}
                  className="mx-auto flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg transition-colors hover:bg-black/[0.04] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring/25"
                >
                  <GradientAvatar seed={user.email} initials={initials} size="sm" />
                </button>
              ) : (
                <button
                  type="button"
                  aria-label="Account options"
                  className="group flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left transition-colors duration-150 hover:bg-black/[0.04] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring/25 dark:hover:bg-white/[0.05]"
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
                    className="h-3.5 w-3.5 shrink-0 text-muted-foreground/65 transition-colors group-hover:text-foreground"
                    aria-hidden="true"
                  />
                </button>
              )}
            </DropdownMenuTrigger>
            <DropdownMenuContent
              side={isCollapsed ? "right" : "top"}
              align={isCollapsed ? "end" : "center"}
              sideOffset={8}
              className="w-56"
            >
              <div className="flex items-center gap-2.5 px-2 py-2">
                <GradientAvatar seed={user.email} initials={initials} size="md" />
                <div className="min-w-0 leading-tight">
                  <p className="truncate text-xs font-medium text-foreground">{user.name}</p>
                  <p className="truncate text-[11px] text-muted-foreground">{user.email}</p>
                </div>
              </div>
              <DropdownMenuSeparator />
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
        </SidebarFooter>
      </Sidebar>

      <SidebarInset>
        <header className="sticky top-0 z-30 flex h-13 shrink-0 items-center justify-between gap-3 border-b border-border/75 bg-background/95 px-5 backdrop-blur-xs">
          <div className="flex min-w-0 items-center gap-2.5">
            {!open ? (
              <>
                <SidebarTrigger />
                <span className="h-4 w-px bg-border/80" aria-hidden="true" />
              </>
            ) : (
              <SidebarTrigger className="md:hidden" />
            )}
            <PageBreadcrumb title={pageTitle} />
          </div>

          <div className="flex items-center gap-2">
            {/* <Button
              type="button"
              size="sm"
              className="h-8 gap-1.5 rounded-lg px-3 text-xs font-medium"
              onClick={triggerCreate}
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>New</span>
            </Button> */}

            <button
              type="button"
              aria-label="Notifications"
              className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-border/80 bg-background text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/25"
            >
              <Bell className="h-3.5 w-3.5" aria-hidden="true" />
            </button>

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
      </SidebarInset>
    </>
  );
}

export function AppShell({
  user,
  onSignOut,
  isSigningOut,
  currentPath = "/",
  pageTitle = "Users",
  navCounts,
  workspaceMeter,
  children,
}: {
  user: ApiUser;
  onSignOut: () => void;
  isSigningOut: boolean;
  currentPath?: string;
  pageTitle?: string;
  navCounts?: AppShellNavCounts;
  workspaceMeter?: AppShellMeter;
  children: ReactNode;
}) {
  return (
    <WorkspaceActionsProvider>
      <SidebarProvider>
        <AppShellInner
          user={user}
          onSignOut={onSignOut}
          isSigningOut={isSigningOut}
          currentPath={currentPath}
          pageTitle={pageTitle}
          navCounts={navCounts}
          workspaceMeter={workspaceMeter}
        >
          {children}
        </AppShellInner>
      </SidebarProvider>
    </WorkspaceActionsProvider>
  );
}
