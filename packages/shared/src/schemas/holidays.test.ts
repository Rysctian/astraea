import { describe, expect, it } from "vitest";
import {
  createHolidaySchema,
  HOLIDAY_DEFAULT_MULTIPLIERS,
  listHolidaysQuerySchema,
  updateHolidaySchema,
} from "./holidays.js";

describe("holiday schemas", () => {
  it("validates a multi-day nationwide regular holiday", () => {
    const parsed = createHolidaySchema.parse({
      title: "Christmas Day",
      holidayType: "regular_holiday",
      dateFrom: "2026-12-25",
      dateTo: "2026-12-25",
      allDay: true,
      payMultiplier: HOLIDAY_DEFAULT_MULTIPLIERS.regular_holiday,
      isRecurring: true,
      isPaid: true,
    });

    expect(parsed.title).toBe("Christmas Day");
    expect(parsed.payMultiplier).toBe("2.00");
    expect(parsed.allDay).toBe(true);
  });

  it("rejects inverted date ranges and missing partial-day times", () => {
    const badRange = createHolidaySchema.safeParse({
      title: "Holy Week",
      holidayType: "regular_holiday",
      dateFrom: "2026-04-04",
      dateTo: "2026-04-02",
      allDay: true,
    });
    expect(badRange.success).toBe(false);

    const badPartial = createHolidaySchema.safeParse({
      title: "Afternoon Typhoon Suspension",
      holidayType: "work_suspension",
      dateFrom: "2026-12-18",
      dateTo: "2026-12-18",
      allDay: false,
      startTime: "16:00",
      endTime: "13:00",
    });
    expect(badPartial.success).toBe(false);
  });

  it("parses calendar range query parameters and update payloads", () => {
    const query = listHolidaysQuerySchema.parse({
      from: "2026-11-30",
      to: "2027-01-10",
      holidayType: "all",
      officeScope: "nationwide",
    });
    expect(query.pageSize).toBe(100);
    expect(query.officeScope).toBe("nationwide");

    const patch = updateHolidaySchema.parse({
      title: "Updated Holiday",
      payMultiplier: 1.3,
    });
    expect(patch.payMultiplier).toBe("1.30");
  });
});
