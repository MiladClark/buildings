import {
  defaultBuildingFeatureFlags,
  gatewayProviders,
  managementPresets,
  periodTypes,
  planCodes,
  type BuildingFeatureFlags,
  type NotificationKind,
  type NotificationPolicy,
  type NotificationPreferences,
  type UtilityBill,
} from "./types";
import { relations, sql } from "drizzle-orm";
import {
  check,
  index,
  integer,
  pgTable,
  boolean,
  timestamp,
  bigint,
  jsonb,
  text,
} from "drizzle-orm/pg-core";

export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  phone: text("phone").unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  isSuperAdmin: boolean("is_super_admin").notNull().default(false),
  image: text("image"),
  createdAt: timestamp("created_at", {
    withTimezone: true,
    mode: "date",
    precision: 3,
  })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", {
    withTimezone: true,
    mode: "date",
    precision: 3,
  })
    .notNull()
    .defaultNow(),
});

export const session = pgTable("session", {
  id: text("id").primaryKey(),
  expiresAt: timestamp("expires_at", {
    withTimezone: true,
    mode: "date",
    precision: 3,
  }).notNull(),
  token: text("token").notNull().unique(),
  createdAt: timestamp("created_at", {
    withTimezone: true,
    mode: "date",
    precision: 3,
  }).notNull(),
  updatedAt: timestamp("updated_at", {
    withTimezone: true,
    mode: "date",
    precision: 3,
  }).notNull(),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
});

export const account = pgTable("account", {
  id: text("id").primaryKey(),
  accountId: text("account_id").notNull(),
  providerId: text("provider_id").notNull(),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  idToken: text("id_token"),
  accessTokenExpiresAt: timestamp("access_token_expires_at", {
    withTimezone: true,
    mode: "date",
    precision: 3,
  }),
  refreshTokenExpiresAt: timestamp("refresh_token_expires_at", {
    withTimezone: true,
    mode: "date",
    precision: 3,
  }),
  scope: text("scope"),
  password: text("password"),
  createdAt: timestamp("created_at", {
    withTimezone: true,
    mode: "date",
    precision: 3,
  }).notNull(),
  updatedAt: timestamp("updated_at", {
    withTimezone: true,
    mode: "date",
    precision: 3,
  }).notNull(),
});

export const verification = pgTable("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: timestamp("expires_at", {
    withTimezone: true,
    mode: "date",
    precision: 3,
  }).notNull(),
  createdAt: timestamp("created_at", {
    withTimezone: true,
    mode: "date",
    precision: 3,
  }),
  updatedAt: timestamp("updated_at", {
    withTimezone: true,
    mode: "date",
    precision: 3,
  }),
});

export const building = pgTable("building", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  address: text("address"),
  bankAccount: text("bank_account"),
  bankSheba: text("bank_sheba"),
  defaultPeriodType: text("default_period_type", {
    enum: periodTypes,
  })
    .notNull()
    .default("monthly"),
  paymentDueDay: integer("payment_due_day").notNull().default(10),
  perUnitIncludeEmpty: boolean("per_unit_include_empty")
    .notNull()
    .default(false),
  fundIncludeEmpty: boolean("fund_include_empty").notNull().default(true),
  openingBalanceRial: bigint("opening_balance_rial", { mode: "number" })
    .notNull()
    .default(0),
  googleSignInEnabled: boolean("google_sign_in_enabled")
    .notNull()
    .default(true),
  managementPreset: text("management_preset", { enum: managementPresets })
    .notNull()
    .default("fund_hybrid"),
  featureFlags: jsonb("feature_flags")
    .$type<BuildingFeatureFlags>()
    .notNull()
    .default(defaultBuildingFeatureFlags),
  smsBalance: integer("sms_balance").notNull().default(0),
  city: text("city"),
  totalUnitsEstimate: integer("total_units_estimate"),
  createdAt: timestamp("created_at", {
    withTimezone: true,
    mode: "date",
    precision: 3,
  })
    .notNull()
    .defaultNow(),
});

export const unit = pgTable("unit", {
  id: text("id").primaryKey(),
  deletedAt: timestamp("deleted_at", {
    withTimezone: true,
    mode: "date",
    precision: 3,
  }),
  buildingId: text("building_id")
    .notNull()
    .references(() => building.id, { onDelete: "cascade" }),
  label: text("label").notNull(),
  floor: integer("floor"),
  status: text("status", {
    enum: ["occupied", "empty", "owner_occupied"],
  })
    .notNull()
    .default("occupied"),
  occupantCount: integer("occupant_count").notNull().default(1),
  temporarilyAbsent: boolean("temporarily_absent").notNull().default(false),
  ownerName: text("owner_name"),
  tenantName: text("tenant_name"),
  areaSqm: integer("area_sqm"),
  blockName: text("block_name"),
  usageType: text("usage_type", {
    enum: ["residential", "commercial", "office", "penthouse"],
  })
    .notNull()
    .default("residential"),
  chargeWeight: integer("charge_weight").notNull().default(100),
  parkingSpot: text("parking_spot"),
  storageUnit: text("storage_unit"),
  plateNumbers: text("plate_numbers"),
  leaseStartDate: text("lease_start_date"),
  leaseEndDate: text("lease_end_date"),
  sortOrder: bigint("sort_order", { mode: "number" }).notNull().default(0),
  createdAt: timestamp("created_at", {
    withTimezone: true,
    mode: "date",
    precision: 3,
  })
    .notNull()
    .defaultNow(),
});

