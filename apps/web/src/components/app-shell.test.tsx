import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AppShell } from "./app-shell.js";

afterEach(cleanup);

vi.mock("@tanstack/react-router", () => ({
  Link: ({
    children,
    className,
    to,
    ...rest
  }: {
    children: ReactNode;
    className?: string;
    to?: string;
  }) => (
    <a href={to ?? "/"} className={className} {...rest}>
      {children}
    </a>
  ),
}));

const MOCK_USER = {
  id: "550e8400-e29b-41d4-a716-446655440000",
  employeeId: null,
  roleId: 1,
  name: "Admin Employee",
  email: "admin@astraea.local",
  createdAt: "2026-11-27T00:00:00.000Z",
  updatedAt: "2026-11-27T00:00:00.000Z",
};

describe("AppShell (Northstar Floating Shell + Sidebar)", () => {
  it("renders sentence-case sidebar groups, nav counts, meter card, breadcrumbs, and triggers sign out", async () => {
    const onSignOut = vi.fn();

    render(
      <AppShell
        user={MOCK_USER}
        onSignOut={onSignOut}
        isSigningOut={false}
        currentPath="/applications/overtime"
        pageTitle="Online Applications / Overtime Applications"
        navCounts={{ employees: 12, pendingApplications: 4 }}
        workspaceMeter={{
          label: "Pending queue",
          caption: "4 awaiting review",
          pct: 60,
        }}
      >
        <div>Workspace Content</div>
      </AppShell>,
    );

    expect(screen.getByText("Astraea HRIS")).toBeInTheDocument();
    expect(screen.getByText("People & access")).toBeInTheDocument();
    expect(screen.getByText("Time & operations")).toBeInTheDocument();
    expect(screen.getByText("Pending queue")).toBeInTheDocument();
    expect(screen.getByText("4 awaiting review")).toBeInTheDocument();
    expect(screen.getByText("Workspace Content")).toBeInTheDocument();
    expect(screen.getByText(/search or jump to/i)).toBeInTheDocument();
    expect(screen.getByRole("navigation", { name: /breadcrumb/i })).toBeInTheDocument();

    const menuTrigger = screen.getByRole("button", { name: /open user menu/i });
    fireEvent.pointerDown(menuTrigger, { button: 0, ctrlKey: false });
    fireEvent.click(await screen.findByRole("menuitem", { name: /sign out/i }));
    expect(onSignOut).toHaveBeenCalledTimes(1);
  });

  it("collapses into icon-rail mode and opens flyout submenu on click", async () => {
    render(
      <AppShell
        user={MOCK_USER}
        onSignOut={vi.fn()}
        isSigningOut={false}
        currentPath="/"
        pageTitle="Users"
      >
        <div>Workspace Content</div>
      </AppShell>,
    );

    const toggleButtons = screen.getAllByRole("button", { name: /toggle sidebar/i });
    fireEvent.click(toggleButtons[0] as HTMLElement);

    expect(screen.queryByText("Astraea HRIS")).not.toBeInTheDocument();
    const attendanceRailBtn = screen.getByRole("button", { name: "Attendance" });
    fireEvent.pointerDown(attendanceRailBtn, { button: 0, ctrlKey: false });
    expect(await screen.findByRole("menuitem", { name: /attendance & logs/i })).toBeInTheDocument();
  });
});
