import { randomBytes, scrypt } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { promisify } from "node:util";
import { and, eq, inArray, sql } from "drizzle-orm";
import { createDb } from "./client.js";
import {
  applicationApprovals,
  approverSetups,
  attendancePolicies,
  correctionApplicationDetails,
  correctionApplications,
  cutOffPeriods,
  cutOffs,
  departments,
  divisions,
  employeeIdSequences,
  employeeLeaveCreditLogs,
  employeeLeaveCredits,
  employeeLogs,
  employeeSchedules,
  employees,
  holidays,
  holidayTemplates,
  leaveApplicationDetails,
  leaveApplications,
  leavePolicies,
  leaveTypes,
  menus,
  offices,
  officialBusinessApplicationDetails,
  officialBusinessApplications,
  overtimeApplicationDetails,
  overtimeApplications,
  positions,
  reportsItems,
  roleMenuAccess,
  roles,
  scheduleDetails,
  schedules,
  sections,
  setupReferenceItems,
  users,
} from "./schema/index.js";

const scryptAsync = promisify(scrypt);
const KEY_LENGTH = 64;
const DEMO_PASSWORD = "Password123!";

async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString("hex");
  const derived = (await scryptAsync(password, salt, KEY_LENGTH)) as Buffer;
  return `scrypt$${salt}$${derived.toString("hex")}`;
}

function loadEnv() {
  for (const envPath of [
    path.resolve(process.cwd(), ".env"),
    path.resolve(process.cwd(), "../../.env"),
    path.resolve(import.meta.dirname, "../../../.env"),
  ]) {
    if (fs.existsSync(envPath)) {
      try {
        process.loadEnvFile?.(envPath);
        return;
      } catch {
        // ignore
      }
    }
  }
}

const BASELINE_MENUS = [
  {
    code: "employee_201",
    title: "Employee 201",
    path: "/employees",
    parentCode: null,
    sortOrder: 10,
  },
  {
    code: "organizational_setup",
    title: "Organizational Setup",
    path: "/organization",
    parentCode: null,
    sortOrder: 20,
  },
  {
    code: "reference_setup",
    title: "Reference Setup",
    path: null,
    parentCode: null,
    sortOrder: 30,
  },
  {
    code: "ref_employee_info",
    title: "Employee Information",
    path: "/setup/employee-info",
    parentCode: "reference_setup",
    sortOrder: 31,
  },
  {
    code: "ref_employment",
    title: "Employment",
    path: "/setup/employment",
    parentCode: "reference_setup",
    sortOrder: 32,
  },
  {
    code: "ref_administrative",
    title: "Administrative",
    path: "/setup/administrative",
    parentCode: "reference_setup",
    sortOrder: 33,
  },
  { code: "user_management", title: "User Management", path: "/", parentCode: null, sortOrder: 40 },
  { code: "attendance", title: "Attendance", path: null, parentCode: null, sortOrder: 50 },
  {
    code: "attendance_logs",
    title: "Attendance & Logs",
    path: "/attendance",
    parentCode: "attendance",
    sortOrder: 50,
  },
  {
    code: "attendance_policies",
    title: "Attendance Policies",
    path: "/attendance/policies",
    parentCode: "attendance",
    sortOrder: 51,
  },
  {
    code: "schedule_management",
    title: "Schedule Management",
    path: "/attendance/schedules",
    parentCode: "attendance",
    sortOrder: 52,
  },
  {
    code: "cut_off_management",
    title: "Cut-Off Management",
    path: "/attendance/cut-offs",
    parentCode: "attendance",
    sortOrder: 53,
  },
  {
    code: "holiday_calendar",
    title: "Holiday Calendar",
    path: "/attendance/calendar",
    parentCode: "attendance",
    sortOrder: 54,
  },
  {
    code: "online_applications",
    title: "Online Applications",
    path: null,
    parentCode: null,
    sortOrder: 60,
  },
  {
    code: "approver_setup",
    title: "Approver Setup",
    path: "/applications/approver-setup",
    parentCode: "online_applications",
    sortOrder: 61,
  },
  {
    code: "overtime_applications",
    title: "Overtime Applications",
    path: "/applications/overtime",
    parentCode: "online_applications",
    sortOrder: 62,
  },
  {
    code: "official_business_applications",
    title: "Official Business / WFH",
    path: "/applications/official-business",
    parentCode: "online_applications",
    sortOrder: 63,
  },
  {
    code: "correction_applications",
    title: "Attendance Corrections",
    path: "/applications/corrections",
    parentCode: "online_applications",
    sortOrder: 64,
  },
  {
    code: "leave_applications",
    title: "Leave Management",
    path: "/applications/leave",
    parentCode: "online_applications",
    sortOrder: 65,
  },
] as const;