export const membership = pgTable("membership", {
  id: text("id").primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  buildingId: text("building_id")
    .notNull()
    .references(() => building.id, { onDelete: "cascade" }),
  unitId: text("unit_id").references(() => unit.id, { onDelete: "set null" }),
  role: text("role", { enum: ["manager", "resident", "accountant"] }).notNull(),
  createdAt: timestamp("created_at", {
    withTimezone: true,
    mode: "date",
    precision: 3,
  })
    .notNull()
    .defaultNow(),
});

export const expenseCategory = pgTable("expense_category", {
  id: text("id").primaryKey(),
  buildingId: text("building_id")
    .notNull()
    .references(() => building.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  slug: text("slug").notNull(),
  kind: text("kind", { enum: ["variable", "fixed"] })
    .notNull()
    .default("variable"),
  allocationMethod: text("allocation_method", {
    enum: [
      "per_person",
      "per_unit",
      "per_area",
      "mixed_area_person",
      "weighted",
      "fixed_per_unit",
      "excluded",
    ],
  }).notNull(),
  payerRole: text("payer_role", { enum: ["resident", "owner"] })
    .notNull()
    .default("resident"),
  includeEmptyUnits: boolean("include_empty_units").notNull().default(false),
  fixedMonthlyAmount: bigint("fixed_monthly_amount", { mode: "number" }),
  inflationPercent: integer("inflation_percent").default(0),
  sortOrder: bigint("sort_order", { mode: "number" }).notNull().default(0),
  active: boolean("active").notNull().default(true),
});

export const billingPeriod = pgTable("billing_period", {
  id: text("id").primaryKey(),
  deletedAt: timestamp("deleted_at", {
    withTimezone: true,
    mode: "date",
    precision: 3,
  }),
  buildingId: text("building_id")
    .notNull()
    .references(() => building.id, { onDelete: "cascade" }),
  chargeModel: text("charge_model", { enum: ["direct", "fund"] })
    .notNull()
    .default("direct"),
  isOpening: boolean("is_opening").notNull().default(false),
  title: text("title").notNull(),
  periodType: text("period_type", {
    enum: periodTypes,
  }).notNull(),
  startDate: timestamp("start_date", {
    withTimezone: true,
    mode: "date",
    precision: 3,
  }).notNull(),
  endDate: timestamp("end_date", {
    withTimezone: true,
    mode: "date",
    precision: 3,
  }).notNull(),
  dueDate: timestamp("due_date", {
    withTimezone: true,
    mode: "date",
    precision: 3,
  }),
  status: text("status", { enum: ["draft", "finalized", "archived"] })
    .notNull()
    .default("draft"),
  finalizedAt: timestamp("finalized_at", {
    withTimezone: true,
    mode: "date",
    precision: 3,
  }),
  createdAt: timestamp("created_at", {
    withTimezone: true,
    mode: "date",
    precision: 3,
  })
    .notNull()
    .defaultNow(),
});

export const periodSnapshot = pgTable("period_snapshot", {
  id: text("id").primaryKey(),
  periodId: text("period_id")
    .notNull()
    .references(() => billingPeriod.id, { onDelete: "cascade" }),
  unitId: text("unit_id")
    .notNull()
    .references(() => unit.id, { onDelete: "cascade" }),
  occupantCount: integer("occupant_count").notNull(),
  temporarilyAbsent: boolean("temporarily_absent").notNull().default(false),
  areaSqm: integer("area_sqm"),
  status: text("status", {
    enum: ["occupied", "empty", "owner_occupied"],
  }).notNull(),
});

export const expenseLine = pgTable("expense_line", {
  id: text("id").primaryKey(),
  deletedAt: timestamp("deleted_at", {
    withTimezone: true,
    mode: "date",
    precision: 3,
  }),
  periodId: text("period_id")
    .notNull()
    .references(() => billingPeriod.id, { onDelete: "cascade" }),
  categoryId: text("category_id")
    .notNull()
    .references(() => expenseCategory.id),
  maintenanceTicketId: text("maintenance_ticket_id").references(
    () => maintenanceTicket.id,
    { onDelete: "set null" },
  ),
  amountRial: bigint("amount_rial", { mode: "number" }).notNull(),
  billingTreatment: text("billing_treatment", { enum: ["auto", "separate"] })
    .notNull()
    .default("auto"),
  includeEmptyUnits: boolean("include_empty_units"),
  payerRole: text("payer_role", { enum: ["resident", "owner"] }),
  blockName: text("block_name"),
  coverageMonths: integer("coverage_months"),
  utilityBill: jsonb("utility_bill").$type<UtilityBill>(),
  sourceStandaloneId: text("source_standalone_id"),
  description: text("description"),
  expenseDate: timestamp("expense_date", {
    withTimezone: true,
    mode: "date",
    precision: 3,
  }).notNull(),
  attachmentPath: text("attachment_path"),
  createdAt: timestamp("created_at", {
    withTimezone: true,
    mode: "date",
    precision: 3,
  })
    .notNull()
    .defaultNow(),
});

/** Budget assumptions never change issued invoice lines or create a receivable. */
export const chargeBudgetPolicy = pgTable("charge_budget_policy", {
  categoryId: text("category_id")
    .primaryKey()
    .references(() => expenseCategory.id, { onDelete: "cascade" }),
  buildingId: text("building_id")
    .notNull()
    .references(() => building.id, { onDelete: "cascade" }),
  mode: text("mode", {
    enum: ["monthly", "bill", "reserve", "separate", "one_off"],
  }).notNull(),
  intervalMonths: integer("interval_months"),
  monthlyReserveRial: bigint("monthly_reserve_rial", { mode: "number" }),
});

export const periodChargePlan = pgTable("period_charge_plan", {
  periodId: text("period_id")
    .primaryKey()
    .references(() => billingPeriod.id, { onDelete: "cascade" }),
  manualMonthlyRial: bigint("manual_monthly_rial", { mode: "number" }),
  cleaningVisitRial: bigint("cleaning_visit_rial", { mode: "number" }),
  cleaningEveryDays: integer("cleaning_every_days").notNull().default(30),
  bufferPercent: integer("buffer_percent").notNull().default(10),
  roundToRial: bigint("round_to_rial", { mode: "number" })
    .notNull()
    .default(500000),
});

// Recorded costs held outside billing until the manager explicitly includes them.
export const standaloneExpense = pgTable("standalone_expense", {
  id: text("id").primaryKey(),
  buildingId: text("building_id")
    .notNull()
    .references(() => building.id),
  categoryId: text("category_id")
    .notNull()
    .references(() => expenseCategory.id),
  description: text("description").notNull(),
  payerRole: text("payer_role", { enum: ["resident", "owner"] }),
  utilityBill: jsonb("utility_bill").$type<UtilityBill>(),
  amountRial: bigint("amount_rial", { mode: "number" }).notNull(),
  expenseDate: timestamp("expense_date", {
    withTimezone: true,
    mode: "date",
    precision: 3,
  }).notNull(),
  maintenanceTicketId: text("maintenance_ticket_id").references(
    () => maintenanceTicket.id,
  ),
  linkedExpenseId: text("linked_expense_id")
    .unique()
    .references(() => expenseLine.id),
  deletedAt: timestamp("deleted_at", {
    withTimezone: true,
    mode: "date",
    precision: 3,
  }),
  createdAt: timestamp("created_at", {
    withTimezone: true,
    mode: "date",
    precision: 3,
  })
    .notNull()
    .defaultNow(),
});

/** Actual money leaving the building fund. Billing and receipts remain separate. */
export const expenseDisbursement = pgTable(
  "expense_disbursement",
  {
    id: text("id").primaryKey(),
    buildingId: text("building_id")
      .notNull()
      .references(() => building.id),
    expenseId: text("expense_id").references(() => expenseLine.id),
    standaloneExpenseId: text("standalone_expense_id").references(
      () => standaloneExpense.id,
    ),
    amountRial: bigint("amount_rial", { mode: "number" }).notNull(),
    payee: text("payee").notNull(),
    paidAt: timestamp("paid_at", {
      withTimezone: true,
      mode: "date",
      precision: 3,
    }).notNull(),
    method: text("method", {
      enum: ["bank_transfer", "cash", "other"],
    }).notNull(),
    reference: text("reference"),
    note: text("note"),
    items: jsonb("items")
      .$type<{ description: string; amountRial: number }[]>()
      .notNull()
      .default([]),
    finalPayment: boolean("final_payment").notNull().default(true),
    recordedByUserId: text("recorded_by_user_id").references(() => user.id),
    createdAt: timestamp("created_at", {
      withTimezone: true,
      mode: "date",
      precision: 3,
    })
      .notNull()
      .defaultNow(),
    cancelledAt: timestamp("cancelled_at", {
      withTimezone: true,
      mode: "date",
      precision: 3,
    }),
    cancellationReason: text("cancellation_reason"),
  },
  (t) => [
    check(
      "disbursement_one_cost",
      sql`(${t.expenseId} IS NOT NULL)::int + (${t.standaloneExpenseId} IS NOT NULL)::int = 1`,
    ),
    check("disbursement_positive", sql`${t.amountRial} > 0`),
    index("disbursement_building_idx").on(t.buildingId),
  ],
);

/** Cash returned from the building fund to settle a unit's free credit. */
export const unitRefund = pgTable(
  "unit_refund",
  {
    id: text("id").primaryKey(),
    buildingId: text("building_id")
      .notNull()
      .references(() => building.id, { onDelete: "cascade" }),
    unitId: text("unit_id")
      .notNull()
      .references(() => unit.id, { onDelete: "cascade" }),
    amountRial: bigint("amount_rial", { mode: "number" }).notNull(),
    paidAt: timestamp("paid_at", {
      withTimezone: true,
      mode: "date",
      precision: 3,
    }).notNull(),
    method: text("method", {
      enum: ["bank_transfer", "cash", "other"],
    }).notNull(),
    reference: text("reference"),
    note: text("note"),
    recordedByUserId: text("recorded_by_user_id").references(() => user.id),
    createdAt: timestamp("created_at", {
      withTimezone: true,
      mode: "date",
      precision: 3,
    })
      .notNull()
      .defaultNow(),
    cancelledAt: timestamp("cancelled_at", {
      withTimezone: true,
      mode: "date",
      precision: 3,
    }),
    cancellationReason: text("cancellation_reason"),
  },
  (t) => [
    check("unit_refund_positive", sql`${t.amountRial} > 0`),
    index("unit_refund_building_idx").on(t.buildingId),
  ],
);

export const unitInvoice = pgTable("unit_invoice", {
  id: text("id").primaryKey(),
  periodId: text("period_id")
    .notNull()
    .references(() => billingPeriod.id, { onDelete: "cascade" }),
  unitId: text("unit_id")
    .notNull()
    .references(() => unit.id, { onDelete: "cascade" }),
  subtotalRial: bigint("subtotal_rial", { mode: "number" }).notNull(),
  previousBalanceRial: bigint("previous_balance_rial", { mode: "number" })
    .notNull()
    .default(0),
  totalRial: bigint("total_rial", { mode: "number" }).notNull(),
  paidRial: bigint("paid_rial", { mode: "number" }).notNull().default(0),
  legacyPaidRial: bigint("legacy_paid_rial", { mode: "number" })
    .notNull()
    .default(0),
  balanceRial: bigint("balance_rial", { mode: "number" }).notNull(),
  createdAt: timestamp("created_at", {
    withTimezone: true,
    mode: "date",
    precision: 3,
  })
    .notNull()
    .defaultNow(),
});

export const invoiceLineItem = pgTable("invoice_line_item", {
  id: text("id").primaryKey(),
  invoiceId: text("invoice_id")
    .notNull()
    .references(() => unitInvoice.id, { onDelete: "cascade" }),
  categoryId: text("category_id").references(() => expenseCategory.id),
  title: text("title").notNull(),
  basis: text("basis"),
  payerRole: text("payer_role", { enum: ["resident", "owner"] })
    .notNull()
    .default("resident"),
  amountRial: bigint("amount_rial", { mode: "number" }).notNull(),
  sortOrder: bigint("sort_order", { mode: "number" }).notNull().default(0),
});

export const payment = pgTable("payment", {
  id: text("id").primaryKey(),
  deletedAt: timestamp("deleted_at", {
    withTimezone: true,
    mode: "date",
    precision: 3,
  }),
  buildingId: text("building_id")
    .notNull()
    .references(() => building.id, { onDelete: "cascade" }),
  unitId: text("unit_id")
    .notNull()
    .references(() => unit.id, { onDelete: "cascade" }),
  periodId: text("period_id").references(() => billingPeriod.id),
  categoryId: text("category_id").references(() => expenseCategory.id),
  standaloneExpenseId: text("standalone_expense_id").references(
    () => standaloneExpense.id,
  ),
  kind: text("kind", { enum: ["receipt", "advance", "opening_credit"] })
    .notNull()
    .default("receipt"),
  allocationTracked: boolean("allocation_tracked").notNull().default(false),
  receiptKey: text("receipt_key").unique(),
  amountRial: bigint("amount_rial", { mode: "number" }).notNull(),
  method: text("method", {
    enum: ["bank_transfer", "cash", "other"],
  }).notNull(),
  paidAt: timestamp("paid_at", {
    withTimezone: true,
    mode: "date",
    precision: 3,
  }).notNull(),
  note: text("note"),
  recordedByUserId: text("recorded_by_user_id").references(() => user.id),
  createdAt: timestamp("created_at", {
    withTimezone: true,
    mode: "date",
    precision: 3,
  })
    .notNull()
    .defaultNow(),
});

export const paymentRequest = pgTable("payment_request", {
  id: text("id").primaryKey(),
  deletedAt: timestamp("deleted_at", {
    withTimezone: true,
    mode: "date",
    precision: 3,
  }),
  unitId: text("unit_id")
    .notNull()
    .references(() => unit.id, { onDelete: "cascade" }),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  amountRial: bigint("amount_rial", { mode: "number" }).notNull(),
  periodId: text("period_id").references(() => billingPeriod.id),
  categoryId: text("category_id").references(() => expenseCategory.id),
  status: text("status", { enum: ["pending", "approved", "rejected"] })
    .notNull()
    .default("pending"),
  note: text("note"),
  createdAt: timestamp("created_at", {
    withTimezone: true,
    mode: "date",
    precision: 3,
  })
    .notNull()
    .defaultNow(),
});

// An application reserves money against one cost, including before invoice issue.
// A null source denotes credit predating this ledger, preserved by legacyPaidRial.
export const paymentApplication = pgTable(
  "payment_application",
  {
    id: text("id").primaryKey(),
    unitId: text("unit_id")
      .notNull()
      .references(() => unit.id, { onDelete: "cascade" }),
    periodId: text("period_id")
      .notNull()
      .references(() => billingPeriod.id),
    categoryId: text("category_id").references(() => expenseCategory.id),
    paymentId: text("payment_id").references(() => payment.id),
    amountRial: bigint("amount_rial", { mode: "number" }).notNull(),
    createdAt: timestamp("created_at", {
      withTimezone: true,
      mode: "date",
      precision: 3,
    })
      .notNull()
      .defaultNow(),
  },
  (t) => [check("positive_application", sql`${t.amountRial} > 0`)],
);

export const appNotification = pgTable("app_notification", {
  id: text("id").primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  body: text("body").notNull(),
  buildingId: text("building_id").references(() => building.id, {
    onDelete: "cascade",
  }),
  kind: text("kind").$type<NotificationKind>().notNull().default("system"),
  href: text("href").notNull().default("/resident/notifications"),
  dedupeKey: text("dedupe_key").unique(),
  context: jsonb("context").$type<{
    periodId?: string;
    unitId?: string;
    costKey?: string;
    dueOn?: string;
    announcementId?: string;
  }>(),
  read: boolean("read").notNull().default(false),
  createdAt: timestamp("created_at", {
    withTimezone: true,
    mode: "date",
    precision: 3,
  })
    .notNull()
    .defaultNow(),
});

export const notificationRule = pgTable("notification_rule", {
  buildingId: text("building_id")
    .primaryKey()
    .references(() => building.id, { onDelete: "cascade" }),
  settings: jsonb("settings").$type<NotificationPolicy>().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" })
    .notNull()
    .defaultNow(),
});
export const notificationPreference = pgTable("notification_preference", {
  userId: text("user_id")
    .primaryKey()
    .references(() => user.id, { onDelete: "cascade" }),
  settings: jsonb("settings").$type<NotificationPreferences>().notNull(),
});
// Signing credentials remain server-side; only the public key is exposed to browsers.
export const pushIdentity = pgTable("push_identity", {
  id: text("id").primaryKey(),
  publicKey: text("public_key").notNull(),
  privateKey: text("private_key").notNull(),
  subject: text("subject").notNull(),
});
export const pushSubscription = pgTable("push_subscription", {
  id: text("id").primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  buildingId: text("building_id")
    .notNull()
    .references(() => building.id, { onDelete: "cascade" }),
  endpoint: text("endpoint").notNull().unique(),
  keys: jsonb("keys").$type<{ p256dh: string; auth: string }>().notNull(),
  deviceName: text("device_name").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true, mode: "date" })
    .notNull()
    .defaultNow(),
  lastSeenAt: timestamp("last_seen_at", { withTimezone: true, mode: "date" })
    .notNull()
    .defaultNow(),
});
export const notificationDelivery = pgTable(
  "notification_delivery",
  {
    id: text("id").primaryKey(),
    notificationId: text("notification_id")
      .notNull()
      .references(() => appNotification.id, { onDelete: "cascade" }),
    subscriptionId: text("subscription_id")
      .notNull()
      .references(() => pushSubscription.id, { onDelete: "cascade" }),
    status: text("status", { enum: ["pending", "sent", "failed", "cancelled"] })
      .notNull()
      .default("pending"),
    attempts: integer("attempts").notNull().default(0),
    nextAttemptAt: timestamp("next_attempt_at", {
      withTimezone: true,
      mode: "date",
    })
      .notNull()
      .defaultNow(),
    leaseUntil: timestamp("lease_until", { withTimezone: true, mode: "date" }),
    expiresAt: timestamp("expires_at", {
      withTimezone: true,
      mode: "date",
    }).notNull(),
    sentAt: timestamp("sent_at", { withTimezone: true, mode: "date" }),
    lastError: text("last_error"),
  },
  (t) => [
    index("notification_delivery_pending_idx").on(t.status, t.nextAttemptAt),
  ],
);
export const scheduledAnnouncement = pgTable("scheduled_announcement", {
  id: text("id").primaryKey(),
  buildingId: text("building_id")
    .notNull()
    .references(() => building.id, { onDelete: "cascade" }),
  createdBy: text("created_by").references(() => user.id, {
    onDelete: "set null",
  }),
  title: text("title").notNull(),
  body: text("body").notNull(),
  audience: text("audience", {
    enum: ["all", "residents", "managers", "unit"],
  }).notNull(),
  unitId: text("unit_id").references(() => unit.id, { onDelete: "cascade" }),
  sendAt: timestamp("send_at", { withTimezone: true, mode: "date" }).notNull(),
  processedAt: timestamp("processed_at", { withTimezone: true, mode: "date" }),
  cancelledAt: timestamp("cancelled_at", { withTimezone: true, mode: "date" }),
  createdAt: timestamp("created_at", { withTimezone: true, mode: "date" })
    .notNull()
    .defaultNow(),
});

