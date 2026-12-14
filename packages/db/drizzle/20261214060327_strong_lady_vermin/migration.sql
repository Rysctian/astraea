CREATE TABLE "holidays" (
	"id" serial PRIMARY KEY,
	"title" varchar(160) NOT NULL,
	"holiday_type" varchar(40) NOT NULL,
	"date_from" date NOT NULL,
	"date_to" date NOT NULL,
	"all_day" boolean DEFAULT true NOT NULL,
	"start_time" time,
	"end_time" time,
	"office_id" integer,
	"location_label" varchar(160),
	"pay_multiplier" varchar(16) DEFAULT '2.00' NOT NULL,
	"is_recurring" boolean DEFAULT false NOT NULL,
	"is_paid" boolean DEFAULT true NOT NULL,
	"remarks" text,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_by_user_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "holidays_date_range_idx" ON "holidays" ("date_from","date_to");--> statement-breakpoint
CREATE INDEX "holidays_type_idx" ON "holidays" ("holiday_type");--> statement-breakpoint
CREATE INDEX "holidays_office_id_idx" ON "holidays" ("office_id");--> statement-breakpoint
CREATE INDEX "holidays_is_active_idx" ON "holidays" ("is_active");--> statement-breakpoint
ALTER TABLE "holidays" ADD CONSTRAINT "holidays_office_id_offices_id_fkey" FOREIGN KEY ("office_id") REFERENCES "offices"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "holidays" ADD CONSTRAINT "holidays_created_by_user_id_users_id_fkey" FOREIGN KEY ("created_by_user_id") REFERENCES "users"("id") ON DELETE SET NULL;