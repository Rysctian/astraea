import {
  index,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import { employees } from "./employees.js";
import { users } from "./users.js";

/**
 * Reusable per-employee approval chain templates for all 4 online application types:
 * overtime, official_business, correction, leave.
 */
export const approverSetups = pgTable(
  "approver_setups",
  {
    id: serial("id").primaryKey(),
    employeeId: varchar("employee_id", { length: 30 })
      .notNull()
      .references(() => employees.employeeId, { onDelete: "cascade" }),
    applicationType: varchar("application_type", { length: 32 }).notNull(),
    approverId: varchar("approver_id", { length: 30 })
      .notNull()
      .references(() => employees.employeeId, { onDelete: "restrict" }),
    sequence: integer("sequence").notNull(),
    createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
    updatedBy: uuid("updated_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("approver_setups_emp_type_seq_uq").on(
      table.employeeId,
      table.applicationType,
      table.sequence,
    ),
    uniqueIndex("approver_setups_emp_type_approver_uq").on(
      table.employeeId,
      table.applicationType,
      table.approverId,
    ),
    index("approver_setups_approver_id_idx").on(table.approverId),
    index("approver_setups_type_idx").on(table.applicationType),
  ],
);

/**
 * Immutable point-in-time approval chain snapshots for in-flight and historical applications.
 * Polymorphic reference: (application_type, application_id) identifies the owning application row.
 */
export const applicationApprovals = pgTable(
  "application_approvals",
  {
    id: serial("id").primaryKey(),
    employeeId: varchar("employee_id", { length: 30 })
      .notNull()
      .references(() => employees.employeeId, { onDelete: "cascade" }),
    applicationType: varchar("application_type", { length: 32 }).notNull(),
    applicationId: integer("application_id").notNull(),
    approverId: varchar("approver_id", { length: 30 })
      .notNull()
      .references(() => employees.employeeId, { onDelete: "restrict" }),
    sequence: integer("sequence").notNull(),
    status: varchar("status", { length: 24 }).notNull().default("pending"),
    remarks: text("remarks"),
    actedAt: timestamp("acted_at", { withTimezone: true }),
    actedByUserId: uuid("acted_by_user_id").references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("application_approvals_type_app_seq_uq").on(
      table.applicationType,
      table.applicationId,
      table.sequence,
    ),
    index("application_approvals_emp_type_idx").on(table.employeeId, table.applicationType),
    index("application_approvals_approver_status_idx").on(table.approverId, table.status),
  ],
);

export interface ApplicationAuditChangeRow {
  field: string;
  before: string;
  after: string;
}

/**
 * Immutable audit trail of administrator edits on online applications
 * (overtime, official_business, correction, leave).
 */
export const applicationAuditLogs = pgTable(
  "application_audit_logs",
  {
    id: serial("id").primaryKey(),
    applicationType: varchar("application_type", { length: 32 }).notNull(),
    applicationId: integer("application_id").notNull(),
    employeeId: varchar("employee_id", { length: 30 })
      .notNull()
      .references(() => employees.employeeId, { onDelete: "cascade" }),
    action: varchar("action", { length: 32 }).notNull().default("admin_edit"),
    editedByUserId: uuid("edited_by_user_id").references(() => users.id, { onDelete: "set null" }),
    editedByName: varchar("edited_by_name", { length: 160 }).notNull(),
    reason: text("reason").notNull(),
    changes: jsonb("changes").$type<ApplicationAuditChangeRow[]>().notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("application_audit_logs_type_app_idx").on(
      table.applicationType,
      table.applicationId,
      table.createdAt,
    ),
    index("application_audit_logs_emp_idx").on(table.employeeId),
  ],
);

export type ApproverSetupRow = typeof approverSetups.$inferSelect;
export type NewApproverSetupRow = typeof approverSetups.$inferInsert;
export type ApplicationApprovalRow = typeof applicationApprovals.$inferSelect;
export type NewApplicationApprovalRow = typeof applicationApprovals.$inferInsert;
export type ApplicationAuditLogRow = typeof applicationAuditLogs.$inferSelect;
export type NewApplicationAuditLogRow = typeof applicationAuditLogs.$inferInsert;