export const chatMessage = pgTable(
  "chat_message",
  {
    id: text("id").primaryKey(),
    buildingId: text("building_id")
      .notNull()
      .references(() => building.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    body: text("body").notNull().default(""),
    imageKey: text("image_key"),
    imageMimeType: text("image_mime_type"),
    imageName: text("image_name"),
    editedAt: timestamp("edited_at", {
      withTimezone: true,
      mode: "date",
      precision: 3,
    }),
    deletedAt: timestamp("deleted_at", {
      withTimezone: true,
      mode: "date",
      precision: 3,
    }),
    createdAt: timestamp("created_at", {
      withTimezone: true,
      mode: "date",
      precision: 3,
    })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("idx_chat_message_building_created").on(t.buildingId, t.createdAt),
    index("idx_chat_message_user").on(t.userId),
  ],
);

export const chargeRecommendation = pgTable("charge_recommendation", {
  id: text("id").primaryKey(),
  buildingId: text("building_id")
    .notNull()
    .references(() => building.id, { onDelete: "cascade" }),
  monthsWindow: integer("months_window").notNull(),
  suggestedMonthlyRial: bigint("suggested_monthly_rial", {
    mode: "number",
  }).notNull(),
  breakdownJson: text("breakdown_json").notNull(),
  computedAt: timestamp("computed_at", {
    withTimezone: true,
    mode: "date",
    precision: 3,
  }).notNull(),
});

export const rateAdjustment = pgTable("rate_adjustment", {
  id: text("id").primaryKey(),
  categoryId: text("category_id")
    .notNull()
    .references(() => expenseCategory.id, { onDelete: "cascade" }),
  previousValue: bigint("previous_value", { mode: "number" }),
  newValue: bigint("new_value", { mode: "number" }),
  percentChange: integer("percent_change"),
  reason: text("reason"),
  adjustedByUserId: text("adjusted_by_user_id").references(() => user.id),
  createdAt: timestamp("created_at", {
    withTimezone: true,
    mode: "date",
    precision: 3,
  })
    .notNull()
    .defaultNow(),
});

export const maintenanceTicket = pgTable("maintenance_ticket", {
  id: text("id").primaryKey(),
  deletedAt: timestamp("deleted_at", {
    withTimezone: true,
    mode: "date",
    precision: 3,
  }),
  buildingId: text("building_id")
    .notNull()
    .references(() => building.id, { onDelete: "cascade" }),
  unitId: text("unit_id").references(() => unit.id, { onDelete: "set null" }),
  createdBy: text("created_by")
    .notNull()
    .references(() => user.id),
  title: text("title").notNull(),
  description: text("description"),
  priority: text("priority", { enum: ["normal", "urgent"] })
    .notNull()
    .default("normal"),
  status: text("status", { enum: ["open", "in_progress", "resolved"] })
    .notNull()
    .default("open"),
  scheduledAt: timestamp("scheduled_at", {
    withTimezone: true,
    mode: "date",
    precision: 3,
  }),
  createdAt: timestamp("created_at", {
    withTimezone: true,
    mode: "date",
    precision: 3,
  })
    .notNull()
    .defaultNow(),
});

export const buildingRelations = relations(building, ({ many }) => ({
  units: many(unit),
  categories: many(expenseCategory),
  periods: many(billingPeriod),
}));

export const unitRelations = relations(unit, ({ one, many }) => ({
  building: one(building, {
    fields: [unit.buildingId],
    references: [building.id],
  }),
  invoices: many(unitInvoice),
}));

/** Manager corrections are reversible; snapshots retain the original financial evidence. */
export const managementEvent = pgTable("management_event", {
  id: text("id").primaryKey(),
  buildingId: text("building_id")
    .notNull()
    .references(() => building.id, { onDelete: "cascade" }),
  actorId: text("actor_id").references(() => user.id, { onDelete: "set null" }),
  entityType: text("entity_type").notNull(),
  entityId: text("entity_id").notNull(),
  action: text("action").notNull(),
  label: text("label").notNull(),
  beforeJson: text("before_json"),
  afterJson: text("after_json"),
  createdAt: timestamp("created_at", {
    withTimezone: true,
    mode: "date",
    precision: 3,
  })
    .notNull()
    .defaultNow(),
});


/* ============================================================================
 * SaaS Platform, Subscriptions, Gateways, Kavenegar SMS & Support Tables
 * ============================================================================ */

export const saasPlan = pgTable("saas_plan", {
  code: text("code", { enum: planCodes }).primaryKey(),
  name: text("name").notNull(),
  description: text("description").notNull().default(""),
  maxUnits: integer("max_units"),
  maxBuildings: integer("max_buildings"),
  monthlyPriceRial: bigint("monthly_price_rial", { mode: "number" })
    .notNull()
    .default(0),
  yearlyPriceRial: bigint("yearly_price_rial", { mode: "number" })
    .notNull()
    .default(0),
  trialDays: integer("trial_days").notNull().default(0),
  features: jsonb("features").$type<string[]>().notNull().default([]),
  active: boolean("active").notNull().default(true),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: timestamp("created_at", {
    withTimezone: true,
    mode: "date",
    precision: 3,
  })
    .notNull()
    .defaultNow(),
});

export const buildingSubscription = pgTable("building_subscription", {
  id: text("id").primaryKey(),
  buildingId: text("building_id")
    .notNull()
    .unique()
    .references(() => building.id, { onDelete: "cascade" }),
  planCode: text("plan_code", { enum: planCodes })
    .notNull()
    .references(() => saasPlan.code),
  status: text("status", {
    enum: ["trial", "active", "past_due", "expired", "suspended"],
  })
    .notNull()
    .default("trial"),
  billingCycle: text("billing_cycle", {
    enum: ["trial", "monthly", "yearly", "lifetime"],
  })
    .notNull()
    .default("trial"),
  startsAt: timestamp("starts_at", {
    withTimezone: true,
    mode: "date",
    precision: 3,
  })
    .notNull()
    .defaultNow(),
  endsAt: timestamp("ends_at", {
    withTimezone: true,
    mode: "date",
    precision: 3,
  }),
  maxUnitsOverride: integer("max_units_override"),
  notes: text("notes"),
  updatedAt: timestamp("updated_at", {
    withTimezone: true,
    mode: "date",
    precision: 3,
  })
    .notNull()
    .defaultNow(),
  createdAt: timestamp("created_at", {
    withTimezone: true,
    mode: "date",
    precision: 3,
  })
    .notNull()
    .defaultNow(),
});

export const paymentGatewayConfig = pgTable("payment_gateway_config", {
  provider: text("provider", { enum: gatewayProviders }).primaryKey(),
  displayName: text("display_name").notNull(),
  enabled: boolean("enabled").notNull().default(false),
  sandbox: boolean("sandbox").notNull().default(true),
  encryptedMerchantKey: text("encrypted_merchant_key"),
  encryptedApiSecret: text("encrypted_api_secret"),
  cardNumber: text("card_number"),
  cardHolder: text("card_holder"),
  sheba: text("sheba"),
  sortOrder: integer("sort_order").notNull().default(0),
  updatedAt: timestamp("updated_at", {
    withTimezone: true,
    mode: "date",
    precision: 3,
  })
    .notNull()
    .defaultNow(),
});

export const smsProviderConfig = pgTable("sms_provider_config", {
  id: text("id").primaryKey(),
  enabled: boolean("enabled").notNull().default(false),
  mode: text("mode", { enum: ["demo", "live"] })
    .notNull()
    .default("demo"),
  baseUrl: text("base_url")
    .notNull()
    .default("https://api.kavenegar.com/v1"),
  encryptedApiKey: text("encrypted_api_key"),
  otpTemplate: text("otp_template").notNull().default("appverify"),
  noticeTemplate: text("notice_template"),
  timeoutMs: integer("timeout_ms").notNull().default(15000),
  pricePerSmsRial: bigint("price_per_sms_rial", { mode: "number" })
    .notNull()
    .default(500),
  updatedAt: timestamp("updated_at", {
    withTimezone: true,
    mode: "date",
    precision: 3,
  })
    .notNull()
    .defaultNow(),
});

export const smsPackage = pgTable("sms_package", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  smsCount: integer("sms_count").notNull(),
  priceRial: bigint("price_rial", { mode: "number" }).notNull(),
  active: boolean("active").notNull().default(true),
  sortOrder: integer("sort_order").notNull().default(0),
});

