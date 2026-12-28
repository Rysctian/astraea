import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { EmployeePortalHomePage } from "./employee-portal-home";
import { EmployeePortalProfilePage } from "./employee-portal-profile";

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

vi.mock("@/lib/api", () => ({
  api: {
    authMe: vi.fn().mockResolvedValue({
      user: {
        id: "550e8400-e29b-41d4-a716-446655440002",
        employeeId: "EMP-20260003",
        roleId: 3,
        name: "Paolo Soriano",
        email: "paolo.soriano@astraea.ph",
        createdAt: "2026-11-27T00:00:00.000Z",
        updatedAt: "2026-11-27T00:00:00.000Z",
      },
    }),
    getEmployee: vi.fn().mockResolvedValue({
      employee: {
        id: 3,
        employeeId: "EMP-20260003",
        type: "employee",
        office: "BGC Studio",
        department: "Engineering",
        division: "Product Engineering",
        section: null,
        position: "Engineering Manager",
        reportsToEmployeeId: "EMP-20260001",
        firstName: "Paolo",
        middleName: "Cruz",
        lastName: "Soriano",
        nameExtension: null,
        birthDate: "1990-05-14",
        birthPlace: "Makati City",
        gender: "MALE",
        civilStatus: "MARRIED",
        bloodType: "O+",
        country: "Philippines",
        nationality: "Filipino",
        citizenship: "Filipino",
        religion: null,
        disabilityType: null,
        educationalAttainment: "BACHELORS",
        degreeCourse: "BS Computer Science",
        languages: ["English", "Filipino"],
        personalEmail: "paolo@example.com",
        mobileNo: "09171234567",
        telephoneNo: null,
        currentAddress: "BGC, Taguig",
        emergencyContactName: "Ana Soriano",
        emergencyContactRelationship: "SPOUSE",
        emergencyContactNo: "09179998888",
        employmentStatus: "ACTIVE",
        employeeCategory: "EXECUTIVE",
        appointmentType: "PERMANENT",
        employmentClassification: "FULL_TIME",
        workArrangement: "HYBRID",
        workEmail: "paolo.soriano@astraea.ph",
        dateHired: "2022-03-01",
        regularizationDate: "2022-09-01",
        separationType: null,
        separationReason: null,
        separationDate: null,
        tinNo: "123-456-789-000",
        sssNo: "34-1234567-8",
        philhealthNo: null,
        pagibigNo: null,
        createdAt: "2026-11-27T00:00:00.000Z",
        updatedAt: "2026-11-27T00:00:00.000Z",
      },
      supervisor: {
        employeeId: "EMP-20260001",
        firstName: "Marco",
        lastName: "Villanueva",
        position: "VP of Engineering",
      },
      account: {
        id: "550e8400-e29b-41d4-a716-446655440002",
        employeeId: "EMP-20260003",
        roleId: 3,
        name: "Paolo Soriano",
        email: "paolo.soriano@astraea.ph",
        createdAt: "2026-11-27T00:00:00.000Z",
        updatedAt: "2026-11-27T00:00:00.000Z",
      },
    }),
    getMyLeaveCredits: vi.fn().mockResolvedValue([
      {
        id: 1,
        employeeId: "EMP-20260003",
        employeeName: "Paolo Soriano",
        employeeDepartment: "Engineering",
        leaveTypeId: 1,
        leaveTypeCode: "VL",
        leaveTypeName: "Vacation Leave",
        isPaid: true,
        year: 2026,
        allocatedCredits: 15,
        usedCredits: 2,
        pendingCredits: 1,
        availableCredits: 12,
        updatedAt: "2026-12-01T00:00:00.000Z",
      },
    ]),
    listEmployeeSchedules: vi.fn().mockResolvedValue({
      data: [
        {
          id: 10,
          employeeId: "EMP-20260003",
          employeeName: "Paolo Soriano",
          scheduleId: 1,
          scheduleName: "Tech Flex 10-7",
          scheduleTimezone: "Asia/Manila",
          effectiveFrom: "2026-01-01",
          effectiveTo: null,
          isCurrent: true,
          isFuture: false,
          createdAt: "2026-01-01T00:00:00.000Z",
          updatedAt: "2026-01-01T00:00:00.000Z",
        },
      ],
      meta: { total: 1, page: 1, pageSize: 10, totalPages: 1 },
    }),
    listHolidays: vi.fn().mockResolvedValue({
      data: [
        {
          id: 1,
          title: "Christmas Day",
          holidayType: "regular_holiday",
          dateFrom: "2026-12-25",
          dateTo: "2026-12-25",
          allDay: true,
          startTime: null,
          endTime: null,
          officeId: null,
          officeCode: null,
          officeName: null,
          locationLabel: "Nationwide",
          payMultiplier: "2.00",
          isRecurring: true,
          isPaid: true,
          remarks: null,
          isActive: true,
          createdByUserId: null,
          createdAt: "2026-12-01T00:00:00.000Z",
          updatedAt: "2026-12-01T00:00:00.000Z",
        },
      ],
      meta: { total: 1, page: 1, pageSize: 5, totalPages: 1 },
      summary: {
        total: 1,
        regularHoliday: 1,
        specialNonWorking: 0,
        specialWorking: 0,
        companyHoliday: 0,
        workSuspension: 0,
      },
    }),
    listOvertimeApplications: vi.fn().mockImplementation(async (q: { scope?: string }) => {
      if (q.scope === "approvals") {
        return {
          data: [
            {
              id: 50,
              employeeId: "EMP-20260005",
              employeeName: "Gabriel Tan",
              employeeDepartment: "Engineering",
              employeePosition: "Senior Backend Engineer",
              filedByUserId: null,
              filedByName: null,
              reason: "Database migration",
              status: "pending",
              autoApproved: false,
              decisionRemarks: null,
              submittedAt: "2026-12-12T10:30:00Z",
              totalRequestedSeconds: 10800,
              totalBreakSeconds: 0,
              slotCount: 1,
              details: [],
              approvals: [],
              canApprove: true,
              canDisapprove: true,
              canCancel: false,
              canEdit: false,
              lastEditedByName: null,
              lastEditedAt: null,
              auditTrail: [],
              createdAt: "2026-12-12T10:30:00Z",
              updatedAt: "2026-12-12T10:30:00Z",
            },
          ],
          meta: { total: 1, page: 1, pageSize: 4, totalPages: 1 },
        };
      }
      return { data: [], meta: { total: 0, page: 1, pageSize: 4, totalPages: 1 } };
    }),
    listOfficialBusinessApplications: vi
      .fn()
      .mockResolvedValue({ data: [], meta: { total: 0, page: 1, pageSize: 4, totalPages: 1 } }),
    listCorrectionApplications: vi
      .fn()
      .mockResolvedValue({ data: [], meta: { total: 0, page: 1, pageSize: 4, totalPages: 1 } }),
    listLeaveApplications: vi
      .fn()
      .mockResolvedValue({ data: [], meta: { total: 0, page: 1, pageSize: 4, totalPages: 1 } }),
  },
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

function withQuery(ui: ReactNode) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>);
}

describe("Employee Portal Pages", () => {
  it("renders EmployeePortalHomePage with quick-apply actions, leave credits, and Manage Request queue", async () => {
    withQuery(<EmployeePortalHomePage />);

    expect(await screen.findByText(/paolo/i)).toBeInTheDocument();
    expect(screen.getByText("Apply Leave")).toBeInTheDocument();
    expect(screen.getByText("File Overtime")).toBeInTheDocument();
    expect(await screen.findByText("Gabriel Tan")).toBeInTheDocument();
    expect(screen.getAllByText("Christmas Day").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText("Vacation Leave")).toBeInTheDocument();
  });

  it("renders read-only 201 profile sections and Schedule & Leave tab in EmployeePortalProfilePage", async () => {
    withQuery(<EmployeePortalProfilePage />);

    expect(await screen.findByText("Paolo Cruz Soriano")).toBeInTheDocument();
    expect(screen.getByText("EMP-20260003")).toBeInTheDocument();
    expect(screen.getByText("BGC, Taguig")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: /schedule & leave/i }));
    expect(await screen.findByText("Tech Flex 10-7")).toBeInTheDocument();
    expect(screen.getByText(/VL — Vacation Leave/i)).toBeInTheDocument();
  });
});
