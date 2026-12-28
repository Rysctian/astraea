import { describe, expect, it } from "vitest";
import { applicationListScopeSchema } from "./approvals.js";
import { listOvertimeApplicationsQuerySchema } from "./overtime.js";
import {
  createRoleSchema,
  isAdminAccess,
  isEmployeePortalAccess,
  roleGrantInputSchema,
} from "./rbac.js";

describe("RBAC shared schemas and portal access helpers", () => {
  it("enforces lowercase role code pattern and view prerequisite on write flags", () => {
    expect(
      createRoleSchema.safeParse({
        name: "HR Operations",
        code: "hr_ops",
        grants: [{ menuId: 1, canView: true, canCreate: true, canUpdate: true, canDelete: false }],
      }).success,
    ).toBe(true);

    expect(
      createRoleSchema.safeParse({
        name: "Invalid Code",
        code: "HR-Ops",
        grants: [],
      }).success,
    ).toBe(false);

    expect(
      roleGrantInputSchema.safeParse({
        menuId: 1,
        canView: false,
        canCreate: true,
        canUpdate: false,
        canDelete: false,
      }).success,
    ).toBe(false);
  });

  it("distinguishes admin, bootstrap null role, and employee portal roles", () => {
    // Admin role
    const adminAccess = {
      role: { id: 1, code: "admin", name: "Administrator" },
      permissions: {},
    };
    expect(isAdminAccess(adminAccess)).toBe(true);
    expect(isEmployeePortalAccess(adminAccess)).toBe(false);

    // HR manager via user_management grant
    const hrAccess = {
      role: { id: 2, code: "hr_manager", name: "HR Manager" },
      permissions: {
        user_management: { canView: true, canCreate: true, canUpdate: true, canDelete: false },
      },
    };
    expect(isAdminAccess(hrAccess)).toBe(true);
    expect(isEmployeePortalAccess(hrAccess)).toBe(false);

    // Fresh bootstrap self-registered user (role: null) stays on bootstrap workspace
    const bootstrapAccess = { role: null, permissions: {} };
    expect(isAdminAccess(bootstrapAccess)).toBe(false);
    expect(isEmployeePortalAccess(bootstrapAccess)).toBe(false);

    // Department lead without user_management / approver_setup enters Employee Portal
    const leadAccess = {
      role: { id: 3, code: "dept_lead", name: "Department Lead" },
      permissions: {
        overtime_applications: {
          canView: true,
          canCreate: true,
          canUpdate: true,
          canDelete: false,
        },
      },
    };
    expect(isAdminAccess(leadAccess)).toBe(false);
    expect(isEmployeePortalAccess(leadAccess)).toBe(true);

    // Regular employee enters Employee Portal
    const empAccess = {
      role: { id: 5, code: "employee", name: "Employee" },
      permissions: {
        leave_applications: {
          canView: true,
          canCreate: true,
          canUpdate: true,
          canDelete: false,
        },
      },
    };
    expect(isAdminAccess(empAccess)).toBe(false);
    expect(isEmployeePortalAccess(empAccess)).toBe(true);
  });

  it("defaults and validates application list scopes", () => {
    expect(applicationListScopeSchema.parse(undefined)).toBe("all");
    expect(listOvertimeApplicationsQuerySchema.parse({}).scope).toBe("all");
    expect(listOvertimeApplicationsQuerySchema.parse({ scope: "mine" }).scope).toBe("mine");
    expect(listOvertimeApplicationsQuerySchema.parse({ scope: "approvals" }).scope).toBe(
      "approvals",
    );
    expect(listOvertimeApplicationsQuerySchema.safeParse({ scope: "invalid" }).success).toBe(false);
  });
});