export const smsLog = pgTable(
  "sms_log",
  {
    id: text("id").primaryKey(),
    buildingId: text("building_id").references(() => building.id, {
      onDelete: "set null",
    }),
    userId: text("user_id").references(() => user.id, { onDelete: "set null" }),
    phone: text("phone").notNull(),
    kind: text("kind", { enum: ["otp", "invoice", "reminder", "notice"] })
      .notNull()
      .default("otp"),
    template: text("template").notNull(),
    status: text("status", { enum: ["sent", "demo", "failed"] }).notNull(),
    costCredits: integer("cost_credits").notNull().default(1),
    errorMessage: text("error_message"),
    createdAt: timestamp("created_at", {
      withTimezone: true,
      mode: "date",
      precision: 3,
    })
      .notNull()
      .defaultNow(),
  },
  (t) => [index("sms_log_building_idx").on(t.buildingId, t.createdAt)],
);

export const otpChallenge = pgTable(
  "otp_challenge",
  {
    id: text("id").primaryKey(),
    phone: text("phone").notNull(),
    buildingId: text("building_id").references(() => building.id, {
      onDelete: "set null",
    }),
    purpose: text("purpose", { enum: ["login", "signup", "admin"] })
      .notNull()
      .default("login"),
    codeHash: text("code_hash").notNull(),
    attempts: integer("attempts").notNull().default(0),
    expiresAt: timestamp("expires_at", {
      withTimezone: true,
      mode: "date",
      precision: 3,
    }).notNull(),
    createdAt: timestamp("created_at", {
      withTimezone: true,
      mode: "date",
      precision: 3,
    })
      .notNull()
      .defaultNow(),
  },
  (t) => [index("otp_challenge_phone_idx").on(t.phone, t.createdAt)],
);

