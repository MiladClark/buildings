CREATE TABLE "unit_refund" (
	"id" text PRIMARY KEY NOT NULL,
	"building_id" text NOT NULL,
	"unit_id" text NOT NULL,
	"amount_rial" bigint NOT NULL,
	"paid_at" timestamp (3) with time zone NOT NULL,
	"method" text NOT NULL,
	"reference" text,
	"note" text,
	"recorded_by_user_id" text,
	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"cancelled_at" timestamp (3) with time zone,
	"cancellation_reason" text,
	CONSTRAINT "unit_refund_positive" CHECK ("unit_refund"."amount_rial" > 0)
);
--> statement-breakpoint
ALTER TABLE "billing_period" ADD COLUMN "is_opening" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "building" ADD COLUMN "fund_include_empty" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "building" ADD COLUMN "opening_balance_rial" bigint DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "expense_category" ADD COLUMN "payer_role" text DEFAULT 'resident' NOT NULL;--> statement-breakpoint
ALTER TABLE "expense_line" ADD COLUMN "include_empty_units" boolean;--> statement-breakpoint
ALTER TABLE "expense_line" ADD COLUMN "payer_role" text;--> statement-breakpoint
ALTER TABLE "invoice_line_item" ADD COLUMN "payer_role" text DEFAULT 'resident' NOT NULL;--> statement-breakpoint
ALTER TABLE "period_snapshot" ADD COLUMN "area_sqm" integer;--> statement-breakpoint
ALTER TABLE "standalone_expense" ADD COLUMN "payer_role" text;--> statement-breakpoint
ALTER TABLE "unit_refund" ADD CONSTRAINT "unit_refund_building_id_building_id_fk" FOREIGN KEY ("building_id") REFERENCES "public"."building"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "unit_refund" ADD CONSTRAINT "unit_refund_unit_id_unit_id_fk" FOREIGN KEY ("unit_id") REFERENCES "public"."unit"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "unit_refund" ADD CONSTRAINT "unit_refund_recorded_by_user_id_user_id_fk" FOREIGN KEY ("recorded_by_user_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "unit_refund_building_idx" ON "unit_refund" USING btree ("building_id");