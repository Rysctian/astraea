import { BadRequestException, Inject, Injectable, NotFoundException } from "@nestjs/common";
import { type Database, holidays, holidayTemplates, holidayTypes, offices } from "@starter/db";
import {
  type CreateHolidayDto,
  type CreateHolidayTemplateDto,
  type CreateHolidayTypeDto,
  HOLIDAY_DEFAULT_MULTIPLIERS,
  type HolidayListResponse,
  type HolidayRecord,
  type HolidaySummaryCounts,
  type HolidayTemplateRecord,
  type HolidayType,
  type HolidayTypeColor,
  type HolidayTypeRecord,
  type ListHolidaysQuery,
  type ListHolidayTemplatesQuery,
  type LoadHolidayPresetResult,
  timeToMinutes,
  type UpdateHolidayDto,
  type UpdateHolidayTemplateDto,
  type UpdateHolidayTypeDto,
  type User,
} from "@starter/shared";
import { and, asc, count, desc, eq, gte, ilike, isNull, lte, or, type SQL, sql } from "drizzle-orm";
import { DB } from "../database/database.module.js";

interface HolidayPresetSeed {
  title: string;
  monthDay: string;
  endMonthDay?: string;
  holidayType: HolidayType;
  isRecurring: boolean;
  remarks: string;
}

/**
 * Standard Philippine national holidays (fixed statutory + movable defaults per year).
 */
function buildPhilippinePresets(year: number): Array<{
  title: string;
  dateFrom: string;
  dateTo: string;
  holidayType: HolidayType;
  isRecurring: boolean;
  remarks: string;
}> {
  const fixed: HolidayPresetSeed[] = [
    {
      title: "New Year's Day",
      monthDay: "01-01",
      holidayType: "regular_holiday",
      isRecurring: true,
      remarks: "Nationwide regular holiday",
    },
    {
      title: "EDSA People Power Anniversary",
      monthDay: "02-25",
      holidayType: "special_working",
      isRecurring: true,
      remarks: "Special working day observance",
    },
    {
      title: "Araw ng Kagitingan",
      monthDay: "04-09",
      holidayType: "regular_holiday",
      isRecurring: true,
      remarks: "Day of Valor — nationwide regular holiday",
    },
    {
      title: "Labor Day",
      monthDay: "05-01",
      holidayType: "regular_holiday",
      isRecurring: true,
      remarks: "Nationwide regular holiday",
    },
    {
      title: "Independence Day",
      monthDay: "06-12",
      holidayType: "regular_holiday",
      isRecurring: true,
      remarks: "Philippine Independence Day",
    },
    {
      title: "Ninoy Aquino Day",
      monthDay: "08-21",
      holidayType: "special_non_working",
      isRecurring: true,
      remarks: "Nationwide special non-working day",
    },
    {
      title: "All Saints' Day",
      monthDay: "11-01",
      holidayType: "special_non_working",
      isRecurring: true,
      remarks: "Nationwide special non-working day",
    },
    {
      title: "All Souls' Day",
      monthDay: "11-02",
      holidayType: "special_non_working",
      isRecurring: true,
      remarks: "Additional special non-working day",
    },
    {
      title: "Bonifacio Day",
      monthDay: "11-30",
      holidayType: "regular_holiday",
      isRecurring: true,
      remarks: "Nationwide regular holiday",
    },
    {
      title: "Feast of the Immaculate Conception",
      monthDay: "12-08",
      holidayType: "special_non_working",
      isRecurring: true,
      remarks: "Republic Act No. 10966",
    },
    {
      title: "Christmas Eve",
      monthDay: "12-24",
      holidayType: "special_non_working",
      isRecurring: true,
      remarks: "Additional special non-working day",
    },
    {
      title: "Christmas Day",
      monthDay: "12-25",
      holidayType: "regular_holiday",
      isRecurring: true,
      remarks: "Nationwide regular holiday",
    },
    {
      title: "Rizal Day",
      monthDay: "12-30",
      holidayType: "regular_holiday",
      isRecurring: true,
      remarks: "Nationwide regular holiday",
    },
    {
      title: "Last Day of the Year",
      monthDay: "12-31",
      holidayType: "special_non_working",
      isRecurring: true,
      remarks: "Nationwide special non-working day",
    },
  ];

  // Last Monday of August = National Heroes Day
  const aug31 = new Date(Date.UTC(year, 7, 31));
  const augDow = aug31.getUTCDay(); // 0=Sun..6=Sat
  const offsetToMon = (augDow + 6) % 7;
  const heroesDayNum = 31 - offsetToMon;
  const heroesDate = `${year}-08-${String(heroesDayNum).padStart(2, "0")}`;

  // Anonymous Gregorian Easter computation for Holy Week (Maundy Thursday, Good Friday, Black Saturday)
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const easterMonth = Math.floor((h + l - 7 * m + 114) / 31); // 3=Mar, 4=Apr
  const easterDay = ((h + l - 7 * m + 114) % 31) + 1;
  const easterUtc = new Date(Date.UTC(year, easterMonth - 1, easterDay));

  const addDays = (base: Date, delta: number) => {
    const dt = new Date(base.getTime() + delta * 86_400_000);
    return dt.toISOString().slice(0, 10);
  };

  const maundyThu = addDays(easterUtc, -3);
  const goodFri = addDays(easterUtc, -2);
  const blackSat = addDays(easterUtc, -1);

  return [
    ...fixed.map((item) => ({
      title: item.title,
      dateFrom: `${year}-${item.monthDay}`,
      dateTo: `${year}-${item.endMonthDay ?? item.monthDay}`,
      holidayType: item.holidayType,
      isRecurring: item.isRecurring,
      remarks: item.remarks,
    })),
    {
      title: "Maundy Thursday",
      dateFrom: maundyThu,
      dateTo: maundyThu,
      holidayType: "regular_holiday",
      isRecurring: false,
      remarks: "Movable Holy Week regular holiday",
    },
    {
      title: "Good Friday",
      dateFrom: goodFri,
      dateTo: goodFri,
      holidayType: "regular_holiday",
      isRecurring: false,
      remarks: "Movable Holy Week regular holiday",
    },
    {
      title: "Black Saturday",
      dateFrom: blackSat,
      dateTo: blackSat,
      holidayType: "special_non_working",
      isRecurring: false,
      remarks: "Movable Holy Week special non-working day",
    },
    {
      title: "National Heroes Day",
      dateFrom: heroesDate,
      dateTo: heroesDate,
      holidayType: "regular_holiday",
      isRecurring: false,
      remarks: "Last Monday of August — nationwide regular holiday",
    },
  ];
}