export const coupon = pgTable("coupon", {
  code: text("code").primaryKey(),
  discountType: text("discount_type", { enum: ["percent", "fixed"] })
    .notNull()
    .default("percent"),
  discountValue: bigint("discount_value", { mode: "number" }).notNull(),
  maxUses: integer("max_uses"),
  usedCount: integer("used_count").notNull().default(0),
  expiresAt: timestamp("expires_at", {
    withTimezone: true,
    mode: "date",
    precision: 3,
  }),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at", {
    withTimezone: true,
    mode: "date",
    precision: 3,
  })
    .notNull()
    .defaultNow(),
});

export const saasOrder = pgTable(
  "saas_order",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    buildingId: text("building_id").references(() => building.id, {
      onDelete: "set null",
    }),
    kind: text("kind", { enum: ["subscription", "sms_pack"] }).notNull(),
    planCode: text("plan_code", { enum: planCodes }),
    billingCycle: text("billing_cycle", { enum: ["monthly", "yearly"] }),
    smsPackId: text("sms_pack_id"),
    smsCount: integer("sms_count"),
    couponCode: text("coupon_code"),
    subtotalRial: bigint("subtotal_rial", { mode: "number" }).notNull(),
    discountRial: bigint("discount_rial", { mode: "number" })
      .notNull()
      .default(0),
    amountRial: bigint("amount_rial", { mode: "number" }).notNull(),
    gatewayProvider: text("gateway_provider", {
      enum: gatewayProviders,
    }).notNull(),
    gatewayAuthority: text("gateway_authority"),
    gatewayRefId: text("gateway_ref_id"),
    receiptImageUrl: text("receipt_image_url"),
    cardTrackingCode: text("card_tracking_code"),
    status: text("status", {
      enum: ["pending", "awaiting_review", "paid", "rejected", "cancelled"],
    })
      .notNull()
      .default("pending"),
    adminNote: text("admin_note"),
    paidAt: timestamp("paid_at", {
      withTimezone: true,
      mode: "date",
      precision: 3,
    }),
    createdAt: timestamp("created_at", {
      withTimezone: true,
      mode: "date",
      precision: 3,
    })
      .notNull()
      .defaultNow(),
  },
  (t) => [index("saas_order_user_idx").on(t.userId, t.createdAt)],
);

