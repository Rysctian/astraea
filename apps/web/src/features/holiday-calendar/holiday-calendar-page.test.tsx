import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { WorkspaceActionsProvider } from "@/lib/workspace-actions";
import { HolidayCalendarPage } from "./holiday-calendar-page";

const now = new Date();
const curYear = now.getFullYear();
const curMonth = String(now.getMonth() + 1).padStart(2, "0");
const sampleDate = `${curYear}-${curMonth}-15`;

const mockListHolidays = vi.fn().mockResolvedValue({
  data: [
    {
      id: 101,
      title: "Christmas Day",
      holidayType: "regular_holiday",
      dateFrom: sampleDate,
      dateTo: sampleDate,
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
      remarks: "Nationwide regular holiday",
      isActive: true,
      createdByUserId: null,
      createdAt: "2026-12-01T00:00:00.000Z",
      updatedAt: "2026-12-01T00:00:00.000Z",
    },
  ],
  meta: { total: 1, page: 1, pageSize: 250, totalPages: 1 },
  summary: {
    total: 1,
    regularHoliday: 1,
    specialNonWorking: 0,
    specialWorking: 0,
    companyHoliday: 0,
    workSuspension: 0,
  },
});

const mockCreateHoliday = vi.fn().mockImplementation(async (dto) => ({
  id: 102,
  ...dto,
  officeCode: null,
  officeName: null,
  payMultiplier: dto.payMultiplier ?? "2.00",
  createdByUserId: null,
  createdAt: "2026-12-01T00:00:00.000Z",
  updatedAt: "2026-12-01T00:00:00.000Z",
}));

const mockListHolidayTemplates = vi.fn().mockResolvedValue([
  {
    id: 1,
    name: "Typhoon / Inclement Weather Suspension",
    holidayType: "work_suspension",
    isPaid: true,
    payMultiplier: "1.00",
    allDay: true,
    startTime: null,
    endTime: null,
    isRecurring: false,
    locationLabel: "NCR / Affected Offices",
    remarks: "Paid work suspension due to severe weather",
    isActive: true,
    createdAt: "2026-12-01T00:00:00.000Z",
    updatedAt: "2026-12-01T00:00:00.000Z",
  },
]);

const mockListHolidayTypes = vi.fn().mockResolvedValue([
  {
    id: 1,
    code: "regular_holiday",
    name: "Regular Holiday",
    color: "rose",
    defaultIsPaid: true,
    defaultPayMultiplier: "2.00",
    isSystem: true,
    isActive: true,
    createdAt: "2026-12-01T00:00:00.000Z",
    updatedAt: "2026-12-01T00:00:00.000Z",
  },
  {
    id: 2,
    code: "work_suspension",
    name: "Work Suspension",
    color: "teal",
    defaultIsPaid: true,
    defaultPayMultiplier: "1.00",
    isSystem: true,
    isActive: true,
    createdAt: "2026-12-01T00:00:00.000Z",
    updatedAt: "2026-12-01T00:00:00.000Z",
  },
]);

vi.mock("@/lib/api", () => ({
  api: {
    getMyAccess: vi.fn().mockResolvedValue({
      role: { id: 1, code: "admin", name: "System Administrator" },
      permissions: {},
      navigation: [],
    }),
    getOrgActiveOptions: vi.fn().mockResolvedValue({
      offices: [{ id: 1, code: "HQ-MNL", label: "Makati Head Office" }],
      departments: [],
      divisions: [],
      sections: [],
      positions: [],
    }),
    listHolidays: (...args: unknown[]) => mockListHolidays(...args),
    createHoliday: (...args: unknown[]) => mockCreateHoliday(...args),
    updateHoliday: vi.fn(),
    deleteHoliday: vi.fn(),
    loadPhilippineHolidayPresets: vi.fn(),
    listHolidayTemplates: (...args: unknown[]) => mockListHolidayTemplates(...args),
    createHolidayTemplate: vi.fn(),
    updateHolidayTemplate: vi.fn(),
    deleteHolidayTemplate: vi.fn(),
    listHolidayTypes: (...args: unknown[]) => mockListHolidayTypes(...args),
    createHolidayType: vi.fn(),
    updateHolidayType: vi.fn(),
    deleteHolidayType: vi.fn(),
  },
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

function renderCalendar() {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={qc}>
      <WorkspaceActionsProvider>
        <HolidayCalendarPage />
      </WorkspaceActionsProvider>
    </QueryClientProvider>,
  );
}

describe("HolidayCalendarPage", () => {
  it("renders the month grid with tagged holiday pills and opens the side inspector to create a holiday", async () => {
    renderCalendar();

    expect(await screen.findByText("Christmas Day")).toBeInTheDocument();
    expect(screen.getByText("Mon")).toBeInTheDocument();
    expect(screen.getByText("Sun")).toBeInTheDocument();

    // Open New holiday side inspector
    fireEvent.click(screen.getByRole("button", { name: /new holiday/i }));
    expect(await screen.findByRole("heading", { name: "New holiday" })).toBeInTheDocument();

    // Fill in title and submit
    const titleInput = screen.getByLabelText("Title");
    fireEvent.change(titleInput, { target: { value: "Rizal Day" } });
    fireEvent.click(screen.getByRole("button", { name: /save holiday/i }));

    await waitFor(() => {
      expect(mockCreateHoliday).toHaveBeenCalledWith(
        expect.objectContaining({
          title: "Rizal Day",
          holidayType: "regular_holiday",
          allDay: true,
        }),
      );
    });
  });

  it("lets users pick a saved Holiday Setup preset in the inspector and manage presets in Holiday Setup", async () => {
    renderCalendar();

    expect(await screen.findByText("Christmas Day")).toBeInTheDocument();

    // Open New holiday inspector and pick a saved template
    fireEvent.click(screen.getByRole("button", { name: /new holiday/i }));
    const pickerTrigger = await screen.findByRole("button", {
      name: /choose from saved holidays/i,
    });
    fireEvent.click(pickerTrigger);

    const presetOption = await screen.findByText("Typhoon / Inclement Weather Suspension");
    fireEvent.click(presetOption);

    // Title input should be auto-filled from the saved setup
    expect(screen.getByLabelText("Title")).toHaveValue("Typhoon / Inclement Weather Suspension");

    fireEvent.click(screen.getByRole("button", { name: /save holiday/i }));
    await waitFor(() => {
      expect(mockCreateHoliday).toHaveBeenCalledWith(
        expect.objectContaining({
          title: "Typhoon / Inclement Weather Suspension",
          holidayType: "work_suspension",
          isPaid: true,
        }),
      );
    });

    // Switch to Holiday Setup tab
    fireEvent.click(screen.getByRole("button", { name: /holiday setup/i }));
    expect(await screen.findByText("Holiday Setup Catalog")).toBeInTheDocument();
    expect(screen.getByText("Typhoon / Inclement Weather Suspension")).toBeInTheDocument();

    // Switch to Holiday Types sub-tab and verify built-in types & Add holiday type CTA
    fireEvent.click(screen.getByRole("tab", { name: /holiday types/i }));
    expect(await screen.findByText("regular_holiday")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /add holiday type/i })).toBeInTheDocument();
  });
});