async function main() {
  loadEnv();
  const databaseUrl = process.env.DATABASE_URL ?? "";
  if (!databaseUrl) {
    throw new Error("DATABASE_URL is not set. Ensure .env exists at the repository root.");
  }

  const { db, client } = createDb(databaseUrl);

  try {
    console.log("Seeding Astraea HRIS sample dataset...\n");

    // -------------------------------------------------------------------------
    // 1. RBAC: Roles, Menus & Grants
    // -------------------------------------------------------------------------
    await db
      .insert(roles)
      .values([
        { code: "admin", name: "Administrator" },
        { code: "hr_manager", name: "HR Manager" },
        { code: "dept_lead", name: "Department Lead" },
        { code: "payroll_specialist", name: "Payroll Specialist" },
        { code: "employee", name: "Employee" },
      ])
      .onConflictDoNothing({ target: roles.code });

    const roleRows = await db.select().from(roles);
    const roleByCode = new Map(roleRows.map((r) => [r.code, r]));

    // Seed parent menus first, then children
    for (const item of BASELINE_MENUS.filter((m) => m.parentCode === null)) {
      await db
        .insert(menus)
        .values({
          code: item.code,
          title: item.title,
          path: item.path,
          parentId: null,
          sortOrder: item.sortOrder,
          isActive: true,
        })
        .onConflictDoNothing({ target: menus.code });
    }
    const parentMenuRows = await db.select().from(menus);
    const menuByCode = new Map(parentMenuRows.map((m) => [m.code, m]));

    for (const item of BASELINE_MENUS.filter((m) => m.parentCode !== null)) {
      const parentId = item.parentCode ? (menuByCode.get(item.parentCode)?.id ?? null) : null;
      await db
        .insert(menus)
        .values({
          code: item.code,
          title: item.title,
          path: item.path,
          parentId,
          sortOrder: item.sortOrder,
          isActive: true,
        })
        .onConflictDoNothing({ target: menus.code });
    }
    const allMenus = await db.select().from(menus);
    const leafMenus = allMenus.filter((m) => m.path !== null);

    const adminRole = roleByCode.get("admin");
    const hrRole = roleByCode.get("hr_manager");
    const leadRole = roleByCode.get("dept_lead");
    const payrollRole = roleByCode.get("payroll_specialist");
    const empRole = roleByCode.get("employee");

    const employeeSelfMenus = new Set([
      "attendance_logs",
      "holiday_calendar",
      "overtime_applications",
      "official_business_applications",
      "correction_applications",
      "leave_applications",
    ]);
    const leadMenus = new Set([...employeeSelfMenus, "employee_201", "schedule_management"]);
    const payrollMenus = new Set([
      ...employeeSelfMenus,
      "employee_201",
      "attendance_policies",
      "schedule_management",
      "cut_off_management",
    ]);

    for (const menu of leafMenus) {
      if (adminRole) {
        await db
          .insert(roleMenuAccess)
          .values({
            roleId: adminRole.id,
            menuId: menu.id,
            canView: true,
            canCreate: true,
            canUpdate: true,
            canDelete: true,
          })
          .onConflictDoNothing();
      }
      if (hrRole) {
        await db
          .insert(roleMenuAccess)
          .values({
            roleId: hrRole.id,
            menuId: menu.id,
            canView: true,
            canCreate: true,
            canUpdate: true,
            canDelete: menu.code !== "user_management",
          })
          .onConflictDoNothing();
      }
      if (leadRole && leadMenus.has(menu.code)) {
        const canCreate = employeeSelfMenus.has(menu.code) || menu.code === "schedule_management";
        const canUpdate =
          menu.code === "schedule_management" ||
          menu.code === "overtime_applications" ||
          menu.code === "official_business_applications" ||
          menu.code === "correction_applications" ||
          menu.code === "leave_applications";
        await db
          .insert(roleMenuAccess)
          .values({
            roleId: leadRole.id,
            menuId: menu.id,
            canView: true,
            canCreate,
            canUpdate,
            canDelete: false,
          })
          .onConflictDoUpdate({
            target: [roleMenuAccess.roleId, roleMenuAccess.menuId],
            set: {
              canView: true,
              canCreate,
              canUpdate,
              canDelete: false,
            },
          });
      }
      if (payrollRole && payrollMenus.has(menu.code)) {
        await db
          .insert(roleMenuAccess)
          .values({
            roleId: payrollRole.id,
            menuId: menu.id,
            canView: true,
            canCreate: menu.code === "cut_off_management" || employeeSelfMenus.has(menu.code),
            canUpdate: menu.code === "cut_off_management" || employeeSelfMenus.has(menu.code),
            canDelete: false,
          })
          .onConflictDoNothing();
      }
      if (empRole && employeeSelfMenus.has(menu.code)) {
        const isAppMenu =
          menu.code === "overtime_applications" ||
          menu.code === "official_business_applications" ||
          menu.code === "correction_applications" ||
          menu.code === "leave_applications";
        await db
          .insert(roleMenuAccess)
          .values({
            roleId: empRole.id,
            menuId: menu.id,
            canView: true,
            canCreate: isAppMenu,
            canUpdate: isAppMenu,
            canDelete: false,
          })
          .onConflictDoUpdate({
            target: [roleMenuAccess.roleId, roleMenuAccess.menuId],
            set: {
              canView: true,
              canCreate: isAppMenu,
              canUpdate: isAppMenu,
              canDelete: false,
            },
          });
      }
    }

    if (leadRole) {
      const removedLeadMenus = allMenus.filter(
        (m) => m.code === "approver_setup" || m.code === "user_management",
      );
      if (removedLeadMenus.length > 0) {
        await db.delete(roleMenuAccess).where(
          and(
            eq(roleMenuAccess.roleId, leadRole.id),
            inArray(
              roleMenuAccess.menuId,
              removedLeadMenus.map((m) => m.id),
            ),
          ),
        );
      }
    }

    // -------------------------------------------------------------------------
    // 2. Reference Setup Catalogs
    // -------------------------------------------------------------------------
    const baseRefItems: Array<{
      group: string;
      category: string;
      code: string;
      name: string;
      description?: string;
      sortOrder: number;
      isDefault?: boolean;
    }> = [
      // Employee Information
      {
        group: "employee_information",
        category: "gender",
        code: "MALE",
        name: "Male",
        sortOrder: 1,
      },
      {
        group: "employee_information",
        category: "gender",
        code: "FEMALE",
        name: "Female",
        sortOrder: 2,
      },
      {
        group: "employee_information",
        category: "gender",
        code: "NON_BINARY",
        name: "Non-binary",
        sortOrder: 3,
      },
      {
        group: "employee_information",
        category: "civil_status",
        code: "SINGLE",
        name: "Single",
        sortOrder: 1,
        isDefault: true,
      },
      {
        group: "employee_information",
        category: "civil_status",
        code: "MARRIED",
        name: "Married",
        sortOrder: 2,
      },
      {
        group: "employee_information",
        category: "civil_status",
        code: "WIDOWED",
        name: "Widowed",
        sortOrder: 3,
      },
      {
        group: "employee_information",
        category: "blood_type",
        code: "O_POS",
        name: "O+",
        sortOrder: 1,
      },
      {
        group: "employee_information",
        category: "blood_type",
        code: "A_POS",
        name: "A+",
        sortOrder: 2,
      },
      {
        group: "employee_information",
        category: "blood_type",
        code: "B_POS",
        name: "B+",
        sortOrder: 3,
      },
      {
        group: "employee_information",
        category: "blood_type",
        code: "AB_POS",
        name: "AB+",
        sortOrder: 4,
      },
      {
        group: "employee_information",
        category: "country",
        code: "PH",
        name: "Philippines",
        sortOrder: 1,
        isDefault: true,
      },
      {
        group: "employee_information",
        category: "country",
        code: "SG",
        name: "Singapore",
        sortOrder: 2,
      },
      {
        group: "employee_information",
        category: "nationality",
        code: "FILIPINO",
        name: "Filipino",
        sortOrder: 1,
        isDefault: true,
      },
      {
        group: "employee_information",
        category: "citizenship",
        code: "FILIPINO",
        name: "Filipino",
        sortOrder: 1,
        isDefault: true,
      },
      {
        group: "employee_information",
        category: "religion",
        code: "ROMAN_CATHOLIC",
        name: "Roman Catholic",
        sortOrder: 1,
      },
      {
        group: "employee_information",
        category: "religion",
        code: "CHRISTIAN",
        name: "Christian",
        sortOrder: 2,
      },
      {
        group: "employee_information",
        category: "religion",
        code: "ISLAM",
        name: "Islam",
        sortOrder: 3,
      },
      {
        group: "employee_information",
        category: "educational_attainment",
        code: "BACHELORS",
        name: "Bachelor's Degree",
        sortOrder: 1,
        isDefault: true,
      },
      {
        group: "employee_information",
        category: "educational_attainment",
        code: "MASTERS",
        name: "Master's Degree",
        sortOrder: 2,
      },
      {
        group: "employee_information",
        category: "relationship_type",
        code: "SPOUSE",
        name: "Spouse",
        sortOrder: 1,
      },
      {
        group: "employee_information",
        category: "relationship_type",
        code: "PARENT",
        name: "Parent",
        sortOrder: 2,
      },
      {
        group: "employee_information",
        category: "relationship_type",
        code: "SIBLING",
        name: "Sibling",
        sortOrder: 3,
      },
      {
        group: "employee_information",
        category: "language",
        code: "ENGLISH",
        name: "English",
        sortOrder: 1,
      },
      {
        group: "employee_information",
        category: "language",
        code: "FILIPINO",
        name: "Filipino",
        sortOrder: 2,
      },
      {
        group: "employee_information",
        category: "language",
        code: "CEBUANO",
        name: "Cebuano",
        sortOrder: 3,
      },
      {
        group: "employee_information",
        category: "disability_type",
        code: "NONE",
        name: "None",
        sortOrder: 1,
        isDefault: true,
      },

      // Employment
      {
        group: "employment",
        category: "employment_type",
        code: "EMPLOYEE",
        name: "Employee",
        sortOrder: 1,
        isDefault: true,
      },
      {
        group: "employment",
        category: "employment_type",
        code: "ADMIN",
        name: "Administrator",
        sortOrder: 2,
      },
      {
        group: "employment",
        category: "employment_status",
        code: "ACTIVE",
        name: "Active",
        sortOrder: 1,
        isDefault: true,
      },
      {
        group: "employment",
        category: "employment_status",
        code: "PROBATIONARY",
        name: "Probationary",
        sortOrder: 2,
      },
      {
        group: "employment",
        category: "employment_status",
        code: "ON_LEAVE",
        name: "On Leave",
        sortOrder: 3,
      },
      {
        group: "employment",
        category: "employment_status",
        code: "RESIGNED",
        name: "Resigned",
        sortOrder: 4,
      },
      {
        group: "employment",
        category: "employee_category",
        code: "RANK_AND_FILE",
        name: "Rank & File",
        sortOrder: 1,
        isDefault: true,
      },
      {
        group: "employment",
        category: "employee_category",
        code: "SUPERVISORY",
        name: "Supervisory",
        sortOrder: 2,
      },
      {
        group: "employment",
        category: "employee_category",
        code: "MANAGERIAL",
        name: "Managerial",
        sortOrder: 3,
      },
      {
        group: "employment",
        category: "appointment_type",
        code: "PERMANENT",
        name: "Permanent",
        sortOrder: 1,
        isDefault: true,
      },
      {
        group: "employment",
        category: "appointment_type",
        code: "CONTRACTUAL",
        name: "Contractual",
        sortOrder: 2,
      },
      {
        group: "employment",
        category: "appointment_type",
        code: "PROJECT_BASED",
        name: "Project-Based",
        sortOrder: 3,
      },
      {
        group: "employment",
        category: "employment_classification",
        code: "FULL_TIME",
        name: "Full-Time",
        sortOrder: 1,
        isDefault: true,
      },
      {
        group: "employment",
        category: "employment_classification",
        code: "PART_TIME",
        name: "Part-Time",
        sortOrder: 2,
      },
      {
        group: "employment",
        category: "work_arrangement",
        code: "HYBRID",
        name: "Hybrid",
        sortOrder: 1,
        isDefault: true,
      },
      {
        group: "employment",
        category: "work_arrangement",
        code: "ONSITE",
        name: "Onsite",
        sortOrder: 2,
      },
      {
        group: "employment",
        category: "work_arrangement",
        code: "REMOTE",
        name: "Remote",
        sortOrder: 3,
      },
      {
        group: "employment",
        category: "separation_type",
        code: "VOLUNTARY",
        name: "Voluntary Separation",
        sortOrder: 1,
      },
      {
        group: "employment",
        category: "separation_type",
        code: "INVOLUNTARY",
        name: "Involuntary Separation",
        sortOrder: 2,
      },

      // Administrative
      {
        group: "administrative",
        category: "document_type",
        code: "NBI_CLEARANCE",
        name: "NBI Clearance",
        description: "Pre-employment national clearance",
        sortOrder: 1,
      },
      {
        group: "administrative",
        category: "document_type",
        code: "BIR_2316",
        name: "BIR Form 2316",
        description: "Annual income tax certificate",
        sortOrder: 2,
      },
      {
        group: "administrative",
        category: "document_type",
        code: "MEDICAL_CERT",
        name: "Medical Certificate",
        description: "Fit-to-work or sick leave proof",
        sortOrder: 3,
      },
      {
        group: "administrative",
        category: "disciplinary_action_type",
        code: "VERBAL_COACHING",
        name: "Verbal Coaching",
        sortOrder: 1,
      },
      {
        group: "administrative",
        category: "disciplinary_action_type",
        code: "WRITTEN_WARNING",
        name: "Written Warning",
        sortOrder: 2,
      },
      {
        group: "administrative",
        category: "training_category",
        code: "TECHNICAL",
        name: "Technical Upskilling",
        sortOrder: 1,
      },
      {
        group: "administrative",
        category: "training_category",
        code: "LEADERSHIP",
        name: "Leadership & Management",
        sortOrder: 2,
      },
      {
        group: "administrative",
        category: "training_category",
        code: "COMPLIANCE",
        name: "Data Privacy & Compliance",
        sortOrder: 3,
      },
      {
        group: "administrative",
        category: "award_recognition_type",
        code: "QUARTERLY_STAR",
        name: "Quarterly Star Performer",
        sortOrder: 1,
      },
      {
        group: "administrative",
        category: "award_recognition_type",
        code: "LOYALTY_AWARD",
        name: "Service Loyalty Award",
        sortOrder: 2,
      },
      {
        group: "administrative",
        category: "employee_requirement_type",
        code: "PEM_EXAM",
        name: "Pre-Employment Medical Exam",
        sortOrder: 1,
      },
      {
        group: "administrative",
        category: "employee_requirement_type",
        code: "GOV_IDS",
        name: "Statutory IDs (TIN/SSS/PHIC/HDMF)",
        sortOrder: 2,
      },
    ];

    await db
      .insert(setupReferenceItems)
      .values(
        baseRefItems.map((item) => ({
          ...item,
          isDefault: item.isDefault ?? false,
          isActive: true,
        })),
      )
      .onConflictDoNothing({
        target: [setupReferenceItems.category, setupReferenceItems.code],
      });

    // Cascading child reference items
    const refRows = await db.select().from(setupReferenceItems);
    const refId = (cat: string, code: string) =>
      refRows.find((r) => r.category === cat && r.code === code)?.id ?? null;

    await db
      .insert(setupReferenceItems)
      .values([
        {
          group: "employee_information",
          category: "degree_course",
          code: "BSCS",
          name: "BS Computer Science",
          parentId: refId("educational_attainment", "BACHELORS"),
          sortOrder: 1,
          isActive: true,
        },
        {
          group: "employee_information",
          category: "degree_course",
          code: "BSIT",
          name: "BS Information Technology",
          parentId: refId("educational_attainment", "BACHELORS"),
          sortOrder: 2,
          isActive: true,
        },
        {
          group: "employee_information",
          category: "degree_course",
          code: "BSBA_HRDM",
          name: "BSBA Human Resource Development",
          parentId: refId("educational_attainment", "BACHELORS"),
          sortOrder: 3,
          isActive: true,
        },
        {
          group: "employee_information",
          category: "degree_course",
          code: "BSA",
          name: "BS Accountancy",
          parentId: refId("educational_attainment", "BACHELORS"),
          sortOrder: 4,
          isActive: true,
        },
        {
          group: "employee_information",
          category: "degree_course",
          code: "MBA",
          name: "Master of Business Administration",
          parentId: refId("educational_attainment", "MASTERS"),
          sortOrder: 5,
          isActive: true,
        },
        {
          group: "employment",
          category: "separation_reason",
          code: "CAREER_GROWTH",
          name: "Career Growth / Better Opportunity",
          parentId: refId("separation_type", "VOLUNTARY"),
          sortOrder: 1,
          isActive: true,
        },
        {
          group: "employment",
          category: "separation_reason",
          code: "RELOCATION",
          name: "Relocation",
          parentId: refId("separation_type", "VOLUNTARY"),
          sortOrder: 2,
          isActive: true,
        },
      ])
      .onConflictDoNothing({
        target: [setupReferenceItems.category, setupReferenceItems.code],
      });

    // -------------------------------------------------------------------------
    // 3. Organizational Setup (Offices -> Departments -> Divisions -> Sections -> Positions)
    // -------------------------------------------------------------------------
    await db
      .insert(offices)
      .values([
        {
          code: "HQ-MNL",
          name: "Makati Head Office",
          shortName: "Makati HQ",
          type: "office",
          description: "Corporate headquarters and executive operations in Ayala Ave, Makati.",
          sortOrder: 1,
        },
        {
          code: "BGC-LAB",
          name: "BGC Engineering Studio",
          shortName: "BGC Studio",
          type: "office",
          description: "Product engineering, design, and cloud platform hub in Taguig.",
          sortOrder: 2,
        },
        {
          code: "CEB-HUB",
          name: "Cebu Delivery Center",
          shortName: "Cebu Hub",
          type: "branch",
          description: "Regional support, QA, and client operations center in Cebu IT Park.",
          sortOrder: 3,
        },
      ])
      .onConflictDoNothing({ target: offices.code });

    const officeRows = await db.select().from(offices);
    const officeId = (code: string) => officeRows.find((o) => o.code === code)?.id ?? null;

    await db
      .insert(departments)
      .values([
        {
          code: "ENG",
          name: "Engineering",
          shortName: "Eng",
          officeId: officeId("BGC-LAB"),
          description: "Software architecture, platform services, and product engineering.",
          sortOrder: 1,
        },
        {
          code: "PEOPLE",
          name: "People & Culture",
          shortName: "People",
          officeId: officeId("HQ-MNL"),
          description: "Talent acquisition, HR operations, employee relations, and compliance.",
          sortOrder: 2,
        },
        {
          code: "FIN",
          name: "Finance & Payroll",
          shortName: "Finance",
          officeId: officeId("HQ-MNL"),
          description: "Compensation, payroll disbursement, statutory filings, and treasury.",
          sortOrder: 3,
        },
        {
          code: "DESIGN",
          name: "Product Design",
          shortName: "Design",
          officeId: officeId("BGC-LAB"),
          description: "Design systems, UX research, and product interface craft.",
          sortOrder: 4,
        },
        {
          code: "OPS",
          name: "Client Operations",
          shortName: "Ops",
          officeId: officeId("CEB-HUB"),
          description: "Enterprise onboarding, technical support, and service delivery.",
          sortOrder: 5,
        },
      ])
      .onConflictDoNothing({ target: departments.code });

    const deptRows = await db.select().from(departments);
    const deptId = (code: string) => deptRows.find((d) => d.code === code)?.id ?? null;

    await db
      .insert(divisions)
      .values([
        {
          code: "ENG-PLAT",
          name: "Core Platform",
          shortName: "Platform",
          departmentId: deptId("ENG"),
          sortOrder: 1,
        },
        {
          code: "ENG-PROD",
          name: "Product Engineering",
          shortName: "Product Eng",
          departmentId: deptId("ENG"),
          sortOrder: 2,
        },
        {
          code: "PPL-OPS",
          name: "HR Operations",
          shortName: "HR Ops",
          departmentId: deptId("PEOPLE"),
          sortOrder: 3,
        },
        {
          code: "FIN-PAY",
          name: "Payroll & Benefits",
          shortName: "Payroll",
          departmentId: deptId("FIN"),
          sortOrder: 4,
        },
        {
          code: "OPS-SUP",
          name: "Enterprise Support",
          shortName: "Support",
          departmentId: deptId("OPS"),
          sortOrder: 5,
        },
      ])
      .onConflictDoNothing({ target: divisions.code });

    const divRows = await db.select().from(divisions);
    const divId = (code: string) => divRows.find((d) => d.code === code)?.id ?? null;

    await db
      .insert(sections)
      .values([
        {
          code: "SEC-BE",
          name: "Backend Systems",
          shortName: "Backend",
          divisionId: divId("ENG-PLAT"),
          departmentId: deptId("ENG"),
          sortOrder: 1,
        },
        {
          code: "SEC-FE",
          name: "Web Experience",
          shortName: "Frontend",
          divisionId: divId("ENG-PROD"),
          departmentId: deptId("ENG"),
          sortOrder: 2,
        },
        {
          code: "SEC-QA",
          name: "Quality Assurance",
          shortName: "QA",
          divisionId: divId("ENG-PROD"),
          departmentId: deptId("ENG"),
          sortOrder: 3,
        },
        {
          code: "SEC-HRIS",
          name: "People Systems",
          shortName: "HRIS",
          divisionId: divId("PPL-OPS"),
          departmentId: deptId("PEOPLE"),
          sortOrder: 4,
        },
        {
          code: "SEC-PAY",
          name: "Payroll Processing",
          shortName: "Payroll",
          divisionId: divId("FIN-PAY"),
          departmentId: deptId("FIN"),
          sortOrder: 5,
        },
      ])
      .onConflictDoNothing({ target: sections.code });

    const secRows = await db.select().from(sections);
    const secId = (code: string) => secRows.find((s) => s.code === code)?.id ?? null;

    await db
      .insert(positions)
      .values([
        {
          code: "POS-VP-ENG",
          title: "VP of Engineering",
          departmentId: deptId("ENG"),
          salaryGrade: "SG-24",
          jobLevel: "Executive",
          sortOrder: 1,
        },
        {
          code: "POS-HR-DIR",
          title: "HR Director",
          departmentId: deptId("PEOPLE"),
          divisionId: divId("PPL-OPS"),
          salaryGrade: "SG-23",
          jobLevel: "Managerial",
          sortOrder: 2,
        },
        {
          code: "POS-ENG-MGR",
          title: "Engineering Manager",
          departmentId: deptId("ENG"),
          divisionId: divId("ENG-PROD"),
          salaryGrade: "SG-21",
          jobLevel: "Managerial",
          sortOrder: 3,
        },
        {
          code: "POS-STAFF-ENG",
          title: "Staff Software Engineer",
          departmentId: deptId("ENG"),
          divisionId: divId("ENG-PLAT"),
          sectionId: secId("SEC-BE"),
          salaryGrade: "SG-20",
          jobLevel: "Senior",
          sortOrder: 4,
        },
        {
          code: "POS-SR-FE",
          title: "Senior Frontend Engineer",
          departmentId: deptId("ENG"),
          divisionId: divId("ENG-PROD"),
          sectionId: secId("SEC-FE"),
          salaryGrade: "SG-18",
          jobLevel: "Senior",
          sortOrder: 5,
        },
        {
          code: "POS-QA-LEAD",
          title: "QA Automation Lead",
          departmentId: deptId("ENG"),
          divisionId: divId("ENG-PROD"),
          sectionId: secId("SEC-QA"),
          salaryGrade: "SG-17",
          jobLevel: "Supervisory",
          sortOrder: 6,
        },
        {
          code: "POS-HR-SPEC",
          title: "HR Operations Specialist",
          departmentId: deptId("PEOPLE"),
          divisionId: divId("PPL-OPS"),
          sectionId: secId("SEC-HRIS"),
          salaryGrade: "SG-15",
          jobLevel: "Mid-Level",
          sortOrder: 7,
        },
        {
          code: "POS-PAY-SPEC",
          title: "Senior Payroll Specialist",
          departmentId: deptId("FIN"),
          divisionId: divId("FIN-PAY"),
          sectionId: secId("SEC-PAY"),
          salaryGrade: "SG-17",
          jobLevel: "Senior",
          sortOrder: 8,
        },
        {
          code: "POS-PROD-DES",
          title: "Lead Product Designer",
          departmentId: deptId("DESIGN"),
          salaryGrade: "SG-19",
          jobLevel: "Senior",
          sortOrder: 9,
        },
        {
          code: "POS-OPS-LEAD",
          title: "Client Operations Lead",
          departmentId: deptId("OPS"),
          divisionId: divId("OPS-SUP"),
          salaryGrade: "SG-18",
          jobLevel: "Supervisory",
          sortOrder: 10,
        },
      ])
      .onConflictDoNothing({ target: positions.code });

    const posRows = await db.select().from(positions);
    const posId = (code: string) => posRows.find((p) => p.code === code)?.id ?? null;

    // -------------------------------------------------------------------------
    // 4. Employees (201 Directory) & Linked User Accounts
    // -------------------------------------------------------------------------
    const seedEmployees = [
      {
        employeeId: "EMP-20260001",
        type: "admin",
        roleCode: "admin",
        office: "Makati Head Office",
        department: "Engineering",
        division: "Core Platform",
        section: "Backend Systems",
        position: "VP of Engineering",
        reportsToEmployeeId: null,
        firstName: "Marco",
        middleName: "Dela Cruz",
        lastName: "Villanueva",
        gender: "MALE",
        civilStatus: "MARRIED",
        bloodType: "O_POS",
        birthDate: "1986-04-12",
        birthPlace: "Makati City",
        educationalAttainment: "MASTERS",
        degreeCourse: "MBA",
        languages: ["English", "Filipino"],
        workEmail: "marco.villanueva@astraea.ph",
        personalEmail: "marco.villanueva@gmail.com",
        mobileNo: "+63 917 510 2201",
        currentAddress: "Salcedo Village, Makati City",
        emergencyContactName: "Elena Villanueva",
        emergencyContactRelationship: "SPOUSE",
        emergencyContactNo: "+63 917 510 2299",
        employmentStatus: "ACTIVE",
        employeeCategory: "MANAGERIAL",
        appointmentType: "PERMANENT",
        employmentClassification: "FULL_TIME",
        workArrangement: "HYBRID",
        dateHired: "2021-02-01",
        regularizationDate: "2021-08-01",
        tinNo: "241-889-120-000",
        sssNo: "34-8129401-2",
        philhealthNo: "02-050198231-4",
        pagibigNo: "1210-4482-9910",
      },
      {
        employeeId: "EMP-20260002",
        type: "employee",
        roleCode: "hr_manager",
        office: "Makati Head Office",
        department: "People & Culture",
        division: "HR Operations",
        section: "People Systems",
        position: "HR Director",
        reportsToEmployeeId: "EMP-20260001",
        firstName: "Camille",
        middleName: "Santos",
        lastName: "Mendoza",
        gender: "FEMALE",
        civilStatus: "MARRIED",
        bloodType: "A_POS",
        birthDate: "1988-09-23",
        birthPlace: "Quezon City",
        educationalAttainment: "BACHELORS",
        degreeCourse: "BSBA_HRDM",
        languages: ["English", "Filipino"],
        workEmail: "camille.mendoza@astraea.ph",
        personalEmail: "camille.mendoza@gmail.com",
        mobileNo: "+63 917 512 3402",
        currentAddress: "Ortigas Center, Pasig City",
        emergencyContactName: "Rafael Mendoza",
        emergencyContactRelationship: "SPOUSE",
        emergencyContactNo: "+63 917 512 3490",
        employmentStatus: "ACTIVE",
        employeeCategory: "MANAGERIAL",
        appointmentType: "PERMANENT",
        employmentClassification: "FULL_TIME",
        workArrangement: "HYBRID",
        dateHired: "2021-06-15",
        regularizationDate: "2021-12-15",
        tinNo: "258-441-902-000",
        sssNo: "34-9012334-1",
        philhealthNo: "02-061224811-2",
        pagibigNo: "1211-8834-2104",
      },
      {
        employeeId: "EMP-20260003",
        type: "employee",
        roleCode: "dept_lead",
        office: "BGC Engineering Studio",
        department: "Engineering",
        division: "Product Engineering",
        section: "Web Experience",
        position: "Engineering Manager",
        reportsToEmployeeId: "EMP-20260001",
        firstName: "Paolo",
        middleName: "Reyes",
        lastName: "Soriano",
        gender: "MALE",
        civilStatus: "SINGLE",
        bloodType: "B_POS",
        birthDate: "1991-01-19",
        birthPlace: "Manila",
        educationalAttainment: "BACHELORS",
        degreeCourse: "BSCS",
        languages: ["English", "Filipino"],
        workEmail: "paolo.soriano@astraea.ph",
        personalEmail: "paolo.soriano@gmail.com",
        mobileNo: "+63 917 520 8803",
        currentAddress: "High Street South, BGC, Taguig",
        emergencyContactName: "Teresa Soriano",
        emergencyContactRelationship: "PARENT",
        emergencyContactNo: "+63 917 520 8810",
        employmentStatus: "ACTIVE",
        employeeCategory: "MANAGERIAL",
        appointmentType: "PERMANENT",
        employmentClassification: "FULL_TIME",
        workArrangement: "HYBRID",
        dateHired: "2022-03-10",
        regularizationDate: "2022-09-10",
        tinNo: "312-904-112-000",
        sssNo: "34-7712091-8",
        philhealthNo: "02-071900214-5",
        pagibigNo: "1214-5501-3342",
      },
      {
        employeeId: "EMP-20260004",
        type: "employee",
        roleCode: "payroll_specialist",
        office: "Makati Head Office",
        department: "Finance & Payroll",
        division: "Payroll & Benefits",
        section: "Payroll Processing",
        position: "Senior Payroll Specialist",
        reportsToEmployeeId: "EMP-20260002",
        firstName: "Patricia",
        middleName: "Gomez",
        lastName: "Aquino",
        gender: "FEMALE",
        civilStatus: "MARRIED",
        bloodType: "O_POS",
        birthDate: "1990-07-04",
        birthPlace: "Pasig City",
        educationalAttainment: "BACHELORS",
        degreeCourse: "BSA",
        languages: ["English", "Filipino"],
        workEmail: "patricia.aquino@astraea.ph",
        personalEmail: "patricia.aquino@gmail.com",
        mobileNo: "+63 918 331 0404",
        currentAddress: "Kapitolyo, Pasig City",
        emergencyContactName: "Miguel Aquino",
        emergencyContactRelationship: "SPOUSE",
        emergencyContactNo: "+63 918 331 0499",
        employmentStatus: "ACTIVE",
        employeeCategory: "SUPERVISORY",
        appointmentType: "PERMANENT",
        employmentClassification: "FULL_TIME",
        workArrangement: "ONSITE",
        dateHired: "2022-08-01",
        regularizationDate: "2023-02-01",
        tinNo: "329-550-874-000",
        sssNo: "34-6620194-4",
        philhealthNo: "02-081234901-7",
        pagibigNo: "1215-9940-1128",
      },
      {
        employeeId: "EMP-20260005",
        type: "employee",
        roleCode: "employee",
        office: "BGC Engineering Studio",
        department: "Engineering",
        division: "Core Platform",
        section: "Backend Systems",
        position: "Staff Software Engineer",
        reportsToEmployeeId: "EMP-20260003",
        firstName: "Gabriel",
        middleName: "Lim",
        lastName: "Tan",
        gender: "MALE",
        civilStatus: "SINGLE",
        bloodType: "A_POS",
        birthDate: "1993-11-15",
        birthPlace: "San Juan City",
        educationalAttainment: "BACHELORS",
        degreeCourse: "BSCS",
        languages: ["English", "Filipino"],
        workEmail: "gabriel.tan@astraea.ph",
        personalEmail: "gabriel.tan@gmail.com",
        mobileNo: "+63 917 611 9005",
        currentAddress: "Greenhills, San Juan City",
        emergencyContactName: "Arthur Tan",
        emergencyContactRelationship: "PARENT",
        emergencyContactNo: "+63 917 611 9011",
        employmentStatus: "ACTIVE",
        employeeCategory: "RANK_AND_FILE",
        appointmentType: "PERMANENT",
        employmentClassification: "FULL_TIME",
        workArrangement: "HYBRID",
        dateHired: "2023-01-16",
        regularizationDate: "2023-07-16",
        tinNo: "410-221-745-000",
        sssNo: "34-5501928-3",
        philhealthNo: "02-092341120-8",
        pagibigNo: "1218-1120-7761",
      },
      {
        employeeId: "EMP-20260006",
        type: "employee",
        roleCode: "employee",
        office: "BGC Engineering Studio",
        department: "Engineering",
        division: "Product Engineering",
        section: "Web Experience",
        position: "Senior Frontend Engineer",
        reportsToEmployeeId: "EMP-20260003",
        firstName: "Sofia",
        middleName: "Cruz",
        lastName: "Bautista",
        gender: "FEMALE",
        civilStatus: "SINGLE",
        bloodType: "AB_POS",
        birthDate: "1995-03-28",
        birthPlace: "Cebu City",
        educationalAttainment: "BACHELORS",
        degreeCourse: "BSIT",
        languages: ["English", "Filipino", "Cebuano"],
        workEmail: "sofia.bautista@astraea.ph",
        personalEmail: "sofia.bautista@gmail.com",
        mobileNo: "+63 917 645 2106",
        currentAddress: "McKinley West, Taguig City",
        emergencyContactName: "Lourdes Bautista",
        emergencyContactRelationship: "PARENT",
        emergencyContactNo: "+63 917 645 2190",
        employmentStatus: "ACTIVE",
        employeeCategory: "RANK_AND_FILE",
        appointmentType: "PERMANENT",
        employmentClassification: "FULL_TIME",
        workArrangement: "REMOTE",
        dateHired: "2023-05-02",
        regularizationDate: "2023-11-02",
        tinNo: "421-876-330-000",
        sssNo: "34-4198201-6",
        philhealthNo: "02-104452189-3",
        pagibigNo: "1219-4402-6612",
      },
      {
        employeeId: "EMP-20260007",
        type: "employee",
        roleCode: "employee",
        office: "Cebu Delivery Center",
        department: "Engineering",
        division: "Product Engineering",
        section: "Quality Assurance",
        position: "QA Automation Lead",
        reportsToEmployeeId: "EMP-20260003",
        firstName: "Miguel",
        middleName: "Torres",
        lastName: "Navarro",
        gender: "MALE",
        civilStatus: "MARRIED",
        bloodType: "O_POS",
        birthDate: "1992-06-08",
        birthPlace: "Cebu City",
        educationalAttainment: "BACHELORS",
        degreeCourse: "BSIT",
        languages: ["English", "Filipino", "Cebuano"],
        workEmail: "miguel.navarro@astraea.ph",
        personalEmail: "miguel.navarro@gmail.com",
        mobileNo: "+63 917 702 4407",
        currentAddress: "Lahug, Cebu City",
        emergencyContactName: "Clarissa Navarro",
        emergencyContactRelationship: "SPOUSE",
        emergencyContactNo: "+63 917 702 4499",
        employmentStatus: "ACTIVE",
        employeeCategory: "SUPERVISORY",
        appointmentType: "PERMANENT",
        employmentClassification: "FULL_TIME",
        workArrangement: "HYBRID",
        dateHired: "2023-09-04",
        regularizationDate: "2024-03-04",
        tinNo: "438-112-909-000",
        sssNo: "34-3981204-9",
        philhealthNo: "02-119834502-1",
        pagibigNo: "1220-7712-3390",
      },
      {
        employeeId: "EMP-20260008",
        type: "employee",
        roleCode: "employee",
        office: "Makati Head Office",
        department: "People & Culture",
        division: "HR Operations",
        section: "People Systems",
        position: "HR Operations Specialist",
        reportsToEmployeeId: "EMP-20260002",
        firstName: "Bea",
        middleName: "Ramos",
        lastName: "Dizon",
        gender: "FEMALE",
        civilStatus: "SINGLE",
        bloodType: "B_POS",
        birthDate: "1997-02-14",
        birthPlace: "Mandaluyong City",
        educationalAttainment: "BACHELORS",
        degreeCourse: "BSBA_HRDM",
        languages: ["English", "Filipino"],
        workEmail: "bea.dizon@astraea.ph",
        personalEmail: "bea.dizon@gmail.com",
        mobileNo: "+63 917 814 5508",
        currentAddress: "Rockwell Center, Makati City",
        emergencyContactName: "Ramon Dizon",
        emergencyContactRelationship: "PARENT",
        emergencyContactNo: "+63 917 814 5590",
        employmentStatus: "ACTIVE",
        employeeCategory: "RANK_AND_FILE",
        appointmentType: "PERMANENT",
        employmentClassification: "FULL_TIME",
        workArrangement: "ONSITE",
        dateHired: "2024-02-12",
        regularizationDate: "2024-08-12",
        tinNo: "451-334-778-000",
        sssNo: "34-2287109-5",
        philhealthNo: "02-125540981-6",
        pagibigNo: "1222-3319-8840",
      },
      {
        employeeId: "EMP-20260009",
        type: "employee",
        roleCode: "employee",
        office: "BGC Engineering Studio",
        department: "Product Design",
        division: null,
        section: null,
        position: "Lead Product Designer",
        reportsToEmployeeId: "EMP-20260001",
        firstName: "Hannah",
        middleName: "Castro",
        lastName: "Valdez",
        gender: "FEMALE",
        civilStatus: "SINGLE",
        bloodType: "A_POS",
        birthDate: "1994-10-03",
        birthPlace: "Quezon City",
        educationalAttainment: "BACHELORS",
        degreeCourse: "BSIT",
        languages: ["English", "Filipino"],
        workEmail: "hannah.valdez@astraea.ph",
        personalEmail: "hannah.valdez@gmail.com",
        mobileNo: "+63 917 890 1209",
        currentAddress: "Uptown Bonifacio, Taguig City",
        emergencyContactName: "Nora Valdez",
        emergencyContactRelationship: "PARENT",
        emergencyContactNo: "+63 917 890 1299",
        employmentStatus: "ACTIVE",
        employeeCategory: "SUPERVISORY",
        appointmentType: "PERMANENT",
        employmentClassification: "FULL_TIME",
        workArrangement: "HYBRID",
        dateHired: "2024-04-08",
        regularizationDate: "2024-10-08",
        tinNo: "469-772-198-000",
        sssNo: "34-1982012-7",
        philhealthNo: "02-134410982-9",
        pagibigNo: "1223-6654-1102",
      },
      {
        employeeId: "EMP-20260010",
        type: "employee",
        roleCode: "dept_lead",
        office: "Cebu Delivery Center",
        department: "Client Operations",
        division: "Enterprise Support",
        section: null,
        position: "Client Operations Lead",
        reportsToEmployeeId: "EMP-20260001",
        firstName: "Daniel",
        middleName: "Ocampo",
        lastName: "Fernandez",
        gender: "MALE",
        civilStatus: "MARRIED",
        bloodType: "O_POS",
        birthDate: "1989-12-01",
        birthPlace: "Davao City",
        educationalAttainment: "BACHELORS",
        degreeCourse: "BSBA_HRDM",
        languages: ["English", "Filipino", "Cebuano"],
        workEmail: "daniel.fernandez@astraea.ph",
        personalEmail: "daniel.fernandez@gmail.com",
        mobileNo: "+63 917 905 3310",
        currentAddress: "Banilad, Cebu City",
        emergencyContactName: "Grace Fernandez",
        emergencyContactRelationship: "SPOUSE",
        emergencyContactNo: "+63 917 905 3399",
        employmentStatus: "ACTIVE",
        employeeCategory: "SUPERVISORY",
        appointmentType: "PERMANENT",
        employmentClassification: "FULL_TIME",
        workArrangement: "ONSITE",
        dateHired: "2024-07-01",
        regularizationDate: "2025-01-01",
        tinNo: "472-881-009-000",
        sssNo: "34-1102938-4",
        philhealthNo: "02-145590123-2",
        pagibigNo: "1224-9981-4452",
      },
      {
        employeeId: "EMP-20260011",
        type: "employee",
        roleCode: "employee",
        office: "BGC Engineering Studio",
        department: "Engineering",
        division: "Core Platform",
        section: "Backend Systems",
        position: "Staff Software Engineer",
        reportsToEmployeeId: "EMP-20260003",
        firstName: "Rafael",
        middleName: "Alvarez",
        lastName: "Mercado",
        gender: "MALE",
        civilStatus: "SINGLE",
        bloodType: "B_POS",
        birthDate: "1998-08-21",
        birthPlace: "Alabang, Muntinlupa",
        educationalAttainment: "BACHELORS",
        degreeCourse: "BSCS",
        languages: ["English", "Filipino"],
        workEmail: "rafael.mercado@astraea.ph",
        personalEmail: "rafael.mercado@gmail.com",
        mobileNo: "+63 917 944 6611",
        currentAddress: "Filinvest City, Alabang",
        emergencyContactName: "Lina Mercado",
        emergencyContactRelationship: "PARENT",
        emergencyContactNo: "+63 917 944 6699",
        employmentStatus: "PROBATIONARY",
        employeeCategory: "RANK_AND_FILE",
        appointmentType: "PERMANENT",
        employmentClassification: "FULL_TIME",
        workArrangement: "HYBRID",
        dateHired: "2026-09-14",
        regularizationDate: null,
        tinNo: "491-209-443-000",
        sssNo: "34-0988712-1",
        philhealthNo: "02-158901234-5",
        pagibigNo: "1226-1122-9901",
      },
      {
        employeeId: "EMP-20260012",
        type: "employee",
        roleCode: "employee",
        office: "Cebu Delivery Center",
        department: "Client Operations",
        division: "Enterprise Support",
        section: null,
        position: "Client Operations Lead",
        reportsToEmployeeId: "EMP-20260010",
        firstName: "Isabella",
        middleName: "Tan",
        lastName: "Chua",
        gender: "FEMALE",
        civilStatus: "SINGLE",
        bloodType: "O_POS",
        birthDate: "1999-05-11",
        birthPlace: "Cebu City",
        educationalAttainment: "BACHELORS",
        degreeCourse: "BSIT",
        languages: ["English", "Filipino", "Cebuano"],
        workEmail: "isabella.chua@astraea.ph",
        personalEmail: "isabella.chua@gmail.com",
        mobileNo: "+63 917 988 7712",
        currentAddress: "IT Park, Cebu City",
        emergencyContactName: "Victor Chua",
        emergencyContactRelationship: "PARENT",
        emergencyContactNo: "+63 917 988 7799",
        employmentStatus: "PROBATIONARY",
        employeeCategory: "RANK_AND_FILE",
        appointmentType: "CONTRACTUAL",
        employmentClassification: "FULL_TIME",
        workArrangement: "ONSITE",
        dateHired: "2026-10-05",
        regularizationDate: null,
        tinNo: "498-771-225-000",
        sssNo: "34-0877123-8",
        philhealthNo: "02-160098112-3",
        pagibigNo: "1226-4410-7723",
      },
    ] as const;

    const demoPasswordHash = await hashPassword(DEMO_PASSWORD);

    for (const emp of seedEmployees) {
      await db
        .insert(employees)
        .values({
          employeeId: emp.employeeId,
          type: emp.type,
          office: emp.office,
          department: emp.department,
          division: emp.division,
          section: emp.section,
          position: emp.position,
          reportsToEmployeeId: emp.reportsToEmployeeId,
          firstName: emp.firstName,
          middleName: emp.middleName,
          lastName: emp.lastName,
          gender: emp.gender,
          civilStatus: emp.civilStatus,
          bloodType: emp.bloodType,
          country: "PH",
          nationality: "FILIPINO",
          citizenship: "FILIPINO",
          religion: "ROMAN_CATHOLIC",
          disabilityType: "NONE",
          birthDate: emp.birthDate,
          birthPlace: emp.birthPlace,
          educationalAttainment: emp.educationalAttainment,
          degreeCourse: emp.degreeCourse,
          languages: [...emp.languages],
          workEmail: emp.workEmail,
          personalEmail: emp.personalEmail,
          mobileNo: emp.mobileNo,
          currentAddress: emp.currentAddress,
          emergencyContactName: emp.emergencyContactName,
          emergencyContactRelationship: emp.emergencyContactRelationship,
          emergencyContactNo: emp.emergencyContactNo,
          employmentStatus: emp.employmentStatus,
          employeeCategory: emp.employeeCategory,
          appointmentType: emp.appointmentType,
          employmentClassification: emp.employmentClassification,
          workArrangement: emp.workArrangement,
          dateHired: emp.dateHired,
          regularizationDate: emp.regularizationDate,
          tinNo: emp.tinNo,
          sssNo: emp.sssNo,
          philhealthNo: emp.philhealthNo,
          pagibigNo: emp.pagibigNo,
        })
        .onConflictDoNothing({ target: employees.employeeId });

      const roleId = roleByCode.get(emp.roleCode)?.id ?? empRole?.id ?? null;
      await db
        .insert(users)
        .values({
          employeeId: emp.employeeId,
          roleId,
          email: emp.workEmail,
          name: `${emp.firstName} ${emp.lastName}`,
          passwordHash: demoPasswordHash,
        })
        .onConflictDoNothing();
    }

    // Advance employee_id_sequences for 2026 so new UI creations get EMP-20260013+
    await db
      .insert(employeeIdSequences)
      .values({ year: 2026, lastSeq: 12 })
      .onConflictDoUpdate({
        target: employeeIdSequences.year,
        set: { lastSeq: sql`GREATEST(${employeeIdSequences.lastSeq}, 12)` },
      });

    // Backfill organizational heads & reporting lines
    await db
      .update(offices)
      .set({ headEmployeeId: "EMP-20260001" })
      .where(eq(offices.code, "HQ-MNL"));
    await db
      .update(offices)
      .set({ headEmployeeId: "EMP-20260003" })
      .where(eq(offices.code, "BGC-LAB"));
    await db
      .update(offices)
      .set({ headEmployeeId: "EMP-20260010" })
      .where(eq(offices.code, "CEB-HUB"));

    await db
      .update(departments)
      .set({ headEmployeeId: "EMP-20260001" })
      .where(eq(departments.code, "ENG"));
    await db
      .update(departments)
      .set({ headEmployeeId: "EMP-20260002" })
      .where(eq(departments.code, "PEOPLE"));
    await db
      .update(departments)
      .set({ headEmployeeId: "EMP-20260004" })
      .where(eq(departments.code, "FIN"));
    await db
      .update(departments)
      .set({ headEmployeeId: "EMP-20260009" })
      .where(eq(departments.code, "DESIGN"));
    await db
      .update(departments)
      .set({ headEmployeeId: "EMP-20260010" })
      .where(eq(departments.code, "OPS"));

    await db
      .insert(reportsItems)
      .values([
        {
          code: "RPT-ENG-PROD",
          name: "Product Engineering -> VP of Engineering",
          officeId: officeId("BGC-LAB"),
          departmentId: deptId("ENG"),
          divisionId: divId("ENG-PROD"),
          positionId: posId("POS-ENG-MGR"),
          reportsToPositionId: posId("POS-VP-ENG"),
          reportsToEmployeeId: "EMP-20260001",
          sortOrder: 1,
        },
        {
          code: "RPT-ENG-FE",
          name: "Frontend Engineers -> Engineering Manager",
          officeId: officeId("BGC-LAB"),
          departmentId: deptId("ENG"),
          divisionId: divId("ENG-PROD"),
          sectionId: secId("SEC-FE"),
          positionId: posId("POS-SR-FE"),
          reportsToPositionId: posId("POS-ENG-MGR"),
          reportsToEmployeeId: "EMP-20260003",
          sortOrder: 2,
        },
        {
          code: "RPT-PPL-HRIS",
          name: "HR Operations -> HR Director",
          officeId: officeId("HQ-MNL"),
          departmentId: deptId("PEOPLE"),
          divisionId: divId("PPL-OPS"),
          sectionId: secId("SEC-HRIS"),
          positionId: posId("POS-HR-SPEC"),
          reportsToPositionId: posId("POS-HR-DIR"),
          reportsToEmployeeId: "EMP-20260002",
          sortOrder: 3,
        },
      ])
      .onConflictDoNothing({ target: reportsItems.code });

    // Load user map for filedByUserId / actedByUserId
    const userRows = await db.select().from(users);
    const userByEmpId = new Map(
      userRows.filter((u) => u.employeeId).map((u) => [u.employeeId as string, u]),
    );
    const anyAdminUserId = userByEmpId.get("EMP-20260001")?.id ?? userRows[0]?.id ?? null;

    // -------------------------------------------------------------------------
    // 5. Attendance Policies
    // -------------------------------------------------------------------------
    await db
      .insert(attendancePolicies)
      .values([
        {
          name: "Standard Office Policy",
          description: "15-minute tardy grace period; standard 4-hour punch matching windows.",
          tardyGraceSeconds: 900,
          tardyCountFrom: "schedule_start",
          absentAfterLateSeconds: 14400,
          undertimeGraceSeconds: 300,
          earlyInWindowSeconds: 14400,
          lateOutWindowSeconds: 14400,
          duplicateTapWindowSeconds: 120,
          isDefault: true,
          isActive: true,
        },
        {
          name: "Flexible Core Hours",
          description: "30-minute grace period counted after grace for hybrid engineering teams.",
          tardyGraceSeconds: 1800,
          tardyCountFrom: "after_grace",
          absentAfterLateSeconds: null,
          undertimeGraceSeconds: 600,
          earlyInWindowSeconds: 14400,
          lateOutWindowSeconds: 18000,
          duplicateTapWindowSeconds: 120,
          isDefault: false,
          isActive: true,
        },
        {
          name: "Strict Operations Shift",
          description:
            "5-minute tardy grace for client support coverage; absent after 2 hours late.",
          tardyGraceSeconds: 300,
          tardyCountFrom: "schedule_start",
          absentAfterLateSeconds: 7200,
          undertimeGraceSeconds: 0,
          earlyInWindowSeconds: 10800,
          lateOutWindowSeconds: 10800,
          duplicateTapWindowSeconds: 120,
          isDefault: false,
          isActive: true,
        },
      ])
      .onConflictDoNothing({ target: attendancePolicies.name });

    const policyRows = await db.select().from(attendancePolicies);
    const stdPolicyId = policyRows.find((p) => p.name === "Standard Office Policy")?.id ?? null;
    const flexPolicyId = policyRows.find((p) => p.name === "Flexible Core Hours")?.id ?? null;
    const strictPolicyId = policyRows.find((p) => p.name === "Strict Operations Shift")?.id ?? null;

    // -------------------------------------------------------------------------
    // 6. Schedules & Employee Schedule Assignments
    // -------------------------------------------------------------------------
    const existingSchedules = await db.select().from(schedules);
    const scheduleDefs = [
      {
        name: "Regular Day Shift (8:00 AM - 5:00 PM)",
        policyId: stdPolicyId,
        start: "08:00:00",
        end: "17:00:00",
      },
      {
        name: "Mid Shift (10:00 AM - 7:00 PM)",
        policyId: flexPolicyId,
        start: "10:00:00",
        end: "19:00:00",
      },
      {
        name: "Night Support Shift (10:00 PM - 7:00 AM)",
        policyId: strictPolicyId,
        start: "22:00:00",
        end: "07:00:00",
      },
    ] as const;

    const weekdays = [
      { dayOfWeek: 1, codeDay: "M", rest: false },
      { dayOfWeek: 2, codeDay: "T", rest: false },
      { dayOfWeek: 3, codeDay: "W", rest: false },
      { dayOfWeek: 4, codeDay: "TH", rest: false },
      { dayOfWeek: 5, codeDay: "F", rest: false },
      { dayOfWeek: 6, codeDay: "S", rest: true },
      { dayOfWeek: 7, codeDay: "SU", rest: true },
    ] as const;

    const scheduleMap = new Map<string, number>();
    for (const def of scheduleDefs) {
      const existing = existingSchedules.find((s) => s.name === def.name);
      if (existing) {
        scheduleMap.set(def.name, existing.id);
        continue;
      }
      const [created] = await db
        .insert(schedules)
        .values({
          name: def.name,
          timezone: "Asia/Manila",
          attendancePolicyId: def.policyId,
          isActive: true,
        })
        .returning();
      if (!created) continue;
      scheduleMap.set(def.name, created.id);

      await db.insert(scheduleDetails).values(
        weekdays.map((w) => ({
          scheduleId: created.id,
          dayOfWeek: w.dayOfWeek,
          codeDay: w.codeDay,
          isRestDay: w.rest,
          startTime: w.rest ? null : def.start,
          endTime: w.rest ? null : def.end,
        })),
      );
    }

    const dayShiftId = scheduleMap.get("Regular Day Shift (8:00 AM - 5:00 PM)");
    const midShiftId = scheduleMap.get("Mid Shift (10:00 AM - 7:00 PM)");
    const nightShiftId = scheduleMap.get("Night Support Shift (10:00 PM - 7:00 AM)");

    if (dayShiftId && midShiftId && nightShiftId) {
      const assignments: Array<{ empId: string; schedId: number }> = [
        { empId: "EMP-20260001", schedId: dayShiftId },
        { empId: "EMP-20260002", schedId: dayShiftId },
        { empId: "EMP-20260003", schedId: midShiftId },
        { empId: "EMP-20260004", schedId: dayShiftId },
        { empId: "EMP-20260005", schedId: midShiftId },
        { empId: "EMP-20260006", schedId: midShiftId },
        { empId: "EMP-20260007", schedId: dayShiftId },
        { empId: "EMP-20260008", schedId: dayShiftId },
        { empId: "EMP-20260009", schedId: midShiftId },
        { empId: "EMP-20260010", schedId: dayShiftId },
        { empId: "EMP-20260011", schedId: dayShiftId },
        { empId: "EMP-20260012", schedId: nightShiftId },
      ];
      for (const a of assignments) {
        await db
          .insert(employeeSchedules)
          .values({
            employeeId: a.empId,
            scheduleId: a.schedId,
            effectiveFrom: "2026-01-01",
            effectiveTo: null,
            assignedBy: anyAdminUserId,
          })
          .onConflictDoNothing({
            target: [employeeSchedules.employeeId, employeeSchedules.effectiveFrom],
          });
      }
    }

    // -------------------------------------------------------------------------
    // 7. Cut-Off Calendars & Periods
    // -------------------------------------------------------------------------
    const existingCutOffs = await db.select().from(cutOffs);
    const cutOffDefs = [
      {
        name: "November 2026 Semi-Monthly",
        scheduleType: "semi_monthly",
        year: 2026,
        month: 11,
        periods: [
          {
            cutOffNo: 1,
            dtrDateFrom: "2026-11-01",
            dtrDateTo: "2026-11-15",
            noDtr: false,
            confirmationStartDate: "2026-11-16",
            confirmationEndDate: "2026-11-17",
            confirmationTimeFrom: "08:00:00",
            confirmationTimeTo: "18:00:00",
            payrollDateFrom: "2026-11-01",
            payrollDateTo: "2026-11-15",
            releaseDate: "2026-11-20",
          },
          {
            cutOffNo: 2,
            dtrDateFrom: "2026-11-16",
            dtrDateTo: "2026-11-30",
            noDtr: false,
            confirmationStartDate: "2026-12-01",
            confirmationEndDate: "2026-12-02",
            confirmationTimeFrom: "08:00:00",
            confirmationTimeTo: "18:00:00",
            payrollDateFrom: "2026-11-16",
            payrollDateTo: "2026-11-30",
            releaseDate: "2026-12-05",
          },
        ],
      },
      {
        name: "December 2026 Semi-Monthly",
        scheduleType: "semi_monthly",
        year: 2026,
        month: 12,
        periods: [
          {
            cutOffNo: 1,
            dtrDateFrom: "2026-12-01",
            dtrDateTo: "2026-12-15",
            noDtr: false,
            confirmationStartDate: "2026-12-16",
            confirmationEndDate: "2026-12-17",
            confirmationTimeFrom: "08:00:00",
            confirmationTimeTo: "18:00:00",
            payrollDateFrom: "2026-12-01",
            payrollDateTo: "2026-12-15",
            releaseDate: "2026-12-18",
          },
          {
            cutOffNo: 2,
            dtrDateFrom: "2026-12-16",
            dtrDateTo: "2026-12-31",
            noDtr: false,
            confirmationStartDate: "2027-01-02",
            confirmationEndDate: "2027-01-03",
            confirmationTimeFrom: "08:00:00",
            confirmationTimeTo: "18:00:00",
            payrollDateFrom: "2026-12-16",
            payrollDateTo: "2026-12-31",
            releaseDate: "2027-01-05",
          },
        ],
      },
      {
        name: "December 2026 Executive Monthly",
        scheduleType: "monthly",
        year: 2026,
        month: 12,
        periods: [
          {
            cutOffNo: 1,
            dtrDateFrom: null,
            dtrDateTo: null,
            noDtr: true,
            confirmationStartDate: null,
            confirmationEndDate: null,
            confirmationTimeFrom: null,
            confirmationTimeTo: null,
            payrollDateFrom: "2026-12-01",
            payrollDateTo: "2026-12-31",
            releaseDate: "2026-12-28",
          },
        ],
      },
    ];

    for (const co of cutOffDefs) {
      if (existingCutOffs.some((e) => e.name === co.name)) continue;
      const [created] = await db
        .insert(cutOffs)
        .values({
          name: co.name,
          scheduleType: co.scheduleType,
          year: co.year,
          month: co.month,
          isActive: true,
        })
        .returning();
      if (!created) continue;
      await db.insert(cutOffPeriods).values(
        co.periods.map((p) => ({
          cutOffId: created.id,
          ...p,
        })),
      );
    }

    // -------------------------------------------------------------------------
    // 8. Attendance Logs (December 2026 Workdays for Live DTR)
    // -------------------------------------------------------------------------
    const existingLogCount = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(employeeLogs);
    if ((existingLogCount[0]?.count ?? 0) === 0) {
      const decWorkdays = [
        "2026-12-01",
        "2026-12-02",
        "2026-12-03",
        "2026-12-04",
        "2026-12-07",
        "2026-12-08",
        "2026-12-09",
        "2026-12-10",
        "2026-12-11",
        "2026-12-14",
      ];

      const logEmployees: Array<{
        empId: string;
        inBase: string;
        outBase: string;
        lateDay?: string;
        lateTime?: string;
        earlyOutDay?: string;
        earlyOutTime?: string;
        missedOutDay?: string;
        device: string;
      }> = [
        {
          empId: "EMP-20260001",
          inBase: "07:54:00",
          outBase: "17:12:00",
          device: "BIO-MAKATI-01",
        },
        {
          empId: "EMP-20260002",
          inBase: "07:58:00",
          outBase: "17:08:00",
          lateDay: "2026-12-08",
          lateTime: "08:22:00",
          device: "BIO-MAKATI-01",
        },
        {
          empId: "EMP-20260003",
          inBase: "09:56:00",
          outBase: "19:15:00",
          device: "BIO-BGC-02",
        },
        {
          empId: "EMP-20260004",
          inBase: "07:50:00",
          outBase: "17:05:00",
          earlyOutDay: "2026-12-10",
          earlyOutTime: "16:15:00",
          device: "BIO-MAKATI-01",
        },
        {
          empId: "EMP-20260005",
          inBase: "09:58:00",
          outBase: "19:05:00",
          missedOutDay: "2026-12-11",
          device: "BIO-BGC-02",
        },
        {
          empId: "EMP-20260006",
          inBase: "09:55:00",
          outBase: "19:08:00",
          lateDay: "2026-12-09",
          lateTime: "10:38:00",
          device: "WEB-PUNCH",
        },
        {
          empId: "EMP-20260007",
          inBase: "07:57:00",
          outBase: "17:04:00",
          device: "BIO-CEBU-01",
        },
        {
          empId: "EMP-20260008",
          inBase: "08:03:00",
          outBase: "17:01:00",
          lateDay: "2026-12-04",
          lateTime: "08:27:00",
          device: "BIO-MAKATI-01",
        },
      ];

      const logInserts: Array<typeof employeeLogs.$inferInsert> = [];
      for (const cfg of logEmployees) {
        for (const day of decWorkdays) {
          const inTime = cfg.lateDay === day && cfg.lateTime ? cfg.lateTime : cfg.inBase;
          const outTime =
            cfg.earlyOutDay === day && cfg.earlyOutTime ? cfg.earlyOutTime : cfg.outBase;

          logInserts.push({
            employeeId: cfg.empId,
            loggedAt: new Date(`${day}T${inTime}+08:00`),
            deviceId: cfg.device,
            source: cfg.device === "WEB-PUNCH" ? "manual" : "biometric",
            createdBy: anyAdminUserId,
          });

          if (cfg.missedOutDay !== day) {
            logInserts.push({
              employeeId: cfg.empId,
              loggedAt: new Date(`${day}T${outTime}+08:00`),
              deviceId: cfg.device,
              source: cfg.device === "WEB-PUNCH" ? "manual" : "biometric",
              createdBy: anyAdminUserId,
            });
          }
        }
      }
      await db.insert(employeeLogs).values(logInserts);
    }

    // -------------------------------------------------------------------------
    // 9. Approver Setup Templates (All 4 Application Types)
    // -------------------------------------------------------------------------
    const appTypes = ["overtime", "official_business", "correction", "leave"] as const;
    const approverChains: Array<{ empId: string; approvers: string[] }> = [
      { empId: "EMP-20260005", approvers: ["EMP-20260003", "EMP-20260001"] },
      { empId: "EMP-20260006", approvers: ["EMP-20260003", "EMP-20260001"] },
      { empId: "EMP-20260007", approvers: ["EMP-20260003", "EMP-20260002"] },
      { empId: "EMP-20260008", approvers: ["EMP-20260002"] },
      { empId: "EMP-20260009", approvers: ["EMP-20260001"] },
      { empId: "EMP-20260010", approvers: ["EMP-20260001", "EMP-20260002"] },
      { empId: "EMP-20260011", approvers: ["EMP-20260003", "EMP-20260001"] },
      { empId: "EMP-20260012", approvers: ["EMP-20260010", "EMP-20260002"] },
      { empId: "EMP-20260003", approvers: ["EMP-20260001"] },
      { empId: "EMP-20260004", approvers: ["EMP-20260002"] },
      { empId: "EMP-20260002", approvers: ["EMP-20260001"] },
    ];

    for (const chain of approverChains) {
      for (const applicationType of appTypes) {
        for (let i = 0; i < chain.approvers.length; i += 1) {
          const approverId = chain.approvers[i];
          if (!approverId) continue;
          await db
            .insert(approverSetups)
            .values({
              employeeId: chain.empId,
              applicationType,
              approverId,
              sequence: i + 1,
              createdBy: anyAdminUserId,
              updatedBy: anyAdminUserId,
            })
            .onConflictDoNothing();
        }
      }
    }

    // -------------------------------------------------------------------------
    // 10. Leave Management: Policies, Types, Credits & Applications
    // -------------------------------------------------------------------------
    await db
      .insert(leavePolicies)
      .values([
        {
          name: "Standard Annual Leave Policy",
          description:
            "3-day advance notice for planned leave; allows half-day filings and 5-day carry-over.",
          minNoticeDays: 3,
          allowBackdatedFiling: false,
          maxBackdatedDays: null,
          maxConsecutiveDays: 15,
          allowHalfDay: true,
          accrualMode: "upfront_annual",
          allowNegativeBalance: false,
          carryOverEnabled: true,
          carryOverMaxDays: "5.00",
          countRestDays: false,
          allowAttachments: true,
          requireAttachment: false,
          isDefault: true,
          isActive: true,
        },
        {
          name: "Medical & Sick Leave Policy",
          description:
            "Allows same-day or backdated filing up to 7 days with optional medical certificate attachment.",
          minNoticeDays: 0,
          allowBackdatedFiling: true,
          maxBackdatedDays: 7,
          maxConsecutiveDays: 10,
          allowHalfDay: true,
          accrualMode: "upfront_annual",
          allowNegativeBalance: false,
          carryOverEnabled: false,
          carryOverMaxDays: "0.00",
          countRestDays: false,
          allowAttachments: true,
          requireAttachment: false,
          isDefault: false,
          isActive: true,
        },
        {
          name: "Emergency & Bereavement Policy",
          description: "Zero notice requirement; permits backdated filing up to 14 days.",
          minNoticeDays: 0,
          allowBackdatedFiling: true,
          maxBackdatedDays: 14,
          maxConsecutiveDays: 5,
          allowHalfDay: true,
          accrualMode: "upfront_annual",
          allowNegativeBalance: false,
          carryOverEnabled: false,
          carryOverMaxDays: "0.00",
          countRestDays: false,
          allowAttachments: true,
          requireAttachment: false,
          isDefault: false,
          isActive: true,
        },
      ])
      .onConflictDoNothing({ target: leavePolicies.name });

    const lpRows = await db.select().from(leavePolicies);
    const lpStdId = lpRows.find((p) => p.name === "Standard Annual Leave Policy")?.id ?? null;
    const lpMedId = lpRows.find((p) => p.name === "Medical & Sick Leave Policy")?.id ?? null;
    const lpEmergId = lpRows.find((p) => p.name === "Emergency & Bereavement Policy")?.id ?? null;

    await db
      .insert(leaveTypes)
      .values([
        {
          code: "VL",
          name: "Vacation Leave",
          description: "Annual paid vacation leave credits.",
          leavePolicyId: lpStdId,
          isPaid: true,
          requiresCredits: true,
          defaultCredits: "15.00",
          isActive: true,
        },
        {
          code: "SL",
          name: "Sick Leave",
          description: "Paid leave for illness or medical consultation.",
          leavePolicyId: lpMedId,
          isPaid: true,
          requiresCredits: true,
          defaultCredits: "10.00",
          isActive: true,
        },
        {
          code: "EL",
          name: "Emergency Leave",
          description: "Urgent family or calamity leave.",
          leavePolicyId: lpEmergId,
          isPaid: true,
          requiresCredits: true,
          defaultCredits: "3.00",
          isActive: true,
        },
        {
          code: "BL",
          name: "Bereavement Leave",
          description: "Paid bereavement leave for immediate family.",
          leavePolicyId: lpEmergId,
          isPaid: true,
          requiresCredits: true,
          defaultCredits: "3.00",
          isActive: true,
        },
        {
          code: "LWOP",
          name: "Leave Without Pay",
          description: "Approved unpaid time off.",
          leavePolicyId: lpStdId,
          isPaid: false,
          requiresCredits: false,
          defaultCredits: "0.00",
          isActive: true,
        },
      ])
      .onConflictDoNothing({ target: leaveTypes.code });

    const ltRows = await db.select().from(leaveTypes);
    const ltByCode = new Map(ltRows.map((t) => [t.code, t]));

    // Allocate 2026 credits for all seeded employees
    const creditTypes = ltRows.filter((t) => t.requiresCredits);
    for (const emp of seedEmployees) {
      for (const lt of creditTypes) {
        const [inserted] = await db
          .insert(employeeLeaveCredits)
          .values({
            employeeId: emp.employeeId,
            leaveTypeId: lt.id,
            year: 2026,
            allocatedCredits: lt.defaultCredits,
            usedCredits: "0.00",
            pendingCredits: "0.00",
          })
          .onConflictDoNothing()
          .returning();

        if (inserted) {
          await db.insert(employeeLeaveCreditLogs).values({
            employeeLeaveCreditId: inserted.id,
            changeType: "allocate",
            amount: lt.defaultCredits,
            balanceAfter: lt.defaultCredits,
            remarks: "2026 annual leave credit allocation",
            actedBy: "EMP-20260002",
          });
        }
      }
    }

    // Seed Leave Applications (idempotent per employeeId + reason)
    const existingLeaves = await db
      .select({ employeeId: leaveApplications.employeeId, reason: leaveApplications.reason })
      .from(leaveApplications);
    const existingLeaveKeys = new Set(existingLeaves.map((r) => `${r.employeeId}::${r.reason}`));
    {
      const vl = ltByCode.get("VL");
      const sl = ltByCode.get("SL");
      const el = ltByCode.get("EL");

      const sampleLeaves: Array<{
        empId: string;
        leaveTypeId: number;
        status: "pending" | "approved" | "disapproved" | "cancelled";
        reason: string;
        decisionRemarks: string | null;
        submittedAt: string;
        days: Array<{
          date: string;
          durationType: "whole_day" | "half_day_am" | "half_day_pm";
          dayValue: string;
        }>;
        approvals: Array<{
          seq: number;
          approverId: string;
          status: string;
          remarks: string | null;
          actedAt: string | null;
        }>;
      }> = [
        ...(vl
          ? [
              {
                empId: "EMP-20260005",
                leaveTypeId: vl.id,
                status: "pending" as const,
                reason:
                  "Year-end family trip to Palawan. Handover notes shared with Backend Systems team.",
                decisionRemarks: null,
                submittedAt: "2026-12-10T02:15:00Z",
                days: [
                  { date: "2026-12-21", durationType: "whole_day" as const, dayValue: "1.00" },
                  { date: "2026-12-22", durationType: "whole_day" as const, dayValue: "1.00" },
                  { date: "2026-12-23", durationType: "whole_day" as const, dayValue: "1.00" },
                ],
                approvals: [
                  {
                    seq: 1,
                    approverId: "EMP-20260003",
                    status: "approved",
                    remarks: "Sprint tasks covered.",
                    actedAt: "2026-12-10T06:30:00Z",
                  },
                  {
                    seq: 2,
                    approverId: "EMP-20260001",
                    status: "pending",
                    remarks: null,
                    actedAt: null,
                  },
                ],
              },
              {
                empId: "EMP-20260006",
                leaveTypeId: vl.id,
                status: "approved" as const,
                reason: "Personal rest and travel to Cebu for family reunion.",
                decisionRemarks: "Approved. Enjoy your break!",
                submittedAt: "2026-11-20T03:00:00Z",
                days: [
                  { date: "2026-12-03", durationType: "whole_day" as const, dayValue: "1.00" },
                  { date: "2026-12-04", durationType: "half_day_am" as const, dayValue: "0.50" },
                ],
                approvals: [
                  {
                    seq: 1,
                    approverId: "EMP-20260003",
                    status: "approved",
                    remarks: "Looks good.",
                    actedAt: "2026-11-20T08:00:00Z",
                  },
                  {
                    seq: 2,
                    approverId: "EMP-20260001",
                    status: "approved",
                    remarks: "Approved. Enjoy your break!",
                    actedAt: "2026-11-21T01:45:00Z",
                  },
                ],
              },
              {
                empId: "EMP-20260009",
                leaveTypeId: vl.id,
                status: "pending" as const,
                reason: "Design conference recovery day and personal errands.",
                decisionRemarks: null,
                submittedAt: "2026-12-12T04:10:00Z",
                days: [
                  { date: "2026-12-18", durationType: "whole_day" as const, dayValue: "1.00" },
                ],
                approvals: [
                  {
                    seq: 1,
                    approverId: "EMP-20260001",
                    status: "pending",
                    remarks: null,
                    actedAt: null,
                  },
                ],
              },
            ]
          : []),
        ...(sl
          ? [
              {
                empId: "EMP-20260008",
                leaveTypeId: sl.id,
                status: "approved" as const,
                reason: "Flu recovery and follow-up consultation with attending physician.",
                decisionRemarks: "Get well soon.",
                submittedAt: "2026-12-02T00:40:00Z",
                days: [
                  { date: "2026-12-02", durationType: "whole_day" as const, dayValue: "1.00" },
                ],
                approvals: [
                  {
                    seq: 1,
                    approverId: "EMP-20260002",
                    status: "approved",
                    remarks: "Get well soon.",
                    actedAt: "2026-12-02T01:30:00Z",
                  },
                ],
              },
              {
                empId: "EMP-20260007",
                leaveTypeId: sl.id,
                status: "disapproved" as const,
                reason: "Dental appointment — rescheduled to Saturday instead.",
                decisionRemarks: "Release regression window; employee opted to reschedule.",
                submittedAt: "2026-12-05T02:00:00Z",
                days: [
                  { date: "2026-12-09", durationType: "half_day_pm" as const, dayValue: "0.50" },
                ],
                approvals: [
                  {
                    seq: 1,
                    approverId: "EMP-20260003",
                    status: "disapproved",
                    remarks: "Release regression window; employee opted to reschedule.",
                    actedAt: "2026-12-05T05:10:00Z",
                  },
                  {
                    seq: 2,
                    approverId: "EMP-20260002",
                    status: "pending",
                    remarks: null,
                    actedAt: null,
                  },
                ],
              },
            ]
          : []),
        ...(el
          ? [
              {
                empId: "EMP-20260004",
                leaveTypeId: el.id,
                status: "cancelled" as const,
                reason: "Home plumbing emergency — resolved early morning, reported onsite.",
                decisionRemarks: "Cancelled by employee.",
                submittedAt: "2026-12-07T00:15:00Z",
                days: [
                  { date: "2026-12-07", durationType: "half_day_am" as const, dayValue: "0.50" },
                ],
                approvals: [
                  {
                    seq: 1,
                    approverId: "EMP-20260002",
                    status: "pending",
                    remarks: null,
                    actedAt: null,
                  },
                ],
              },
            ]
          : []),
      ];

      for (const lv of sampleLeaves) {
        if (existingLeaveKeys.has(`${lv.empId}::${lv.reason}`)) continue;
        const totalDaysNum = lv.days.reduce((s, d) => s + Number(d.dayValue), 0);
        const totalDaysStr = totalDaysNum.toFixed(2);
        const [created] = await db
          .insert(leaveApplications)
          .values({
            employeeId: lv.empId,
            leaveTypeId: lv.leaveTypeId,
            filedByUserId: userByEmpId.get(lv.empId)?.id ?? anyAdminUserId,
            dateFrom: lv.days[0]?.date ?? "2026-12-14",
            dateTo: lv.days[lv.days.length - 1]?.date ?? "2026-12-14",
            totalDays: totalDaysStr,
            reason: lv.reason,
            status: lv.status,
            autoApproved: false,
            decisionRemarks: lv.decisionRemarks,
            submittedAt: new Date(lv.submittedAt),
          })
          .returning();

        if (!created) continue;

        await db.insert(leaveApplicationDetails).values(
          lv.days.map((d) => ({
            leaveApplicationId: created.id,
            date: d.date,
            durationType: d.durationType,
            dayValue: d.dayValue,
          })),
        );

        await db.insert(applicationApprovals).values(
          lv.approvals.map((a) => ({
            employeeId: lv.empId,
            applicationType: "leave",
            applicationId: created.id,
            approverId: a.approverId,
            sequence: a.seq,
            status: a.status,
            remarks: a.remarks,
            actedAt: a.actedAt ? new Date(a.actedAt) : null,
            actedByUserId: a.actedAt ? (userByEmpId.get(a.approverId)?.id ?? anyAdminUserId) : null,
          })),
        );

        // Reflect approved/pending credit consumption cleanly
        if (lv.status === "approved" || lv.status === "pending") {
          const [credit] = await db
            .select()
            .from(employeeLeaveCredits)
            .where(
              and(
                eq(employeeLeaveCredits.employeeId, lv.empId),
                eq(employeeLeaveCredits.leaveTypeId, lv.leaveTypeId),
                eq(employeeLeaveCredits.year, 2026),
              ),
            );
          if (credit) {
            const nextUsed =
              lv.status === "approved"
                ? (Number(credit.usedCredits) + totalDaysNum).toFixed(2)
                : credit.usedCredits;
            const nextPending =
              lv.status === "pending"
                ? (Number(credit.pendingCredits) + totalDaysNum).toFixed(2)
                : credit.pendingCredits;
            const avail = (
              Number(credit.allocatedCredits) -
              Number(nextUsed) -
              Number(nextPending)
            ).toFixed(2);

            await db
              .update(employeeLeaveCredits)
              .set({ usedCredits: nextUsed, pendingCredits: nextPending })
              .where(eq(employeeLeaveCredits.id, credit.id));

            await db.insert(employeeLeaveCreditLogs).values({
              employeeLeaveCreditId: credit.id,
              changeType: lv.status === "approved" ? "deduct" : "reserve",
              amount: (-totalDaysNum).toFixed(2),
              balanceAfter: avail,
              leaveApplicationId: created.id,
              remarks:
                lv.status === "approved"
                  ? `Leave #${created.id} approved`
                  : `Leave #${created.id} reserved while pending`,
              actedBy: lv.empId,
            });
          }
        }
      }
    }

    // -------------------------------------------------------------------------
    // 11. Overtime Applications
    // -------------------------------------------------------------------------
    const existingOts = await db
      .select({ employeeId: overtimeApplications.employeeId, reason: overtimeApplications.reason })
      .from(overtimeApplications);
    const existingOtKeys = new Set(existingOts.map((r) => `${r.employeeId}::${r.reason}`));
    {
      const sampleOts = [
        {
          empId: "EMP-20260005",
          status: "pending",
          reason: "Production PostgreSQL 17 zero-downtime migration and failover verification.",
          decisionRemarks: null,
          submittedAt: "2026-12-12T10:30:00Z",
          slots: [
            {
              date: "2026-12-11",
              startTime: "19:00:00",
              endTime: "22:30:00",
              breakSeconds: 1800,
              requestedSeconds: 10800,
            },
          ],
          approvals: [
            {
              seq: 1,
              approverId: "EMP-20260003",
              status: "approved",
              remarks: "Verified deployment logs.",
              actedAt: "2026-12-13T01:15:00Z",
            },
            { seq: 2, approverId: "EMP-20260001", status: "pending", remarks: null, actedAt: null },
          ],
        },
        {
          empId: "EMP-20260006",
          status: "pending",
          reason:
            "Q4 Northstar design system rollout and accessibility audit fixes across web modules.",
          decisionRemarks: null,
          submittedAt: "2026-12-13T09:10:00Z",
          slots: [
            {
              date: "2026-12-10",
              startTime: "19:00:00",
              endTime: "21:00:00",
              breakSeconds: 0,
              requestedSeconds: 7200,
            },
            {
              date: "2026-12-11",
              startTime: "19:00:00",
              endTime: "21:30:00",
              breakSeconds: 0,
              requestedSeconds: 9000,
            },
          ],
          approvals: [
            { seq: 1, approverId: "EMP-20260003", status: "pending", remarks: null, actedAt: null },
            { seq: 2, approverId: "EMP-20260001", status: "pending", remarks: null, actedAt: null },
          ],
        },
        {
          empId: "EMP-20260004",
          status: "approved",
          reason: "13th-month pay computation and BIR annualization reconciliation.",
          decisionRemarks: "Approved for Dec 1st cut-off payroll.",
          submittedAt: "2026-12-06T08:00:00Z",
          slots: [
            {
              date: "2026-12-05",
              startTime: "09:00:00",
              endTime: "14:00:00",
              breakSeconds: 3600,
              requestedSeconds: 14400,
            },
          ],
          approvals: [
            {
              seq: 1,
              approverId: "EMP-20260002",
              status: "approved",
              remarks: "Approved for Dec 1st cut-off payroll.",
              actedAt: "2026-12-07T02:20:00Z",
            },
          ],
        },
        {
          empId: "EMP-20260007",
          status: "approved",
          reason: "End-to-end Playwright regression suite execution prior to v2.4 release.",
          decisionRemarks: "Approved.",
          submittedAt: "2026-12-04T11:00:00Z",
          slots: [
            {
              date: "2026-12-03",
              startTime: "17:30:00",
              endTime: "20:00:00",
              breakSeconds: 0,
              requestedSeconds: 9000,
            },
          ],
          approvals: [
            {
              seq: 1,
              approverId: "EMP-20260003",
              status: "approved",
              remarks: "Confirmed QA sign-off.",
              actedAt: "2026-12-04T12:15:00Z",
            },
            {
              seq: 2,
              approverId: "EMP-20260002",
              status: "approved",
              remarks: "Approved.",
              actedAt: "2026-12-05T01:40:00Z",
            },
          ],
        },
        {
          empId: "EMP-20260011",
          status: "disapproved",
          reason: "Optional refactoring of local dev seed scripts.",
          decisionRemarks: "Non-urgent work; please schedule within regular sprint hours.",
          submittedAt: "2026-12-08T11:20:00Z",
          slots: [
            {
              date: "2026-12-08",
              startTime: "17:30:00",
              endTime: "19:30:00",
              breakSeconds: 0,
              requestedSeconds: 7200,
            },
          ],
          approvals: [
            {
              seq: 1,
              approverId: "EMP-20260003",
              status: "disapproved",
              remarks: "Non-urgent work; please schedule within regular sprint hours.",
              actedAt: "2026-12-09T01:00:00Z",
            },
            { seq: 2, approverId: "EMP-20260001", status: "pending", remarks: null, actedAt: null },
          ],
        },
      ];

      for (const ot of sampleOts) {
        if (existingOtKeys.has(`${ot.empId}::${ot.reason}`)) continue;
        const [created] = await db
          .insert(overtimeApplications)
          .values({
            employeeId: ot.empId,
            filedByUserId: userByEmpId.get(ot.empId)?.id ?? anyAdminUserId,
            reason: ot.reason,
            status: ot.status,
            autoApproved: false,
            decisionRemarks: ot.decisionRemarks,
            submittedAt: new Date(ot.submittedAt),
          })
          .returning();
        if (!created) continue;

        await db
          .insert(overtimeApplicationDetails)
          .values(ot.slots.map((s) => ({ overtimeApplicationId: created.id, ...s })));

        await db.insert(applicationApprovals).values(
          ot.approvals.map((a) => ({
            employeeId: ot.empId,
            applicationType: "overtime",
            applicationId: created.id,
            approverId: a.approverId,
            sequence: a.seq,
            status: a.status,
            remarks: a.remarks,
            actedAt: a.actedAt ? new Date(a.actedAt) : null,
            actedByUserId: a.actedAt ? (userByEmpId.get(a.approverId)?.id ?? anyAdminUserId) : null,
          })),
        );
      }
    }

    // -------------------------------------------------------------------------
    // 12. Official Business & WFH Applications
    // -------------------------------------------------------------------------
    const existingObs = await db
      .select({
        employeeId: officialBusinessApplications.employeeId,
        reason: officialBusinessApplications.reason,
      })
      .from(officialBusinessApplications);
    const existingObKeys = new Set(existingObs.map((r) => `${r.employeeId}::${r.reason}`));
    {
      const sampleObs = [
        {
          empId: "EMP-20260010",
          obType: "ob",
          destination: "Meridian Air HQ — Bonifacio Global City",
          reason: "Quarterly executive business review and enterprise SLA renewal presentation.",
          status: "pending",
          decisionRemarks: null,
          submittedAt: "2026-12-11T03:00:00Z",
          slots: [{ date: "2026-12-16", startTime: "09:00:00", endTime: "16:30:00" }],
          approvals: [
            { seq: 1, approverId: "EMP-20260001", status: "pending", remarks: null, actedAt: null },
            { seq: 2, approverId: "EMP-20260002", status: "pending", remarks: null, actedAt: null },
          ],
        },
        {
          empId: "EMP-20260006",
          obType: "wfh",
          destination: null,
          reason: "Remote deep-work sprint for Q4 UI kit delivery.",
          status: "approved",
          decisionRemarks: "Approved remote days.",
          submittedAt: "2026-12-07T02:20:00Z",
          slots: [
            { date: "2026-12-09", startTime: "10:00:00", endTime: "19:00:00" },
            { date: "2026-12-10", startTime: "10:00:00", endTime: "19:00:00" },
          ],
          approvals: [
            {
              seq: 1,
              approverId: "EMP-20260003",
              status: "approved",
              remarks: "All good.",
              actedAt: "2026-12-07T04:00:00Z",
            },
            {
              seq: 2,
              approverId: "EMP-20260001",
              status: "approved",
              remarks: "Approved remote days.",
              actedAt: "2026-12-07T06:30:00Z",
            },
          ],
        },
        {
          empId: "EMP-20260008",
          obType: "ob",
          destination: "SSS & PhilHealth Makati Branch",
          reason:
            "Submission of Q4 statutory remittance documents and newly hired employee registrations.",
          status: "approved",
          decisionRemarks: "Keep official receipts for finance filing.",
          submittedAt: "2026-12-03T01:15:00Z",
          slots: [{ date: "2026-12-04", startTime: "08:30:00", endTime: "12:00:00" }],
          approvals: [
            {
              seq: 1,
              approverId: "EMP-20260002",
              status: "approved",
              remarks: "Keep official receipts for finance filing.",
              actedAt: "2026-12-03T02:00:00Z",
            },
          ],
        },
        {
          empId: "EMP-20260009",
          obType: "wfh",
          destination: null,
          reason: "User research interviews with Singapore and Cebu stakeholders.",
          status: "pending",
          decisionRemarks: null,
          submittedAt: "2026-12-13T05:45:00Z",
          slots: [{ date: "2026-12-15", startTime: "10:00:00", endTime: "19:00:00" }],
          approvals: [
            { seq: 1, approverId: "EMP-20260001", status: "pending", remarks: null, actedAt: null },
          ],
        },
        {
          empId: "EMP-20260012",
          obType: "ob",
          destination: "Halcyon Freight Warehouse — Mandaue",
          reason: "Onsite biometric hardware onboarding and support handoff.",
          status: "cancelled",
          decisionRemarks: "Client rescheduled visit to January.",
          submittedAt: "2026-12-09T04:00:00Z",
          slots: [{ date: "2026-12-12", startTime: "09:00:00", endTime: "15:00:00" }],
          approvals: [
            { seq: 1, approverId: "EMP-20260010", status: "pending", remarks: null, actedAt: null },
            { seq: 2, approverId: "EMP-20260002", status: "pending", remarks: null, actedAt: null },
          ],
        },
      ];

      for (const ob of sampleObs) {
        if (existingObKeys.has(`${ob.empId}::${ob.reason}`)) continue;
        const [created] = await db
          .insert(officialBusinessApplications)
          .values({
            employeeId: ob.empId,
            filedByUserId: userByEmpId.get(ob.empId)?.id ?? anyAdminUserId,
            obType: ob.obType,
            destination: ob.destination,
            reason: ob.reason,
            status: ob.status,
            autoApproved: false,
            decisionRemarks: ob.decisionRemarks,
            submittedAt: new Date(ob.submittedAt),
          })
          .returning();
        if (!created) continue;

        await db
          .insert(officialBusinessApplicationDetails)
          .values(ob.slots.map((s) => ({ officialBusinessApplicationId: created.id, ...s })));

        await db.insert(applicationApprovals).values(
          ob.approvals.map((a) => ({
            employeeId: ob.empId,
            applicationType: "official_business",
            applicationId: created.id,
            approverId: a.approverId,
            sequence: a.seq,
            status: a.status,
            remarks: a.remarks,
            actedAt: a.actedAt ? new Date(a.actedAt) : null,
            actedByUserId: a.actedAt ? (userByEmpId.get(a.approverId)?.id ?? anyAdminUserId) : null,
          })),
        );
      }
    }

    // -------------------------------------------------------------------------
    // 13. Attendance Correction Applications
    // -------------------------------------------------------------------------
    const existingCorrs = await db
      .select({
        employeeId: correctionApplications.employeeId,
        reason: correctionApplications.reason,
      })
      .from(correctionApplications);
    const existingCorrKeys = new Set(existingCorrs.map((r) => `${r.employeeId}::${r.reason}`));
    {
      const sampleCorrs = [
        {
          empId: "EMP-20260005",
          status: "pending",
          reason:
            "BGC lobby biometric terminal was offline during evening egress; security logbook confirms 7:05 PM exit.",
          decisionRemarks: null,
          submittedAt: "2026-12-12T01:20:00Z",
          details: [
            {
              date: "2026-12-11",
              oldAmIn: "09:58:00",
              oldAmOut: null,
              oldPmIn: null,
              oldPmOut: null,
              amIn: "09:58:00",
              amOut: null,
              pmIn: null,
              pmOut: "19:05:00",
            },
          ],
          approvals: [
            { seq: 1, approverId: "EMP-20260003", status: "pending", remarks: null, actedAt: null },
            { seq: 2, approverId: "EMP-20260001", status: "pending", remarks: null, actedAt: null },
          ],
        },
        {
          empId: "EMP-20260008",
          status: "approved",
          reason: "Forgot to tap biometric scanner upon arriving from morning bank errand.",
          decisionRemarks: "Verified against HR front-desk log.",
          submittedAt: "2026-12-05T02:10:00Z",
          details: [
            {
              date: "2026-12-04",
              oldAmIn: "08:27:00",
              oldAmOut: null,
              oldPmIn: null,
              oldPmOut: "17:01:00",
              amIn: "08:00:00",
              amOut: null,
              pmIn: null,
              pmOut: "17:01:00",
            },
          ],
          approvals: [
            {
              seq: 1,
              approverId: "EMP-20260002",
              status: "approved",
              remarks: "Verified against HR front-desk log.",
              actedAt: "2026-12-05T04:00:00Z",
            },
          ],
        },
        {
          empId: "EMP-20260004",
          status: "pending",
          reason: "Attended Makati payroll bank accreditation meeting after 4:15 PM exit.",
          decisionRemarks: null,
          submittedAt: "2026-12-11T01:45:00Z",
          details: [
            {
              date: "2026-12-10",
              oldAmIn: "07:50:00",
              oldAmOut: null,
              oldPmIn: null,
              oldPmOut: "16:15:00",
              amIn: "07:50:00",
              amOut: null,
              pmIn: null,
              pmOut: "17:10:00",
            },
          ],
          approvals: [
            { seq: 1, approverId: "EMP-20260002", status: "pending", remarks: null, actedAt: null },
          ],
        },
        {
          empId: "EMP-20260007",
          status: "disapproved",
          reason: "Duplicate submission for Dec 3 punch adjustment.",
          decisionRemarks: "Biometric log is already complete for Dec 3.",
          submittedAt: "2026-12-04T09:00:00Z",
          details: [
            {
              date: "2026-12-03",
              oldAmIn: "07:57:00",
              oldAmOut: null,
              oldPmIn: null,
              oldPmOut: "17:04:00",
              amIn: "07:55:00",
              amOut: null,
              pmIn: null,
              pmOut: "17:04:00",
            },
          ],
          approvals: [
            {
              seq: 1,
              approverId: "EMP-20260003",
              status: "disapproved",
              remarks: "Biometric log is already complete for Dec 3.",
              actedAt: "2026-12-04T10:15:00Z",
            },
            { seq: 2, approverId: "EMP-20260002", status: "pending", remarks: null, actedAt: null },
          ],
        },
      ];

      for (const corr of sampleCorrs) {
        if (existingCorrKeys.has(`${corr.empId}::${corr.reason}`)) continue;
        const [created] = await db
          .insert(correctionApplications)
          .values({
            employeeId: corr.empId,
            filedByUserId: userByEmpId.get(corr.empId)?.id ?? anyAdminUserId,
            reason: corr.reason,
            status: corr.status,
            autoApproved: false,
            decisionRemarks: corr.decisionRemarks,
            submittedAt: new Date(corr.submittedAt),
          })
          .returning();
        if (!created) continue;

        await db
          .insert(correctionApplicationDetails)
          .values(corr.details.map((d) => ({ correctionApplicationId: created.id, ...d })));

        await db.insert(applicationApprovals).values(
          corr.approvals.map((a) => ({
            employeeId: corr.empId,
            applicationType: "correction",
            applicationId: created.id,
            approverId: a.approverId,
            sequence: a.seq,
            status: a.status,
            remarks: a.remarks,
            actedAt: a.actedAt ? new Date(a.actedAt) : null,
            actedByUserId: a.actedAt ? (userByEmpId.get(a.approverId)?.id ?? anyAdminUserId) : null,
          })),
        );
      }
    }

    // -------------------------------------------------------------------------
    // 14. Holiday Calendar & Work Suspensions (2026)
    // -------------------------------------------------------------------------
    const existingHolidays = await db
      .select({ title: holidays.title, dateFrom: holidays.dateFrom })
      .from(holidays);
    const existingHolidayKeys = new Set(
      existingHolidays.map((h) => `${h.dateFrom}::${h.title.toLowerCase()}`),
    );

    const sampleHolidays = [
      {
        title: "New Year's Day",
        holidayType: "regular_holiday",
        dateFrom: "2026-01-01",
        dateTo: "2026-01-01",
        allDay: true,
        startTime: null,
        endTime: null,
        officeId: null,
        locationLabel: "Nationwide · Proclamation No. 727",
        payMultiplier: "2.00",
        isRecurring: true,
        isPaid: true,
        remarks: "Nationwide regular holiday",
      },
      {
        title: "Chinese New Year",
        holidayType: "special_non_working",
        dateFrom: "2026-02-17",
        dateTo: "2026-02-17",
        allDay: true,
        startTime: null,
        endTime: null,
        officeId: null,
        locationLabel: "Nationwide",
        payMultiplier: "1.30",
        isRecurring: false,
        isPaid: true,
        remarks: "Special non-working day",
      },
      {
        title: "Cebu City Charter Day",
        holidayType: "company_holiday",
        dateFrom: "2026-02-24",
        dateTo: "2026-02-24",
        allDay: true,
        startTime: null,
        endTime: null,
        officeId: officeId("CEB-HUB"),
        locationLabel: "Cebu IT Park Delivery Center · RA 7287",
        payMultiplier: "1.30",
        isRecurring: true,
        isPaid: true,
        remarks: "Local non-working holiday applicable to Cebu Delivery Center personnel",
      },
      {
        title: "EDSA People Power Anniversary",
        holidayType: "special_working",
        dateFrom: "2026-02-25",
        dateTo: "2026-02-25",
        allDay: true,
        startTime: null,
        endTime: null,
        officeId: null,
        locationLabel: "Nationwide",
        payMultiplier: "1.00",
        isRecurring: true,
        isPaid: true,
        remarks: "Special working day observance",
      },
      {
        title: "Maundy Thursday & Good Friday",
        holidayType: "regular_holiday",
        dateFrom: "2026-04-02",
        dateTo: "2026-04-03",
        allDay: true,
        startTime: null,
        endTime: null,
        officeId: null,
        locationLabel: "Nationwide · Holy Week",
        payMultiplier: "2.00",
        isRecurring: false,
        isPaid: true,
        remarks: "Holy Week regular holidays",
      },
      {
        title: "Black Saturday",
        holidayType: "special_non_working",
        dateFrom: "2026-04-04",
        dateTo: "2026-04-04",
        allDay: true,
        startTime: null,
        endTime: null,
        officeId: null,
        locationLabel: "Nationwide · Holy Week",
        payMultiplier: "1.30",
        isRecurring: false,
        isPaid: true,
        remarks: "Holy Week special non-working day",
      },
      {
        title: "Araw ng Kagitingan",
        holidayType: "regular_holiday",
        dateFrom: "2026-04-09",
        dateTo: "2026-04-09",
        allDay: true,
        startTime: null,
        endTime: null,
        officeId: null,
        locationLabel: "Nationwide",
        payMultiplier: "2.00",
        isRecurring: true,
        isPaid: true,
        remarks: "Day of Valor",
      },
      {
        title: "Labor Day",
        holidayType: "regular_holiday",
        dateFrom: "2026-05-01",
        dateTo: "2026-05-01",
        allDay: true,
        startTime: null,
        endTime: null,
        officeId: null,
        locationLabel: "Nationwide",
        payMultiplier: "2.00",
        isRecurring: true,
        isPaid: true,
        remarks: "International Workers' Day",
      },
      {
        title: "Makati Founding Anniversary",
        holidayType: "company_holiday",
        dateFrom: "2026-06-01",
        dateTo: "2026-06-01",
        allDay: true,
        startTime: null,
        endTime: null,
        officeId: officeId("HQ-MNL"),
        locationLabel: "Makati Head Office · Ayala Ave",
        payMultiplier: "1.30",
        isRecurring: true,
        isPaid: true,
        remarks: "Local charter holiday for Makati HQ staff",
      },
      {
        title: "Independence Day",
        holidayType: "regular_holiday",
        dateFrom: "2026-06-12",
        dateTo: "2026-06-12",
        allDay: true,
        startTime: null,
        endTime: null,
        officeId: null,
        locationLabel: "Nationwide",
        payMultiplier: "2.00",
        isRecurring: true,
        isPaid: true,
        remarks: "128th Philippine Independence Day",
      },
      {
        title: "Ninoy Aquino Day",
        holidayType: "special_non_working",
        dateFrom: "2026-08-21",
        dateTo: "2026-08-21",
        allDay: true,
        startTime: null,
        endTime: null,
        officeId: null,
        locationLabel: "Nationwide",
        payMultiplier: "1.30",
        isRecurring: true,
        isPaid: true,
        remarks: "Nationwide special non-working day",
      },
      {
        title: "National Heroes Day",
        holidayType: "regular_holiday",
        dateFrom: "2026-08-31",
        dateTo: "2026-08-31",
        allDay: true,
        startTime: null,
        endTime: null,
        officeId: null,
        locationLabel: "Nationwide",
        payMultiplier: "2.00",
        isRecurring: false,
        isPaid: true,
        remarks: "Last Monday of August",
      },
      {
        title: "All Saints' Day",
        holidayType: "special_non_working",
        dateFrom: "2026-11-01",
        dateTo: "2026-11-01",
        allDay: true,
        startTime: null,
        endTime: null,
        officeId: null,
        locationLabel: "Nationwide",
        payMultiplier: "1.30",
        isRecurring: true,
        isPaid: true,
        remarks: "Undas observance",
      },
      {
        title: "All Souls' Day",
        holidayType: "special_non_working",
        dateFrom: "2026-11-02",
        dateTo: "2026-11-02",
        allDay: true,
        startTime: null,
        endTime: null,
        officeId: null,
        locationLabel: "Nationwide",
        payMultiplier: "1.30",
        isRecurring: true,
        isPaid: true,
        remarks: "Additional special non-working day",
      },
      {
        title: "Astraea Founding Anniversary",
        holidayType: "company_holiday",
        dateFrom: "2026-11-16",
        dateTo: "2026-11-16",
        allDay: true,
        startTime: null,
        endTime: null,
        officeId: null,
        locationLabel: "All Offices · HR Memo 2026-14",
        payMultiplier: "1.00",
        isRecurring: true,
        isPaid: true,
        remarks: "Company-wide paid anniversary holiday",
      },
      {
        title: "Bonifacio Day",
        holidayType: "regular_holiday",
        dateFrom: "2026-11-30",
        dateTo: "2026-11-30",
        allDay: true,
        startTime: null,
        endTime: null,
        officeId: null,
        locationLabel: "Nationwide",
        payMultiplier: "2.00",
        isRecurring: true,
        isPaid: true,
        remarks: "Nationwide regular holiday",
      },
      {
        title: "Feast of the Immaculate Conception",
        holidayType: "special_non_working",
        dateFrom: "2026-12-08",
        dateTo: "2026-12-08",
        allDay: true,
        startTime: null,
        endTime: null,
        officeId: null,
        locationLabel: "Nationwide · RA 10966",
        payMultiplier: "1.30",
        isRecurring: true,
        isPaid: true,
        remarks: "Special non-working holiday across all offices",
      },
      {
        title: "Q4 All-Hands & Early Dismissal",
        holidayType: "work_suspension",
        dateFrom: "2026-12-18",
        dateTo: "2026-12-18",
        allDay: false,
        startTime: "14:00:00",
        endTime: "18:00:00",
        officeId: null,
        locationLabel: "All Offices · Executive Memo 2026-19",
        payMultiplier: "1.00",
        isRecurring: false,
        isPaid: true,
        remarks: "Afternoon work suspension for year-end townhall celebration",
      },
      {
        title: "BGC Facility Power Maintenance",
        holidayType: "work_suspension",
        dateFrom: "2026-12-21",
        dateTo: "2026-12-21",
        allDay: false,
        startTime: "15:00:00",
        endTime: "19:00:00",
        officeId: officeId("BGC-LAB"),
        locationLabel: "BGC Engineering Studio",
        payMultiplier: "1.00",
        isRecurring: false,
        isPaid: true,
        remarks: "Building electrical switchover; BGC onsite shifts released at 3:00 PM",
      },
      {
        title: "Christmas Eve",
        holidayType: "special_non_working",
        dateFrom: "2026-12-24",
        dateTo: "2026-12-24",
        allDay: true,
        startTime: null,
        endTime: null,
        officeId: null,
        locationLabel: "Nationwide",
        payMultiplier: "1.30",
        isRecurring: true,
        isPaid: true,
        remarks: "Special non-working day",
      },
      {
        title: "Christmas Day",
        holidayType: "regular_holiday",
        dateFrom: "2026-12-25",
        dateTo: "2026-12-25",
        allDay: true,
        startTime: null,
        endTime: null,
        officeId: null,
        locationLabel: "Nationwide",
        payMultiplier: "2.00",
        isRecurring: true,
        isPaid: true,
        remarks: "Nationwide regular holiday",
      },
      {
        title: "Year-End Wellness Shutdown",
        holidayType: "company_holiday",
        dateFrom: "2026-12-28",
        dateTo: "2026-12-29",
        allDay: true,
        startTime: null,
        endTime: null,
        officeId: null,
        locationLabel: "All Offices · People & Culture",
        payMultiplier: "1.00",
        isRecurring: false,
        isPaid: true,
        remarks: "Two-day company-sponsored year-end recharge break",
      },
      {
        title: "Rizal Day",
        holidayType: "regular_holiday",
        dateFrom: "2026-12-30",
        dateTo: "2026-12-30",
        allDay: true,
        startTime: null,
        endTime: null,
        officeId: null,
        locationLabel: "Nationwide",
        payMultiplier: "2.00",
        isRecurring: true,
        isPaid: true,
        remarks: "Nationwide regular holiday",
      },
      {
        title: "Last Day of the Year",
        holidayType: "special_non_working",
        dateFrom: "2026-12-31",
        dateTo: "2026-12-31",
        allDay: true,
        startTime: null,
        endTime: null,
        officeId: null,
        locationLabel: "Nationwide",
        payMultiplier: "1.30",
        isRecurring: true,
        isPaid: true,
        remarks: "New Year's Eve special non-working day",
      },
    ];

    const newHolidays = sampleHolidays.filter(
      (h) => !existingHolidayKeys.has(`${h.dateFrom}::${h.title.toLowerCase()}`),
    );
    if (newHolidays.length > 0) {
      await db.insert(holidays).values(
        newHolidays.map((h) => ({
          ...h,
          isActive: true,
          createdByUserId: anyAdminUserId,
        })),
      );
    }

    // Reusable Holiday Setup Catalog templates (idempotent by lowercase name)
    const existingTemplateRows = await db
      .select({ name: holidayTemplates.name })
      .from(holidayTemplates);
    const existingTemplateKeys = new Set(
      existingTemplateRows.map((t) => t.name.trim().toLowerCase()),
    );

    const sampleHolidayTemplates = [
      {
        name: "New Year's Day",
        holidayType: "regular_holiday",
        isPaid: true,
        payMultiplier: "2.00",
        allDay: true,
        startTime: null,
        endTime: null,
        isRecurring: true,
        locationLabel: "Nationwide",
        remarks: "Nationwide regular holiday (200% daily rate if worked)",
      },
      {
        name: "Labor Day",
        holidayType: "regular_holiday",
        isPaid: true,
        payMultiplier: "2.00",
        allDay: true,
        startTime: null,
        endTime: null,
        isRecurring: true,
        locationLabel: "Nationwide",
        remarks: "Nationwide regular holiday",
      },
      {
        name: "Independence Day",
        holidayType: "regular_holiday",
        isPaid: true,
        payMultiplier: "2.00",
        allDay: true,
        startTime: null,
        endTime: null,
        isRecurring: true,
        locationLabel: "Nationwide",
        remarks: "Philippine Independence Day — regular holiday",
      },
      {
        name: "Christmas Day",
        holidayType: "regular_holiday",
        isPaid: true,
        payMultiplier: "2.00",
        allDay: true,
        startTime: null,
        endTime: null,
        isRecurring: true,
        locationLabel: "Nationwide",
        remarks: "Nationwide regular holiday",
      },
      {
        name: "Rizal Day",
        holidayType: "regular_holiday",
        isPaid: true,
        payMultiplier: "2.00",
        allDay: true,
        startTime: null,
        endTime: null,
        isRecurring: true,
        locationLabel: "Nationwide",
        remarks: "Nationwide regular holiday",
      },
      {
        name: "All Saints' Day",
        holidayType: "special_non_working",
        isPaid: true,
        payMultiplier: "1.30",
        allDay: true,
        startTime: null,
        endTime: null,
        isRecurring: true,
        locationLabel: "Nationwide",
        remarks: "Special non-working day (130% if worked)",
      },
      {
        name: "Special Non-Working Day (No Work, No Pay)",
        holidayType: "special_non_working",
        isPaid: false,
        payMultiplier: "1.30",
        allDay: true,
        startTime: null,
        endTime: null,
        isRecurring: false,
        locationLabel: "Nationwide",
        remarks: "Standard statutory no-work-no-pay special non-working day",
      },
      {
        name: "Special Working Day",
        holidayType: "special_working",
        isPaid: true,
        payMultiplier: "1.00",
        allDay: true,
        startTime: null,
        endTime: null,
        isRecurring: false,
        locationLabel: "Nationwide",
        remarks: "Regular work day observance (100% normal rate)",
      },
      {
        name: "Company Anniversary / Foundation Day",
        holidayType: "company_holiday",
        isPaid: true,
        payMultiplier: "1.00",
        allDay: true,
        startTime: null,
        endTime: null,
        isRecurring: true,
        locationLabel: "All Offices",
        remarks: "Company-granted paid holiday",
      },
      {
        name: "Typhoon / Inclement Weather Work Suspension (With Pay)",
        holidayType: "work_suspension",
        isPaid: true,
        payMultiplier: "1.00",
        allDay: true,
        startTime: null,
        endTime: null,
        isRecurring: false,
        locationLabel: "NCR / Affected Offices",
        remarks: "Full-day paid work suspension due to severe weather",
      },
      {
        name: "Half-Day Afternoon Work Suspension (With Pay)",
        holidayType: "work_suspension",
        isPaid: true,
        payMultiplier: "1.00",
        allDay: false,
        startTime: "13:00:00",
        endTime: "17:00:00",
        isRecurring: false,
        locationLabel: "Affected Offices",
        remarks: "Early dismissal / afternoon suspension with pay",
      },
      {
        name: "Unpaid Force Majeure Work Suspension",
        holidayType: "work_suspension",
        isPaid: false,
        payMultiplier: "0.00",
        allDay: true,
        startTime: null,
        endTime: null,
        isRecurring: false,
        locationLabel: "Affected Offices",
        remarks: "Unpaid suspension unless offset by leave credits",
      },
    ];

    const newTemplates = sampleHolidayTemplates.filter(
      (t) => !existingTemplateKeys.has(t.name.trim().toLowerCase()),
    );
    if (newTemplates.length > 0) {
      await db.insert(holidayTemplates).values(
        newTemplates.map((t) => ({
          ...t,
          isActive: true,
        })),
      );
    }

    // Print concise summary of table counts
    const [
      empCount,
      userCount,
      roleCount,
      refCount,
      officeCount,
      deptCount,
      policyCount,
      schedCount,
      cutOffCount,
      holidayCount,
      logCount,
      approverCount,
      otCount,
      obCount,
      corrCount,
      leaveCount,
    ] = await Promise.all([
      db.select({ c: sql<number>`count(*)::int` }).from(employees),
      db.select({ c: sql<number>`count(*)::int` }).from(users),
      db.select({ c: sql<number>`count(*)::int` }).from(roles),
      db.select({ c: sql<number>`count(*)::int` }).from(setupReferenceItems),
      db.select({ c: sql<number>`count(*)::int` }).from(offices),
      db.select({ c: sql<number>`count(*)::int` }).from(departments),
      db.select({ c: sql<number>`count(*)::int` }).from(attendancePolicies),
      db.select({ c: sql<number>`count(*)::int` }).from(schedules),
      db.select({ c: sql<number>`count(*)::int` }).from(cutOffs),
      db.select({ c: sql<number>`count(*)::int` }).from(holidays),
      db.select({ c: sql<number>`count(*)::int` }).from(employeeLogs),
      db.select({ c: sql<number>`count(*)::int` }).from(approverSetups),
      db.select({ c: sql<number>`count(*)::int` }).from(overtimeApplications),
      db.select({ c: sql<number>`count(*)::int` }).from(officialBusinessApplications),
      db.select({ c: sql<number>`count(*)::int` }).from(correctionApplications),
      db.select({ c: sql<number>`count(*)::int` }).from(leaveApplications),
    ]);

    // Ensure seeded users list is referenced cleanly
    const seededEmails = await db
      .select({ email: users.email, employeeId: users.employeeId })
      .from(users)
      .where(
        inArray(users.email, [
          "marco.villanueva@astraea.ph",
          "camille.mendoza@astraea.ph",
          "paolo.soriano@astraea.ph",
          "gabriel.tan@astraea.ph",
        ]),
      );

    console.log("Seed complete! Current table totals:");
    console.log(`  Roles: ${roleCount[0]?.c ?? 0}`);
    console.log(`  Users: ${userCount[0]?.c ?? 0}`);
    console.log(`  Employees (201): ${empCount[0]?.c ?? 0}`);
    console.log(`  Reference Items: ${refCount[0]?.c ?? 0}`);
    console.log(`  Offices / Departments: ${officeCount[0]?.c ?? 0} / ${deptCount[0]?.c ?? 0}`);
    console.log(`  Attendance Policies: ${policyCount[0]?.c ?? 0}`);
    console.log(`  Schedules: ${schedCount[0]?.c ?? 0}`);
    console.log(`  Cut-Off Calendars: ${cutOffCount[0]?.c ?? 0}`);
    console.log(`  Holidays & Suspensions: ${holidayCount[0]?.c ?? 0}`);
    console.log(`  Attendance Logs: ${logCount[0]?.c ?? 0}`);
    console.log(`  Approver Setup Rows: ${approverCount[0]?.c ?? 0}`);
    console.log(`  Overtime Applications: ${otCount[0]?.c ?? 0}`);
    console.log(`  Official Business / WFH: ${obCount[0]?.c ?? 0}`);
    console.log(`  Attendance Corrections: ${corrCount[0]?.c ?? 0}`);
    console.log(`  Leave Applications: ${leaveCount[0]?.c ?? 0}`);
    console.log("\nSample logins (password: Password123!):");
    for (const u of seededEmails) {
      console.log(`  - ${u.email} (${u.employeeId ?? "no emp id"})`);
    }
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