export const supportTicket = pgTable("support_ticket", {
  id: text("id").primaryKey(),
  userId: text("user_id").references(() => user.id, { onDelete: "set null" }),
  buildingId: text("building_id").references(() => building.id, {
    onDelete: "set null",
  }),
  contactName: text("contact_name").notNull(),
  contactPhone: text("contact_phone").notNull(),
  subject: text("subject").notNull(),
  category: text("category", { enum: ["support", "sales", "demo", "billing"] })
    .notNull()
    .default("support"),
  status: text("status", { enum: ["open", "answered", "closed"] })
    .notNull()
    .default("open"),
  priority: text("priority", { enum: ["normal", "urgent"] })
    .notNull()
    .default("normal"),
  createdAt: timestamp("created_at", {
    withTimezone: true,
    mode: "date",
    precision: 3,
  })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", {
    withTimezone: true,
    mode: "date",
    precision: 3,
  })
    .notNull()
    .defaultNow(),
});

export const supportMessage = pgTable("support_message", {
  id: text("id").primaryKey(),
  ticketId: text("ticket_id")
    .notNull()
    .references(() => supportTicket.id, { onDelete: "cascade" }),
  senderRole: text("sender_role", { enum: ["user", "admin"] }).notNull(),
  senderName: text("sender_name").notNull(),
  body: text("body").notNull(),
  createdAt: timestamp("created_at", {
    withTimezone: true,
    mode: "date",
    precision: 3,
  })
    .notNull()
    .defaultNow(),
});

