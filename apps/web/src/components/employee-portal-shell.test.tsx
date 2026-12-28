import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { EmployeePortalShell } from "./employee-portal-shell.js";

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
    <a href={to ?? "/portal"} className={className} {...rest}>
      {children}
    </a>
  ),
}));

const PORTAL_USER = {
  id: "550e8400-e29b-41d4-a716-446655440002",
  employeeId: "EMP-20260003",
  roleId: 3,
  name: "Paolo Soriano",
  email: "paolo.soriano@astraea.ph",
  createdAt: "2026-11-27T00:00:00.000Z",
  updatedAt: "2026-11-27T00:00:00.000Z",
};

describe("EmployeePortalShell", () => {
  it("renders self-service links, collapsible Manage Request parent nav with approver sub-routes, and signs out", async () => {
    const onSignOut = vi.fn();

    render(
      <EmployeePortalShell
        user={PORTAL_USER}
        profileSummary={{
          employeeId: "EMP-20260003",
          position: "Engineering Manager",
          department: "Engineering",
        }}
        counts={{
          myPendingLeave: 1,
          manageTotal: 3,
          manageOvertime: 2,
          manageLeave: 1,
          leaveAvailableDays: 12.5,
          leaveAllocatedDays: 15,
        }}
        currentPath="/portal"
        pageTitle="Overview"
        onSignOut={onSignOut}
        isSigningOut={false}
      >
        <div>Portal Content</div>
      </EmployeePortalShell>,
    );

    expect(screen.getByText("Astraea Portal")).toBeInTheDocument();
    expect(screen.getByText("Self-Service")).toBeInTheDocument();
    expect(screen.getByText("EMP-20260003")).toBeInTheDocument();
    expect(screen.getByText("My Information")).toBeInTheDocument();
    expect(screen.getByText("My Attendance")).toBeInTheDocument();
    expect(screen.getByText("Manage Request")).toBeInTheDocument();
    expect(screen.getByText("3 awaiting your approval")).toBeInTheDocument();
    expect(screen.getByText("12.5 days remaining")).toBeInTheDocument();

    // Children under Manage Request are auto-expanded when manageTotal > 0
    expect(screen.getByRole("link", { name: /overtime applications/i })).toHaveAttribute(
      "href",
      "/portal/manage-requests/overtime",
    );
    const obLinks = screen.getAllByRole("link", { name: /official business \/ wfh/i });
    expect(
      obLinks.some((el) => el.getAttribute("href") === "/portal/applications/official-business"),
    ).toBe(true);
    expect(
      obLinks.some((el) => el.getAttribute("href") === "/portal/manage-requests/official-business"),
    ).toBe(true);
    expect(screen.getByRole("link", { name: /attendance corrections/i })).toHaveAttribute(
      "href",
      "/portal/manage-requests/corrections",
    );
    expect(screen.getByRole("link", { name: /leave applications/i })).toHaveAttribute(
      "href",
      "/portal/manage-requests/leave",
    );

    // Toggle Manage Request collapses its sub-links
    fireEvent.click(screen.getByRole("button", { name: /manage request/i }));
    expect(screen.queryByRole("link", { name: /attendance corrections/i })).not.toBeInTheDocument();

    // Sign out from top menu
    const menuTrigger = screen.getByRole("button", { name: /open user menu/i });
    fireEvent.pointerDown(menuTrigger, { button: 0, ctrlKey: false });
    fireEvent.click(await screen.findByRole("menuitem", { name: /sign out/i }));
    expect(onSignOut).toHaveBeenCalledTimes(1);
  });
});
