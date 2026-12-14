import {
  boolean,
  date,
  index,
  integer,
  pgTable,
  serial,
  text,
  time,
  timestamp,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import { offices } from "./organization.js";
import { users } from "./users.js";

export const holidays = pgTable(
  "holidays",
  {
    id: serial("id").primaryKey(),
    title: varchar("title", { length: 160 }).notNull(),
    holidayType: varchar("holiday_type", { length: 40 }).notNull(),
    dateFrom: date("date_from").notNull(),
    dateTo: date("date_to").notNull(),
    allDay: boolean("all_day").notNull().default(true),
    startTime: time("start_time"),
    endTime: time("end_time"),
    officeId: integer("office_id").references(() => offices.id, { onDelete: "set null" }),
    locationLabel: varchar("location_label", { length: 160 }),
    payMultiplier: varchar("pay_multiplier", { length: 16 }).notNull().default("2.00"),
    isRecurring: boolean("is_recurring").notNull().default(false),
    isPaid: boolean("is_paid").notNull().default(true),
    remarks: text("remarks"),
    isActive: boolean("is_active").notNull().default(true),
    createdByUserId: uuid("created_by_user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("holidays_date_range_idx").on(table.dateFrom, table.dateTo),
    index("holidays_type_idx").on(table.holidayType),
    index("holidays_office_id_idx").on(table.officeId),
    index("holidays_is_active_idx").on(table.isActive),
  ],
);
