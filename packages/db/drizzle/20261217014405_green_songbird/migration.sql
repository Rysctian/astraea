CREATE TABLE "holiday_types" (
	"id" serial PRIMARY KEY,
	"code" varchar(40) NOT NULL UNIQUE,
	"name" varchar(100) NOT NULL,
	"color" varchar(24) DEFAULT 'rose' NOT NULL,
	"default_is_paid" boolean DEFAULT true NOT NULL,
	"default_pay_multiplier" varchar(16) DEFAULT '1.00' NOT NULL,
	"is_system" boolean DEFAULT false NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "holiday_types_is_active_idx" ON "holiday_types" ("is_active");