CREATE TABLE "amenity_booking" (
	"id" text PRIMARY KEY NOT NULL,
	"amenity_id" text NOT NULL,
	"building_id" text NOT NULL,
	"unit_id" text NOT NULL,
	"user_id" text NOT NULL,
	"booking_date" text NOT NULL,
	"start_time" text NOT NULL,
	"end_time" text NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"note" text,
	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "building_amenity" (
	"id" text PRIMARY KEY NOT NULL,
	"building_id" text NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"hourly_fee_rial" bigint DEFAULT 0 NOT NULL,
	"rules" text,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "building_poll" (
	"id" text PRIMARY KEY NOT NULL,
	"building_id" text NOT NULL,
	"title" text NOT NULL,
	"description" text,
	"options" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"weight_by" text DEFAULT 'unit' NOT NULL,
	"closes_at" timestamp (3) with time zone,
	"status" text DEFAULT 'open' NOT NULL,
	"created_by" text,
	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "building_poll_vote" (
	"id" text PRIMARY KEY NOT NULL,
	"poll_id" text NOT NULL,
	"unit_id" text NOT NULL,
	"user_id" text NOT NULL,
	"option_id" text NOT NULL,
	"weight" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "building_subscription" (
	"id" text PRIMARY KEY NOT NULL,
	"building_id" text NOT NULL,
	"plan_code" text NOT NULL,
	"status" text DEFAULT 'trial' NOT NULL,
	"billing_cycle" text DEFAULT 'trial' NOT NULL,
	"starts_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"ends_at" timestamp (3) with time zone,
	"max_units_override" integer,
	"notes" text,
	"updated_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "building_subscription_building_id_unique" UNIQUE("building_id")
);
--> statement-breakpoint
CREATE TABLE "coupon" (
	"code" text PRIMARY KEY NOT NULL,
	"discount_type" text DEFAULT 'percent' NOT NULL,
	"discount_value" bigint NOT NULL,
	"max_uses" integer,
	"used_count" integer DEFAULT 0 NOT NULL,
	"expires_at" timestamp (3) with time zone,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "otp_challenge" (
	"id" text PRIMARY KEY NOT NULL,
	"phone" text NOT NULL,
	"building_id" text,
	"purpose" text DEFAULT 'login' NOT NULL,
	"code_hash" text NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"expires_at" timestamp (3) with time zone NOT NULL,
	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "payment_gateway_config" (
	"provider" text PRIMARY KEY NOT NULL,
	"display_name" text NOT NULL,
	"enabled" boolean DEFAULT false NOT NULL,
	"sandbox" boolean DEFAULT true NOT NULL,
	"encrypted_merchant_key" text,
	"encrypted_api_secret" text,
	"card_number" text,
	"card_holder" text,
	"sheba" text,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"updated_at" timestamp (3) with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "saas_order" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"building_id" text,
	"kind" text NOT NULL,
	"plan_code" text,
	"billing_cycle" text,
	"sms_pack_id" text,
	"sms_count" integer,
	"coupon_code" text,
	"subtotal_rial" bigint NOT NULL,
	"discount_rial" bigint DEFAULT 0 NOT NULL,
	"amount_rial" bigint NOT NULL,
	"gateway_provider" text NOT NULL,
	"gateway_authority" text,
	"gateway_ref_id" text,
	"receipt_image_url" text,
	"card_tracking_code" text,
	"status" text DEFAULT 'pending' NOT NULL,
	"admin_note" text,
	"paid_at" timestamp (3) with time zone,
	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "saas_plan" (
	"code" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"max_units" integer,
	"max_buildings" integer,
	"monthly_price_rial" bigint DEFAULT 0 NOT NULL,
	"yearly_price_rial" bigint DEFAULT 0 NOT NULL,
	"trial_days" integer DEFAULT 0 NOT NULL,
	"features" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sms_log" (
	"id" text PRIMARY KEY NOT NULL,
	"building_id" text,
	"user_id" text,
	"phone" text NOT NULL,
	"kind" text DEFAULT 'otp' NOT NULL,
	"template" text NOT NULL,
	"status" text NOT NULL,
	"cost_credits" integer DEFAULT 1 NOT NULL,
	"error_message" text,
	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sms_package" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"sms_count" integer NOT NULL,
	"price_rial" bigint NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sms_provider_config" (
	"id" text PRIMARY KEY NOT NULL,
	"enabled" boolean DEFAULT false NOT NULL,
	"mode" text DEFAULT 'demo' NOT NULL,
	"base_url" text DEFAULT 'https://api.kavenegar.com/v1' NOT NULL,
	"encrypted_api_key" text,
	"otp_template" text DEFAULT 'appverify' NOT NULL,
	"notice_template" text,
	"timeout_ms" integer DEFAULT 15000 NOT NULL,
	"price_per_sms_rial" bigint DEFAULT 500 NOT NULL,
	"updated_at" timestamp (3) with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "support_message" (
	"id" text PRIMARY KEY NOT NULL,
	"ticket_id" text NOT NULL,
	"sender_role" text NOT NULL,
	"sender_name" text NOT NULL,
	"body" text NOT NULL,
	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "support_ticket" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text,
	"building_id" text,
	"contact_name" text NOT NULL,
	"contact_phone" text NOT NULL,
	"subject" text NOT NULL,
	"category" text DEFAULT 'support' NOT NULL,
	"status" text DEFAULT 'open' NOT NULL,
	"priority" text DEFAULT 'normal' NOT NULL,
	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp (3) with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "unit_lease_history" (
	"id" text PRIMARY KEY NOT NULL,
	"building_id" text NOT NULL,
	"unit_id" text NOT NULL,
	"tenant_name" text NOT NULL,
	"owner_name" text,
	"start_date" text,
	"end_date" text,
	"closing_balance_rial" bigint DEFAULT 0 NOT NULL,
	"clearance_issued_at" timestamp (3) with time zone,
	"note" text,
	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "unit_meter_reading" (
	"id" text PRIMARY KEY NOT NULL,
	"building_id" text NOT NULL,
	"unit_id" text NOT NULL,
	"period_id" text,
	"meter_type" text DEFAULT 'water' NOT NULL,
	"previous_value" integer NOT NULL,
	"current_value" integer NOT NULL,
	"unit_rate_rial" bigint NOT NULL,
	"total_rial" bigint NOT NULL,
	"reading_date" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"note" text,
	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "building" ADD COLUMN "management_preset" text DEFAULT 'fund_hybrid' NOT NULL;--> statement-breakpoint
ALTER TABLE "building" ADD COLUMN "feature_flags" jsonb DEFAULT '{"latePenaltyEnabled":false,"latePenaltyType":"percent","latePenaltyValue":2,"earlyDiscountEnabled":false,"earlyDiscountPercent":0,"subMetersEnabled":false,"pollsEnabled":false,"amenitiesEnabled":false,"parkingEnabled":false,"multiBlockEnabled":false,"smsOtpEnabled":false,"smsNotificationsEnabled":false,"mixedAreaPercent":70,"mixedPersonPercent":30}'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "building" ADD COLUMN "sms_balance" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "building" ADD COLUMN "city" text;--> statement-breakpoint
ALTER TABLE "building" ADD COLUMN "total_units_estimate" integer;--> statement-breakpoint
ALTER TABLE "expense_line" ADD COLUMN "block_name" text;--> statement-breakpoint
ALTER TABLE "unit" ADD COLUMN "block_name" text;--> statement-breakpoint
ALTER TABLE "unit" ADD COLUMN "usage_type" text DEFAULT 'residential' NOT NULL;--> statement-breakpoint
ALTER TABLE "unit" ADD COLUMN "charge_weight" integer DEFAULT 100 NOT NULL;--> statement-breakpoint
ALTER TABLE "unit" ADD COLUMN "parking_spot" text;--> statement-breakpoint
ALTER TABLE "unit" ADD COLUMN "storage_unit" text;--> statement-breakpoint
ALTER TABLE "unit" ADD COLUMN "plate_numbers" text;--> statement-breakpoint
ALTER TABLE "unit" ADD COLUMN "lease_start_date" text;--> statement-breakpoint
ALTER TABLE "unit" ADD COLUMN "lease_end_date" text;--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN "is_super_admin" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "amenity_booking" ADD CONSTRAINT "amenity_booking_amenity_id_building_amenity_id_fk" FOREIGN KEY ("amenity_id") REFERENCES "public"."building_amenity"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "amenity_booking" ADD CONSTRAINT "amenity_booking_building_id_building_id_fk" FOREIGN KEY ("building_id") REFERENCES "public"."building"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "amenity_booking" ADD CONSTRAINT "amenity_booking_unit_id_unit_id_fk" FOREIGN KEY ("unit_id") REFERENCES "public"."unit"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "amenity_booking" ADD CONSTRAINT "amenity_booking_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "building_amenity" ADD CONSTRAINT "building_amenity_building_id_building_id_fk" FOREIGN KEY ("building_id") REFERENCES "public"."building"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "building_poll" ADD CONSTRAINT "building_poll_building_id_building_id_fk" FOREIGN KEY ("building_id") REFERENCES "public"."building"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "building_poll" ADD CONSTRAINT "building_poll_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "building_poll_vote" ADD CONSTRAINT "building_poll_vote_poll_id_building_poll_id_fk" FOREIGN KEY ("poll_id") REFERENCES "public"."building_poll"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "building_poll_vote" ADD CONSTRAINT "building_poll_vote_unit_id_unit_id_fk" FOREIGN KEY ("unit_id") REFERENCES "public"."unit"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "building_poll_vote" ADD CONSTRAINT "building_poll_vote_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "building_subscription" ADD CONSTRAINT "building_subscription_building_id_building_id_fk" FOREIGN KEY ("building_id") REFERENCES "public"."building"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "building_subscription" ADD CONSTRAINT "building_subscription_plan_code_saas_plan_code_fk" FOREIGN KEY ("plan_code") REFERENCES "public"."saas_plan"("code") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "otp_challenge" ADD CONSTRAINT "otp_challenge_building_id_building_id_fk" FOREIGN KEY ("building_id") REFERENCES "public"."building"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "saas_order" ADD CONSTRAINT "saas_order_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "saas_order" ADD CONSTRAINT "saas_order_building_id_building_id_fk" FOREIGN KEY ("building_id") REFERENCES "public"."building"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sms_log" ADD CONSTRAINT "sms_log_building_id_building_id_fk" FOREIGN KEY ("building_id") REFERENCES "public"."building"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sms_log" ADD CONSTRAINT "sms_log_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "support_message" ADD CONSTRAINT "support_message_ticket_id_support_ticket_id_fk" FOREIGN KEY ("ticket_id") REFERENCES "public"."support_ticket"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "support_ticket" ADD CONSTRAINT "support_ticket_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "support_ticket" ADD CONSTRAINT "support_ticket_building_id_building_id_fk" FOREIGN KEY ("building_id") REFERENCES "public"."building"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "unit_lease_history" ADD CONSTRAINT "unit_lease_history_building_id_building_id_fk" FOREIGN KEY ("building_id") REFERENCES "public"."building"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "unit_lease_history" ADD CONSTRAINT "unit_lease_history_unit_id_unit_id_fk" FOREIGN KEY ("unit_id") REFERENCES "public"."unit"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "unit_meter_reading" ADD CONSTRAINT "unit_meter_reading_building_id_building_id_fk" FOREIGN KEY ("building_id") REFERENCES "public"."building"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "unit_meter_reading" ADD CONSTRAINT "unit_meter_reading_unit_id_unit_id_fk" FOREIGN KEY ("unit_id") REFERENCES "public"."unit"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "unit_meter_reading" ADD CONSTRAINT "unit_meter_reading_period_id_billing_period_id_fk" FOREIGN KEY ("period_id") REFERENCES "public"."billing_period"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "otp_challenge_phone_idx" ON "otp_challenge" USING btree ("phone","created_at");--> statement-breakpoint
CREATE INDEX "saas_order_user_idx" ON "saas_order" USING btree ("user_id","created_at");--> statement-breakpoint
CREATE INDEX "sms_log_building_idx" ON "sms_log" USING btree ("building_id","created_at");

--> statement-breakpoint
INSERT INTO "saas_plan" ("code", "name", "description", "max_units", "max_buildings", "monthly_price_rial", "yearly_price_rial", "trial_days", "features", "active", "sort_order")
VALUES ('vip_lifetime', 'ویژه (مادام‌العمر)', 'دسترسی کامل و دائمی بدون محدودیت زمانی', NULL, NULL, 0, 0, 0, '["تمامی امکانات پلتفرم بدون محدودیت"]'::jsonb, false, 99)
ON CONFLICT ("code") DO NOTHING;
--> statement-breakpoint
INSERT INTO "building_subscription" ("id", "building_id", "plan_code", "status", "billing_cycle", "starts_at", "ends_at", "notes")
SELECT 'vip-' || b."id", b."id", 'vip_lifetime', 'active', 'lifetime', now(), NULL, 'ساختمان موجود پیش از راه‌اندازی SaaS (دسترسی دائمی)'
FROM "building" b
WHERE NOT EXISTS (
	SELECT 1 FROM "building_subscription" bs WHERE bs."building_id" = b."id"
)
ON CONFLICT ("building_id") DO NOTHING;