/* ============================================================================
 * Optional Building Management Modules (Sub-meters, Polls, Amenities, Leases)
 * ============================================================================ */

export const unitMeterReading = pgTable("unit_meter_reading", {
  id: text("id").primaryKey(),
  buildingId: text("building_id")
    .notNull()
    .references(() => building.id, { onDelete: "cascade" }),
  unitId: text("unit_id")
    .notNull()
    .references(() => unit.id, { onDelete: "cascade" }),
  periodId: text("period_id").references(() => billingPeriod.id, {
    onDelete: "set null",
  }),
  meterType: text("meter_type", { enum: ["water", "electricity", "gas"] })
    .notNull()
    .default("water"),
  previousValue: integer("previous_value").notNull(),
  currentValue: integer("current_value").notNull(),
  unitRateRial: bigint("unit_rate_rial", { mode: "number" }).notNull(),
  totalRial: bigint("total_rial", { mode: "number" }).notNull(),
  readingDate: timestamp("reading_date", {
    withTimezone: true,
    mode: "date",
    precision: 3,
  })
    .notNull()
    .defaultNow(),
  note: text("note"),
  createdAt: timestamp("created_at", {
    withTimezone: true,
    mode: "date",
    precision: 3,
  })
    .notNull()
    .defaultNow(),
});

