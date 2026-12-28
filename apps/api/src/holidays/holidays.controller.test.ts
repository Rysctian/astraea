import { StandardSchemaValidationPipe } from "@nestjs/common";
import { FastifyAdapter, type NestFastifyApplication } from "@nestjs/platform-fastify";
import { Test } from "@nestjs/testing";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { SessionAuthGuard } from "../auth/auth.guard.js";
import { HolidaysController } from "./holidays.controller.js";
import { HolidaysService } from "./holidays.service.js";

describe("HolidaysController", () => {
  let app: NestFastifyApplication;
  const mockService = {
    list: vi.fn().mockResolvedValue({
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
          remarks: "Nationwide regular holiday",
          isActive: true,
          createdByUserId: null,
          createdAt: "2026-12-01T00:00:00.000Z",
          updatedAt: "2026-12-01T00:00:00.000Z",
        },
      ],
      meta: { total: 1, page: 1, pageSize: 100, totalPages: 1 },
      summary: {
        total: 1,
        regularHoliday: 1,
        specialNonWorking: 0,
        specialWorking: 0,
        companyHoliday: 0,
        workSuspension: 0,
      },
    }),
    create: vi.fn().mockImplementation(async (dto) => ({
      id: 2,
      ...dto,
      officeCode: null,
      officeName: null,
      payMultiplier: dto.payMultiplier ?? "2.00",
      createdByUserId: null,
      createdAt: "2026-12-01T00:00:00.000Z",
      updatedAt: "2026-12-01T00:00:00.000Z",
    })),
    loadPhilippinePresets: vi.fn().mockResolvedValue({
      year: 2026,
      insertedCount: 18,
      skippedCount: 0,
    }),
    listTemplates: vi.fn().mockResolvedValue([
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
    ]),
    createTemplate: vi.fn().mockImplementation(async (dto) => ({
      id: 2,
      ...dto,
      payMultiplier: dto.payMultiplier ?? "2.00",
      startTime: dto.startTime ?? null,
      endTime: dto.endTime ?? null,
      locationLabel: dto.locationLabel ?? null,
      remarks: dto.remarks ?? null,
      createdAt: "2026-12-01T00:00:00.000Z",
      updatedAt: "2026-12-01T00:00:00.000Z",
    })),
    updateTemplate: vi.fn(),
    removeTemplate: vi.fn().mockResolvedValue(undefined),
    listHolidayTypes: vi.fn().mockResolvedValue([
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
    ]),
    createHolidayType: vi.fn().mockImplementation(async (dto) => ({
      id: 6,
      code: dto.code ?? "local_fiesta",
      ...dto,
      isSystem: false,
      createdAt: "2026-12-01T00:00:00.000Z",
      updatedAt: "2026-12-01T00:00:00.000Z",
    })),
    updateHolidayType: vi.fn(),
    removeHolidayType: vi.fn().mockResolvedValue(undefined),
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [HolidaysController],
      providers: [{ provide: HolidaysService, useValue: mockService }],
    })
      .overrideGuard(SessionAuthGuard)
      .useValue({ canActivate: () => true })
      .compile();

    app = moduleRef.createNestApplication<NestFastifyApplication>(new FastifyAdapter());
    app.useGlobalPipes(new StandardSchemaValidationPipe());
    await app.init();
    await app.getHttpAdapter().getInstance().ready();
  });

  afterAll(async () => {
    await app.close();
  });

  it("lists calendar holidays, creates valid holidays, and rejects inverted date ranges", async () => {
    const listRes = await app.inject({
      method: "GET",
      url: "/holidays?from=2026-12-01&to=2026-12-31",
    });
    expect(listRes.statusCode).toBe(200);
    expect(listRes.json().data[0].title).toBe("Christmas Day");

    const createRes = await app.inject({
      method: "POST",
      url: "/holidays",
      payload: {
        title: "Bonifacio Day",
        holidayType: "regular_holiday",
        dateFrom: "2026-11-30",
        dateTo: "2026-11-30",
        allDay: true,
        isRecurring: true,
        isPaid: true,
      },
    });
    expect(createRes.statusCode).toBe(201);

    const invalidRes = await app.inject({
      method: "POST",
      url: "/holidays",
      payload: {
        title: "Invalid Range",
        holidayType: "regular_holiday",
        dateFrom: "2026-12-26",
        dateTo: "2026-12-24",
        allDay: true,
      },
    });
    expect(invalidRes.statusCode).toBe(400);

    const presetRes = await app.inject({
      method: "POST",
      url: "/holidays/presets/ph",
      payload: { year: 2026 },
    });
    expect(presetRes.statusCode).toBe(201);
    expect(presetRes.json().insertedCount).toBe(18);
  });

  it("lists and creates reusable holiday setup templates", async () => {
    const listRes = await app.inject({
      method: "GET",
      url: "/holidays/templates",
    });
    expect(listRes.statusCode).toBe(200);
    expect(listRes.json()[0].name).toBe("Typhoon / Inclement Weather Suspension");

    const createRes = await app.inject({
      method: "POST",
      url: "/holidays/templates",
      payload: {
        name: "Company Anniversary",
        holidayType: "company_holiday",
        isPaid: true,
        payMultiplier: "1.00",
        allDay: true,
        isRecurring: true,
      },
    });
    expect(createRes.statusCode).toBe(201);
    expect(createRes.json().name).toBe("Company Anniversary");
  });

  it("lists and creates custom holiday types", async () => {
    const listRes = await app.inject({
      method: "GET",
      url: "/holidays/types",
    });
    expect(listRes.statusCode).toBe(200);
    expect(listRes.json()[0].code).toBe("regular_holiday");

    const createRes = await app.inject({
      method: "POST",
      url: "/holidays/types",
      payload: {
        name: "Local Fiesta",
        color: "blue",
        defaultIsPaid: true,
        defaultPayMultiplier: "1.00",
      },
    });
    expect(createRes.statusCode).toBe(201);
    expect(createRes.json().name).toBe("Local Fiesta");
  });
});
