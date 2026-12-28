import { z } from "zod";
import type { PaginatedResponse } from "./pagination.js";
import { normalizeTimeString, timeToMinutes } from "./schedules.js";

export const HOLIDAY_TYPES = [
  "regular_holiday",
  "special_non_working",
  "special_working",
  "company_holiday",
  "work_suspension",
] as const;

export type BuiltInHolidayType = (typeof HOLIDAY_TYPES)[number];
export type HolidayType = string;

export const HOLIDAY_TYPE_COLORS = [
  "rose",
  "amber",
  "sky",
  "violet",
  "teal",
  "emerald",
  "blue",
  "neutral",
] as const;

export type HolidayTypeColor = (typeof HOLIDAY_TYPE_COLORS)[number];

export const HOLIDAY_TYPE_LABELS: Record<string, string> = {
  regular_holiday: "Regular Holiday",
  special_non_working: "Special Non-Working",
  special_working: "Special Working Day",
  company_holiday: "Company / Local Holiday",
  work_suspension: "Work Suspension",
};

export const HOLIDAY_DEFAULT_MULTIPLIERS: Record<string, string> = {
  regular_holiday: "2.00",
  special_non_working: "1.30",
  special_working: "1.00",
  company_holiday: "1.00",
  work_suspension: "1.00",
};

export const holidayTypeCodeSchema = z
  .string()
  .trim()
  .min(1, "Holiday type is required")
  .max(40, "Holiday type code is too long")
  .regex(/^[a-z0-9][a-z0-9_-]*$/, "Holiday type code must be lowercase letters, numbers, _ or -");

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?$/;

const nullableTimeField = z.preprocess(
  (v) => (v === "" || v === null || v === undefined ? null : typeof v === "string" ? v.trim() : v),
  z
    .string()
    .regex(TIME_PATTERN, "Time must be HH:MM or HH:MM:SS")
    .transform((t) => normalizeTimeString(t) ?? t)
    .nullable()
    .optional(),
);

const nullableOfficeIdField = z.preprocess(
  (v) =>
    v === "" || v === "all" || v === "nationwide" || v === null || v === undefined ? null : v,
  z.coerce.number().int().positive().nullable().optional(),
);

const nullableTextField = (maxLen: number) =>
  z.preprocess(
    (v) => (typeof v === "string" && v.trim() === "" ? null : v),
    z.string().trim().max(maxLen).nullable().optional(),
  );

const payMultiplierField = z.preprocess(
  (v) => (typeof v === "number" ? v.toFixed(2) : typeof v === "string" ? v.trim() : v),
  z
    .string()
    .regex(/^\d+(\.\d{1,2})?$/, "Pay multiplier must be a valid decimal (e.g. 2.00)")
    .refine((val) => {
      const num = Number(val);
      return !Number.isNaN(num) && num >= 0 && num <= 5;
    }, "Pay multiplier must be between 0.00 and 5.00")
    .transform((val) => Number(val).toFixed(2)),
);

const holidayBaseFields = {
  title: z.string().trim().min(1, "Holiday title is required").max(160),
  holidayType: holidayTypeCodeSchema,
  dateFrom: z.string().regex(DATE_PATTERN, "Start date must be YYYY-MM-DD"),
  dateTo: z.string().regex(DATE_PATTERN, "End date must be YYYY-MM-DD"),
  allDay: z.boolean().default(true),
  startTime: nullableTimeField,
  endTime: nullableTimeField,
  officeId: nullableOfficeIdField,
  locationLabel: nullableTextField(160),
  payMultiplier: payMultiplierField.optional(),
  isRecurring: z.boolean().default(false),
  isPaid: z.boolean().default(true),
  remarks: nullableTextField(1000),
  isActive: z.boolean().default(true),
};

export const createHolidaySchema = z.object(holidayBaseFields).superRefine((data, ctx) => {
  if (data.dateTo < data.dateFrom) {
    ctx.addIssue({
      code: "custom",
      message: "End date must be on or after start date",
      path: ["dateTo"],
    });
  }

  if (!data.allDay) {
    if (!data.startTime) {
      ctx.addIssue({
        code: "custom",
        message: "Start time is required for partial-day schedules",
        path: ["startTime"],
      });
    }
    if (!data.endTime) {
      ctx.addIssue({
        code: "custom",
        message: "End time is required for partial-day schedules",
        path: ["endTime"],
      });
    }
    if (data.startTime && data.endTime) {
      const startMin = timeToMinutes(data.startTime);
      const endMin = timeToMinutes(data.endTime);
      if (endMin <= startMin) {
        ctx.addIssue({
          code: "custom",
          message: "End time must be after start time",
          path: ["endTime"],
        });
      }
    }
  }
});

