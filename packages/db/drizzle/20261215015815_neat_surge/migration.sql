CREATE TABLE "application_audit_logs" (
	"id" serial PRIMARY KEY,
	"application_type" varchar(32) NOT NULL,
	"application_id" integer NOT NULL,
	"employee_id" varchar(30) NOT NULL,
	"action" varchar(32) DEFAULT 'admin_edit' NOT NULL,
	"edited_by_user_id" uuid,
	"edited_by_name" varchar(160) NOT NULL,
	"reason" text NOT NULL,
	"changes" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "application_audit_logs_type_app_idx" ON "application_audit_logs" ("application_type","application_id","created_at");--> statement-breakpoint
CREATE INDEX "application_audit_logs_emp_idx" ON "application_audit_logs" ("employee_id");--> statement-breakpoint
ALTER TABLE "application_audit_logs" ADD CONSTRAINT "application_audit_logs_employee_id_employees_employee_id_fkey" FOREIGN KEY ("employee_id") REFERENCES "employees"("employee_id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "application_audit_logs" ADD CONSTRAINT "application_audit_logs_edited_by_user_id_users_id_fkey" FOREIGN KEY ("edited_by_user_id") REFERENCES "users"("id") ON DELETE SET NULL;