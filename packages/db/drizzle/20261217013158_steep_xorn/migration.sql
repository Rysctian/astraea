CREATE TABLE "holiday_templates" (
	"id" serial PRIMARY KEY,
	"name" varchar(160) NOT NULL,
	"holiday_type" varchar(40) NOT NULL,
	"is_paid" boolean DEFAULT true NOT NULL,
	"pay_multiplier" varchar(16) DEFAULT '2.00' NOT NULL,
	"all_day" boolean DEFAULT true NOT NULL,
	"start_time" time,
	"end_time" time,
	"is_recurring" boolean DEFAULT false NOT NULL,
	"location_label" varchar(160),
	"remarks" text,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "holiday_templates_type_idx" ON "holiday_templates" ("holiday_type");--> statement-breakpoint
CREATE INDEX "holiday_templates_is_active_idx" ON "holiday_templates" ("is_active");