export const updateHolidaySchema = z
  .object({
    title: z.string().trim().min(1, "Holiday title is required").max(160).optional(),
    holidayType: holidayTypeCodeSchema.optional(),
    dateFrom: z.string().regex(DATE_PATTERN, "Start date must be YYYY-MM-DD").optional(),
    dateTo: z.string().regex(DATE_PATTERN, "End date must be YYYY-MM-DD").optional(),
    allDay: z.boolean().optional(),
    startTime: nullableTimeField,
    endTime: nullableTimeField,
    officeId: nullableOfficeIdField,
    locationLabel: nullableTextField(160),
    payMultiplier: payMultiplierField.optional(),
    isRecurring: z.boolean().optional(),
    isPaid: z.boolean().optional(),
    remarks: nullableTextField(1000),
    isActive: z.boolean().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.dateFrom && data.dateTo && data.dateTo < data.dateFrom) {
      ctx.addIssue({
        code: "custom",
        message: "End date must be on or after start date",
        path: ["dateTo"],
      });
    }
    if (data.allDay === false) {
      if (!data.startTime) {
        ctx.addIssue({
          code: "custom",
          message: "Start time is required for partial-day schedules",
          path: ["startTime"],
        });
      }
      if (!data.endTime) {
        ctx.addIssue({
          code: "custom",
          message: "End time is required for partial-day schedules",
          path: ["endTime"],
        });
      }
      if (
        data.startTime &&
        data.endTime &&
        timeToMinutes(data.endTime) <= timeToMinutes(data.startTime)
      ) {
        ctx.addIssue({
          code: "custom",
          message: "End time must be after start time",
          path: ["endTime"],
        });
      }
    }
  });

export const holidayIdParamSchema = z.object({
  id: z.coerce.number().int().positive(),
});

const optionalDateParam = z.preprocess(
  (v) => (typeof v === "string" && v.trim() === "" ? undefined : v),
  z.string().regex(DATE_PATTERN, "Date must be YYYY-MM-DD").optional(),
);

export const listHolidaysQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(300).default(100),
  search: z.string().trim().optional(),
  holidayType: z.string().trim().default("all"),
  officeScope: z.string().trim().default("all"),
  year: z.preprocess(
    (v) => (v === "" || v === null || v === undefined ? undefined : v),
    z.coerce.number().int().min(2000).max(2100).optional(),
  ),
  from: optionalDateParam,
  to: optionalDateParam,
  isActive: z.enum(["all", "true", "false"]).default("all"),
  sortBy: z.enum(["dateFrom", "title", "holidayType", "createdAt"]).default("dateFrom"),
  sortDir: z.enum(["asc", "desc"]).default("asc"),
});

export const loadHolidayPresetSchema = z.object({
  year: z.coerce.number().int().min(2000).max(2100),
});

export type CreateHolidayDto = z.infer<typeof createHolidaySchema>;
export type UpdateHolidayDto = z.infer<typeof updateHolidaySchema>;
export type HolidayIdParam = z.infer<typeof holidayIdParamSchema>;
export type ListHolidaysQuery = z.infer<typeof listHolidaysQuerySchema>;
export type LoadHolidayPresetDto = z.infer<typeof loadHolidayPresetSchema>;