function toRecord(
  row: typeof holidays.$inferSelect,
  office: { code: string; name: string } | null,
): HolidayRecord {
  return {
    id: row.id,
    title: row.title,
    holidayType: row.holidayType as HolidayType,
    dateFrom: row.dateFrom,
    dateTo: row.dateTo,
    allDay: row.allDay,
    startTime: row.startTime,
    endTime: row.endTime,
    officeId: row.officeId,
    officeCode: office?.code ?? null,
    officeName: office?.name ?? null,
    locationLabel: row.locationLabel,
    payMultiplier: row.payMultiplier,
    isRecurring: row.isRecurring,
    isPaid: row.isPaid,
    remarks: row.remarks,
    isActive: row.isActive,
    createdByUserId: row.createdByUserId,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

@Injectable()
export class HolidaysService {
  constructor(@Inject(DB) private readonly db: Database) {}

  private async ensureOfficeExists(officeId: number | null | undefined): Promise<void> {
    if (!officeId) return;
    const [found] = await this.db
      .select({ id: offices.id })
      .from(offices)
      .where(eq(offices.id, officeId))
      .limit(1);
    if (!found) {
      throw new BadRequestException(`Office #${officeId} does not exist`);
    }
  }

  async list(query: ListHolidaysQuery): Promise<HolidayListResponse> {
    const conditions: SQL[] = [];

    if (query.search) {
      const pattern = `%${query.search}%`;
      const searchCond = or(
        ilike(holidays.title, pattern),
        ilike(holidays.locationLabel, pattern),
        ilike(holidays.remarks, pattern),
      );
      if (searchCond) conditions.push(searchCond);
    }

    if (query.holidayType !== "all") {
      conditions.push(eq(holidays.holidayType, query.holidayType));
    }

    if (query.officeScope === "nationwide") {
      conditions.push(isNull(holidays.officeId));
    } else if (query.officeScope !== "all") {
      const parsedId = Number(query.officeScope);
      if (!Number.isNaN(parsedId) && parsedId > 0) {
        const scopeOrNationwide = or(isNull(holidays.officeId), eq(holidays.officeId, parsedId));
        if (scopeOrNationwide) conditions.push(scopeOrNationwide);
      }
    }

    if (query.year !== undefined) {
      const yearStart = `${query.year}-01-01`;
      const yearEnd = `${query.year}-12-31`;
      conditions.push(lte(holidays.dateFrom, yearEnd));
      conditions.push(gte(holidays.dateTo, yearStart));
    }

    if (query.from) {
      conditions.push(gte(holidays.dateTo, query.from));
    }
    if (query.to) {
      conditions.push(lte(holidays.dateFrom, query.to));
    }

    if (query.isActive !== "all") {
      conditions.push(eq(holidays.isActive, query.isActive === "true"));
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const sortColumn =
      query.sortBy === "title"
        ? holidays.title
        : query.sortBy === "holidayType"
          ? holidays.holidayType
          : query.sortBy === "createdAt"
            ? holidays.createdAt
            : holidays.dateFrom;

    const orderFn = query.sortDir === "desc" ? desc : asc;
    const offset = (query.page - 1) * query.pageSize;

    const [rows, totalRows, groupedCounts] = await Promise.all([
      this.db
        .select({
          holiday: holidays,
          officeCode: offices.code,
          officeName: offices.name,
        })
        .from(holidays)
        .leftJoin(offices, eq(holidays.officeId, offices.id))
        .where(whereClause)
        .orderBy(orderFn(sortColumn), asc(holidays.dateTo), asc(holidays.id))
        .limit(query.pageSize)
        .offset(offset),
      this.db.select({ total: count() }).from(holidays).where(whereClause),
      this.db
        .select({
          holidayType: holidays.holidayType,
          c: sql<number>`count(*)::int`,
        })
        .from(holidays)
        .where(whereClause)
        .groupBy(holidays.holidayType),
    ]);

    const total = Number(totalRows[0]?.total ?? 0);
    const summary: HolidaySummaryCounts = {
      total,
      regularHoliday: 0,
      specialNonWorking: 0,
      specialWorking: 0,
      companyHoliday: 0,
      workSuspension: 0,
    };

    for (const grp of groupedCounts) {
      if (grp.holidayType === "regular_holiday") summary.regularHoliday = grp.c;
      else if (grp.holidayType === "special_non_working") summary.specialNonWorking = grp.c;
      else if (grp.holidayType === "special_working") summary.specialWorking = grp.c;
      else if (grp.holidayType === "company_holiday") summary.companyHoliday = grp.c;
      else if (grp.holidayType === "work_suspension") summary.workSuspension = grp.c;
    }

    return {
      data: rows.map((r) =>
        toRecord(
          r.holiday,
          r.officeCode && r.officeName ? { code: r.officeCode, name: r.officeName } : null,
        ),
      ),
      meta: {
        total,
        page: query.page,
        pageSize: query.pageSize,
        totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
      },
      summary,
    };
  }

  async getById(id: number): Promise<HolidayRecord> {
    const [found] = await this.db
      .select({
        holiday: holidays,
        officeCode: offices.code,
        officeName: offices.name,
      })
      .from(holidays)
      .leftJoin(offices, eq(holidays.officeId, offices.id))
      .where(eq(holidays.id, id))
      .limit(1);

    if (!found) {
      throw new NotFoundException(`Holiday #${id} not found`);
    }

    return toRecord(
      found.holiday,
      found.officeCode && found.officeName
        ? { code: found.officeCode, name: found.officeName }
        : null,
    );
  }

  async create(dto: CreateHolidayDto, actor?: User): Promise<HolidayRecord> {
    await this.ensureOfficeExists(dto.officeId);

    const multiplier = dto.payMultiplier ?? HOLIDAY_DEFAULT_MULTIPLIERS[dto.holidayType];
    const [inserted] = await this.db
      .insert(holidays)
      .values({
        title: dto.title,
        holidayType: dto.holidayType,
        dateFrom: dto.dateFrom,
        dateTo: dto.dateTo,
        allDay: dto.allDay,
        startTime: dto.allDay ? null : (dto.startTime ?? null),
        endTime: dto.allDay ? null : (dto.endTime ?? null),
        officeId: dto.officeId ?? null,
        locationLabel: dto.locationLabel ?? null,
        payMultiplier: multiplier,
        isRecurring: dto.isRecurring,
        isPaid: dto.isPaid,
        remarks: dto.remarks ?? null,
        isActive: dto.isActive,
        createdByUserId: actor?.id ?? null,
      })
      .returning({ id: holidays.id });

    if (!inserted) {
      throw new BadRequestException("Failed to create holiday record");
    }

    return this.getById(inserted.id);
  }

  async update(id: number, dto: UpdateHolidayDto): Promise<HolidayRecord> {
    const existing = await this.getById(id);

    if (dto.officeId !== undefined) {
      await this.ensureOfficeExists(dto.officeId);
    }

    const nextDateFrom = dto.dateFrom ?? existing.dateFrom;
    const nextDateTo = dto.dateTo ?? existing.dateTo;
    if (nextDateTo < nextDateFrom) {
      throw new BadRequestException("End date must be on or after start date");
    }

    const nextAllDay = dto.allDay ?? existing.allDay;
    const nextStartTime = nextAllDay
      ? null
      : dto.startTime !== undefined
        ? dto.startTime
        : existing.startTime;
    const nextEndTime = nextAllDay
      ? null
      : dto.endTime !== undefined
        ? dto.endTime
        : existing.endTime;

    if (!nextAllDay) {
      if (!nextStartTime || !nextEndTime) {
        throw new BadRequestException(
          "Start time and end time are required for partial-day holidays or suspensions",
        );
      }
      if (timeToMinutes(nextEndTime) <= timeToMinutes(nextStartTime)) {
        throw new BadRequestException("End time must be after start time");
      }
    }

    await this.db
      .update(holidays)
      .set({
        ...(dto.title !== undefined ? { title: dto.title } : {}),
        ...(dto.holidayType !== undefined ? { holidayType: dto.holidayType } : {}),
        dateFrom: nextDateFrom,
        dateTo: nextDateTo,
        allDay: nextAllDay,
        startTime: nextStartTime,
        endTime: nextEndTime,
        ...(dto.officeId !== undefined ? { officeId: dto.officeId } : {}),
        ...(dto.locationLabel !== undefined ? { locationLabel: dto.locationLabel } : {}),
        ...(dto.payMultiplier !== undefined ? { payMultiplier: dto.payMultiplier } : {}),
        ...(dto.isRecurring !== undefined ? { isRecurring: dto.isRecurring } : {}),
        ...(dto.isPaid !== undefined ? { isPaid: dto.isPaid } : {}),
        ...(dto.remarks !== undefined ? { remarks: dto.remarks } : {}),
        ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
        updatedAt: new Date(),
      })
      .where(eq(holidays.id, id));

    return this.getById(id);
  }

  async remove(id: number): Promise<void> {
    const [deleted] = await this.db
      .delete(holidays)
      .where(eq(holidays.id, id))
      .returning({ id: holidays.id });

    if (!deleted) {
      throw new NotFoundException(`Holiday #${id} not found`);
    }
  }

  async loadPhilippinePresets(year: number, actor?: User): Promise<LoadHolidayPresetResult> {
    const presets = buildPhilippinePresets(year);
    const existingRows = await this.db
      .select({
        title: holidays.title,
        dateFrom: holidays.dateFrom,
      })
      .from(holidays)
      .where(and(gte(holidays.dateFrom, `${year}-01-01`), lte(holidays.dateFrom, `${year}-12-31`)));

    const existingKeys = new Set(
      existingRows.map((r) => `${r.dateFrom}::${r.title.trim().toLowerCase()}`),
    );

    const toInsert = presets.filter(
      (p) => !existingKeys.has(`${p.dateFrom}::${p.title.trim().toLowerCase()}`),
    );

    if (toInsert.length > 0) {
      await this.db.insert(holidays).values(
        toInsert.map((p) => ({
          title: p.title,
          holidayType: p.holidayType,
          dateFrom: p.dateFrom,
          dateTo: p.dateTo,
          allDay: true,
          startTime: null,
          endTime: null,
          officeId: null,
          locationLabel: "Nationwide",
          payMultiplier: HOLIDAY_DEFAULT_MULTIPLIERS[p.holidayType],
          isRecurring: p.isRecurring,
          isPaid: true,
          remarks: p.remarks,
          isActive: true,
          createdByUserId: actor?.id ?? null,
        })),
      );
    }

    return {
      year,
      insertedCount: toInsert.length,
      skippedCount: presets.length - toInsert.length,
    };
  }

  // -------------------------------------------------------------------------
  // Reusable Holiday Setup / Catalog Templates
  // -------------------------------------------------------------------------

  private toTemplateRecord(row: typeof holidayTemplates.$inferSelect): HolidayTemplateRecord {
    return {
      id: row.id,
      name: row.name,
      holidayType: row.holidayType as HolidayType,
      isPaid: row.isPaid,
      payMultiplier: row.payMultiplier,
      allDay: row.allDay,
      startTime: row.startTime,
      endTime: row.endTime,
      isRecurring: row.isRecurring,
      locationLabel: row.locationLabel,
      remarks: row.remarks,
      isActive: row.isActive,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  }

  async listTemplates(query: ListHolidayTemplatesQuery): Promise<HolidayTemplateRecord[]> {
    const conditions: SQL[] = [];

    if (query.search) {
      const pattern = `%${query.search}%`;
      conditions.push(
        or(
          ilike(holidayTemplates.name, pattern),
          ilike(holidayTemplates.locationLabel, pattern),
          ilike(holidayTemplates.remarks, pattern),
        ) as SQL,
      );
    }

    if (query.holidayType !== "all") {
      conditions.push(eq(holidayTemplates.holidayType, query.holidayType));
    }

    if (query.isPaid === "true") {
      conditions.push(eq(holidayTemplates.isPaid, true));
    } else if (query.isPaid === "false") {
      conditions.push(eq(holidayTemplates.isPaid, false));
    }

    if (query.isActive === "true") {
      conditions.push(eq(holidayTemplates.isActive, true));
    } else if (query.isActive === "false") {
      conditions.push(eq(holidayTemplates.isActive, false));
    }

    const rows = await this.db
      .select()
      .from(holidayTemplates)
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .orderBy(asc(holidayTemplates.holidayType), asc(holidayTemplates.name));

    return rows.map((row) => this.toTemplateRecord(row));
  }

  async createTemplate(dto: CreateHolidayTemplateDto): Promise<HolidayTemplateRecord> {
    const [inserted] = await this.db
      .insert(holidayTemplates)
      .values({
        name: dto.name,
        holidayType: dto.holidayType,
        isPaid: dto.isPaid,
        payMultiplier: dto.payMultiplier ?? HOLIDAY_DEFAULT_MULTIPLIERS[dto.holidayType],
        allDay: dto.allDay,
        startTime: dto.allDay ? null : (dto.startTime ?? null),
        endTime: dto.allDay ? null : (dto.endTime ?? null),
        isRecurring: dto.isRecurring,
        locationLabel: dto.locationLabel ?? null,
        remarks: dto.remarks ?? null,
        isActive: dto.isActive,
      })
      .returning();

    if (!inserted) {
      throw new BadRequestException("Failed to create holiday template");
    }

    return this.toTemplateRecord(inserted);
  }

  async updateTemplate(id: number, dto: UpdateHolidayTemplateDto): Promise<HolidayTemplateRecord> {
    const [existing] = await this.db
      .select()
      .from(holidayTemplates)
      .where(eq(holidayTemplates.id, id))
      .limit(1);

    if (!existing) {
      throw new NotFoundException(`Holiday template #${id} not found`);
    }

    const nextAllDay = dto.allDay ?? existing.allDay;
    const nextStartTime = nextAllDay
      ? null
      : dto.startTime !== undefined
        ? dto.startTime
        : existing.startTime;
    const nextEndTime = nextAllDay
      ? null
      : dto.endTime !== undefined
        ? dto.endTime
        : existing.endTime;

    if (!nextAllDay) {
      if (!nextStartTime || !nextEndTime) {
        throw new BadRequestException("Start and end time are required for partial-day templates");
      }
      if (timeToMinutes(nextEndTime) <= timeToMinutes(nextStartTime)) {
        throw new BadRequestException("End time must be after start time");
      }
    }

    const [updated] = await this.db
      .update(holidayTemplates)
      .set({
        ...(dto.name !== undefined ? { name: dto.name } : {}),
        ...(dto.holidayType !== undefined ? { holidayType: dto.holidayType } : {}),
        ...(dto.isPaid !== undefined ? { isPaid: dto.isPaid } : {}),
        ...(dto.payMultiplier !== undefined ? { payMultiplier: dto.payMultiplier } : {}),
        allDay: nextAllDay,
        startTime: nextStartTime,
        endTime: nextEndTime,
        ...(dto.isRecurring !== undefined ? { isRecurring: dto.isRecurring } : {}),
        ...(dto.locationLabel !== undefined ? { locationLabel: dto.locationLabel } : {}),
        ...(dto.remarks !== undefined ? { remarks: dto.remarks } : {}),
        ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
        updatedAt: new Date(),
      })
      .where(eq(holidayTemplates.id, id))
      .returning();

    if (!updated) {
      throw new NotFoundException(`Holiday template #${id} not found`);
    }

    return this.toTemplateRecord(updated);
  }

  async removeTemplate(id: number): Promise<void> {
    const [deleted] = await this.db
      .delete(holidayTemplates)
      .where(eq(holidayTemplates.id, id))
      .returning({ id: holidayTemplates.id });

    if (!deleted) {
      throw new NotFoundException(`Holiday template #${id} not found`);
    }
  }

  // -------------------------------------------------------------------------
  // Built-in & Custom Holiday Types
  // -------------------------------------------------------------------------

  private toHolidayTypeRecord(row: typeof holidayTypes.$inferSelect): HolidayTypeRecord {
    return {
      id: row.id,
      code: row.code,
      name: row.name,
      color: row.color as HolidayTypeColor,
      defaultIsPaid: row.defaultIsPaid,
      defaultPayMultiplier: row.defaultPayMultiplier,
      isSystem: row.isSystem,
      isActive: row.isActive,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  }

  private async ensureDefaultHolidayTypes(): Promise<void> {
    const defaults: Array<{
      code: string;
      name: string;
      color: HolidayTypeColor;
      defaultIsPaid: boolean;
      defaultPayMultiplier: string;
    }> = [
      {
        code: "regular_holiday",
        name: "Regular Holiday",
        color: "rose",
        defaultIsPaid: true,
        defaultPayMultiplier: "2.00",
      },
      {
        code: "special_non_working",
        name: "Special Non-Working",
        color: "amber",
        defaultIsPaid: true,
        defaultPayMultiplier: "1.30",
      },
      {
        code: "special_working",
        name: "Special Working Day",
        color: "sky",
        defaultIsPaid: true,
        defaultPayMultiplier: "1.00",
      },
      {
        code: "company_holiday",
        name: "Company / Local Holiday",
        color: "violet",
        defaultIsPaid: true,
        defaultPayMultiplier: "1.00",
      },
      {
        code: "work_suspension",
        name: "Work Suspension",
        color: "teal",
        defaultIsPaid: true,
        defaultPayMultiplier: "1.00",
      },
    ];

    await this.db
      .insert(holidayTypes)
      .values(
        defaults.map((d) => ({
          ...d,
          isSystem: true,
          isActive: true,
        })),
      )
      .onConflictDoNothing({ target: holidayTypes.code });
  }

  async listHolidayTypes(): Promise<HolidayTypeRecord[]> {
    await this.ensureDefaultHolidayTypes();
    const rows = await this.db
      .select()
      .from(holidayTypes)
      .orderBy(desc(holidayTypes.isSystem), asc(holidayTypes.id));
    return rows.map((row) => this.toHolidayTypeRecord(row));
  }

  async createHolidayType(dto: CreateHolidayTypeDto): Promise<HolidayTypeRecord> {
    await this.ensureDefaultHolidayTypes();

    const baseCode = (
      dto.code ??
      dto.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "_")
        .replace(/^_+|_+$/g, "")
        .slice(0, 36)
    ).trim();

    if (!baseCode) {
      throw new BadRequestException("Holiday type name must include letters or numbers");
    }

    const [existing] = await this.db
      .select({ id: holidayTypes.id })
      .from(holidayTypes)
      .where(eq(holidayTypes.code, baseCode))
      .limit(1);

    if (existing) {
      throw new BadRequestException(`A holiday type with code "${baseCode}" already exists`);
    }

    const [inserted] = await this.db
      .insert(holidayTypes)
      .values({
        code: baseCode,
        name: dto.name,
        color: dto.color,
        defaultIsPaid: dto.defaultIsPaid,
        defaultPayMultiplier: dto.defaultPayMultiplier,
        isSystem: false,
        isActive: dto.isActive,
      })
      .returning();

    if (!inserted) {
      throw new BadRequestException("Failed to create holiday type");
    }

    return this.toHolidayTypeRecord(inserted);
  }

  async updateHolidayType(id: number, dto: UpdateHolidayTypeDto): Promise<HolidayTypeRecord> {
    const [existing] = await this.db
      .select()
      .from(holidayTypes)
      .where(eq(holidayTypes.id, id))
      .limit(1);

    if (!existing) {
      throw new NotFoundException(`Holiday type #${id} not found`);
    }

    const [updated] = await this.db
      .update(holidayTypes)
      .set({
        ...(dto.name !== undefined ? { name: dto.name } : {}),
        ...(dto.color !== undefined ? { color: dto.color } : {}),
        ...(dto.defaultIsPaid !== undefined ? { defaultIsPaid: dto.defaultIsPaid } : {}),
        ...(dto.defaultPayMultiplier !== undefined
          ? { defaultPayMultiplier: dto.defaultPayMultiplier }
          : {}),
        ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
        updatedAt: new Date(),
      })
      .where(eq(holidayTypes.id, id))
      .returning();

    if (!updated) {
      throw new NotFoundException(`Holiday type #${id} not found`);
    }

    return this.toHolidayTypeRecord(updated);
  }

  async removeHolidayType(id: number): Promise<void> {
    const [existing] = await this.db
      .select()
      .from(holidayTypes)
      .where(eq(holidayTypes.id, id))
      .limit(1);

    if (!existing) {
      throw new NotFoundException(`Holiday type #${id} not found`);
    }

    if (existing.isSystem) {
      throw new BadRequestException("Built-in holiday types cannot be deleted");
    }

    const [usedInHolidays, usedInTemplates] = await Promise.all([
      this.db
        .select({ total: count() })
        .from(holidays)
        .where(eq(holidays.holidayType, existing.code)),
      this.db
        .select({ total: count() })
        .from(holidayTemplates)
        .where(eq(holidayTemplates.holidayType, existing.code)),
    ]);

    const holidayUseCount = Number(usedInHolidays[0]?.total ?? 0);
    const templateUseCount = Number(usedInTemplates[0]?.total ?? 0);
    if (holidayUseCount > 0 || templateUseCount > 0) {
      throw new BadRequestException(
        `Cannot delete "${existing.name}" because it is used by ${holidayUseCount} calendar holiday(s) and ${templateUseCount} setup preset(s)`,
      );
    }

    await this.db.delete(holidayTypes).where(eq(holidayTypes.id, id));
  }
}