export const buildingPoll = pgTable("building_poll", {
  id: text("id").primaryKey(),
  buildingId: text("building_id")
    .notNull()
    .references(() => building.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  description: text("description"),
  options: jsonb("options")
    .$type<{ id: string; label: string }[]>()
    .notNull()
    .default([]),
  weightBy: text("weight_by", { enum: ["unit", "area"] })
    .notNull()
    .default("unit"),
  closesAt: timestamp("closes_at", {
    withTimezone: true,
    mode: "date",
    precision: 3,
  }),
  status: text("status", { enum: ["open", "closed"] })
    .notNull()
    .default("open"),
  createdBy: text("created_by").references(() => user.id, {
    onDelete: "set null",
  }),
  createdAt: timestamp("created_at", {
    withTimezone: true,
    mode: "date",
    precision: 3,
  })
    .notNull()
    .defaultNow(),
});

export const buildingPollVote = pgTable("building_poll_vote", {
  id: text("id").primaryKey(),
  pollId: text("poll_id")
    .notNull()
    .references(() => buildingPoll.id, { onDelete: "cascade" }),
  unitId: text("unit_id")
    .notNull()
    .references(() => unit.id, { onDelete: "cascade" }),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  optionId: text("option_id").notNull(),
  weight: integer("weight").notNull().default(1),
  createdAt: timestamp("created_at", {
    withTimezone: true,
    mode: "date",
    precision: 3,
  })
    .notNull()
    .defaultNow(),
});

export const buildingAmenity = pgTable("building_amenity", {
  id: text("id").primaryKey(),
  buildingId: text("building_id")
    .notNull()
    .references(() => building.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  description: text("description"),
  hourlyFeeRial: bigint("hourly_fee_rial", { mode: "number" })
    .notNull()
    .default(0),
  rules: text("rules"),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at", {
    withTimezone: true,
    mode: "date",
    precision: 3,
  })
    .notNull()
    .defaultNow(),
});

export const amenityBooking = pgTable("amenity_booking", {
  id: text("id").primaryKey(),
  amenityId: text("amenity_id")
    .notNull()
    .references(() => buildingAmenity.id, { onDelete: "cascade" }),
  buildingId: text("building_id")
    .notNull()
    .references(() => building.id, { onDelete: "cascade" }),
  unitId: text("unit_id")
    .notNull()
    .references(() => unit.id, { onDelete: "cascade" }),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  bookingDate: text("booking_date").notNull(),
  startTime: text("start_time").notNull(),
  endTime: text("end_time").notNull(),
  status: text("status", {
    enum: ["pending", "approved", "rejected", "cancelled"],
  })
    .notNull()
    .default("pending"),
  note: text("note"),
  createdAt: timestamp("created_at", {
    withTimezone: true,
    mode: "date",
    precision: 3,
  })
    .notNull()
    .defaultNow(),
});

export const unitLeaseHistory = pgTable("unit_lease_history", {
  id: text("id").primaryKey(),
  buildingId: text("building_id")
    .notNull()
    .references(() => building.id, { onDelete: "cascade" }),
  unitId: text("unit_id")
    .notNull()
    .references(() => unit.id, { onDelete: "cascade" }),
  tenantName: text("tenant_name").notNull(),
  ownerName: text("owner_name"),
  startDate: text("start_date"),
  endDate: text("end_date"),
  closingBalanceRial: bigint("closing_balance_rial", { mode: "number" })
    .notNull()
    .default(0),
  clearanceIssuedAt: timestamp("clearance_issued_at", {
    withTimezone: true,
    mode: "date",
    precision: 3,
  }),
  note: text("note"),
  createdAt: timestamp("created_at", {
    withTimezone: true,
    mode: "date",
    precision: 3,
  })
    .notNull()
    .defaultNow(),
});