export interface HolidayRecord {
  id: number;
  title: string;
  holidayType: HolidayType;
  dateFrom: string;
  dateTo: string;
  allDay: boolean;
  startTime: string | null;
  endTime: string | null;
  officeId: number | null;
  officeCode: string | null;
  officeName: string | null;
  locationLabel: string | null;
  payMultiplier: string;
  isRecurring: boolean;
  isPaid: boolean;
  remarks: string | null;
  isActive: boolean;
  createdByUserId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface HolidaySummaryCounts {
  total: number;
  regularHoliday: number;
  specialNonWorking: number;
  specialWorking: number;
  companyHoliday: number;
  workSuspension: number;
}

export interface HolidayListResponse extends PaginatedResponse<HolidayRecord> {
  summary: HolidaySummaryCounts;
}

export interface LoadHolidayPresetResult {
  year: number;
  insertedCount: number;
  skippedCount: number;
}

// ---------------------------------------------------------------------------
// Reusable Holiday Setup / Catalog Templates
// ---------------------------------------------------------------------------

const holidayTemplateBaseFields = {
  name: z.string().trim().min(1, "Holiday name is required").max(160),
  holidayType: holidayTypeCodeSchema,
  isPaid: z.boolean().default(true),
  payMultiplier: payMultiplierField.optional(),
  allDay: z.boolean().default(true),
  startTime: nullableTimeField,
  endTime: nullableTimeField,
  isRecurring: z.boolean().default(false),
  locationLabel: nullableTextField(160),
  remarks: nullableTextField(1000),
  isActive: z.boolean().default(true),
};

export const createHolidayTemplateSchema = z
  .object(holidayTemplateBaseFields)
  .superRefine((data, ctx) => {
    if (!data.allDay) {
      if (!data.startTime) {
        ctx.addIssue({
          code: "custom",
          message: "Start time is required for partial-day templates",
          path: ["startTime"],
        });
      }
      if (!data.endTime) {
        ctx.addIssue({
          code: "custom",
          message: "End time is required for partial-day templates",
          path: ["endTime"],
        });
      }
      if (
        data.startTime &&
        data.endTime &&
        timeToMinutes(data.endTime) <= timeToMinutes(data.startTime)
      ) {
        ctx.addIssue({
          code: "custom",
          message: "End time must be after start time",
          path: ["endTime"],
        });
      }
    }
  });

export const updateHolidayTemplateSchema = z
  .object({
    name: z.string().trim().min(1, "Holiday name is required").max(160).optional(),
    holidayType: holidayTypeCodeSchema.optional(),
    isPaid: z.boolean().optional(),
    payMultiplier: payMultiplierField.optional(),
    allDay: z.boolean().optional(),
    startTime: nullableTimeField,
    endTime: nullableTimeField,
    isRecurring: z.boolean().optional(),
    locationLabel: nullableTextField(160),
    remarks: nullableTextField(1000),
    isActive: z.boolean().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.allDay === false) {
      if (!data.startTime) {
        ctx.addIssue({
          code: "custom",
          message: "Start time is required for partial-day templates",
          path: ["startTime"],
        });
      }
      if (!data.endTime) {
        ctx.addIssue({
          code: "custom",
          message: "End time is required for partial-day templates",
          path: ["endTime"],
        });
      }
      if (
        data.startTime &&
        data.endTime &&
        timeToMinutes(data.endTime) <= timeToMinutes(data.startTime)
      ) {
        ctx.addIssue({
          code: "custom",
          message: "End time must be after start time",
          path: ["endTime"],
        });
      }
    }
  });

export const listHolidayTemplatesQuerySchema = z.object({
  search: z.string().trim().optional(),
  holidayType: z.string().trim().default("all"),
  isPaid: z.enum(["all", "true", "false"]).default("all"),
  isActive: z.enum(["all", "true", "false"]).default("all"),
});

export type CreateHolidayTemplateDto = z.infer<typeof createHolidayTemplateSchema>;
export type UpdateHolidayTemplateDto = z.infer<typeof updateHolidayTemplateSchema>;
export type ListHolidayTemplatesQuery = z.infer<typeof listHolidayTemplatesQuerySchema>;

export interface HolidayTemplateRecord {
  id: number;
  name: string;
  holidayType: HolidayType;
  isPaid: boolean;
  payMultiplier: string;
  allDay: boolean;
  startTime: string | null;
  endTime: string | null;
  isRecurring: boolean;
  locationLabel: string | null;
  remarks: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

// ---------------------------------------------------------------------------
// Custom & Built-in Holiday Types
// ---------------------------------------------------------------------------

export const createHolidayTypeSchema = z.object({
  name: z.string().trim().min(1, "Holiday type name is required").max(100),
  code: z.preprocess(
    (v) => (typeof v === "string" && v.trim() === "" ? undefined : v),
    holidayTypeCodeSchema.optional(),
  ),
  color: z.enum(HOLIDAY_TYPE_COLORS).default("rose"),
  defaultIsPaid: z.boolean().default(true),
  defaultPayMultiplier: payMultiplierField.default("1.00"),
  isActive: z.boolean().default(true),
});

export const updateHolidayTypeSchema = z.object({
  name: z.string().trim().min(1, "Holiday type name is required").max(100).optional(),
  color: z.enum(HOLIDAY_TYPE_COLORS).optional(),
  defaultIsPaid: z.boolean().optional(),
  defaultPayMultiplier: payMultiplierField.optional(),
  isActive: z.boolean().optional(),
});

export type CreateHolidayTypeDto = z.infer<typeof createHolidayTypeSchema>;
export type UpdateHolidayTypeDto = z.infer<typeof updateHolidayTypeSchema>;

export interface HolidayTypeRecord {
  id: number;
  code: string;
  name: string;
  color: HolidayTypeColor;
  defaultIsPaid: boolean;
  defaultPayMultiplier: string;
  isSystem: boolean;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}
