export const periodTypes = [
  "monthly",
  "bimonthly",
  "quarterly",
  "custom",
] as const;
export type PeriodType = (typeof periodTypes)[number];

export type UtilityBill = {
  kind: "water" | "electricity" | "gas" | "other";
  billId: string;
  paymentId: string;
  subscriptionId: string;
  meterNumber: string;
  issuer: string;
  issuedOn: string;
  receivedOn: string;
  dueOn: string;
  periodStart: string;
  periodEnd: string;
  previousReading: string;
  currentReading: string;
  consumption: string;
  previousDebtRial: number | null;
  currentChargeRial: number | null;
};

export const notificationKinds = [
  "invoice",
  "charge_due",
  "bill_due",
  "payment",
  "announcement",
  "system",
] as const;
export type NotificationKind = (typeof notificationKinds)[number];

export type NotificationPolicy = {
  enabled: boolean;
  pushEnabled: boolean;
  invoice: boolean;
  charge_due: boolean;
  bill_due: boolean;
  payment: boolean;
  announcement: boolean;
  system: boolean;
  hour: number;
  minute: number;
  chargeLeadDays: number[];
  billLeadDays: number[];
  overdueEveryDays: number;
  maxOverdue: number;
};

export type NotificationPreferences = {
  pushEnabled: boolean;
  invoice: boolean;
  charge_due: boolean;
  bill_due: boolean;
  payment: boolean;
  announcement: boolean;
  system: boolean;
  quietStart: number;
  quietEnd: number;
  showDetails: boolean;
};

export const managementPresets = [
  "fund_hybrid",
  "direct",
  "mixed_area_person",
  "floor_weight",
  "multi_block",
] as const;
export type ManagementPreset = (typeof managementPresets)[number];

export type BuildingFeatureFlags = {
  latePenaltyEnabled: boolean;
  latePenaltyType: "percent" | "fixed";
  latePenaltyValue: number;
  earlyDiscountEnabled: boolean;
  earlyDiscountPercent: number;
  subMetersEnabled: boolean;
  pollsEnabled: boolean;
  amenitiesEnabled: boolean;
  parkingEnabled: boolean;
  multiBlockEnabled: boolean;
  smsOtpEnabled: boolean;
  smsNotificationsEnabled: boolean;
  mixedAreaPercent: number;
  mixedPersonPercent: number;
};

export const defaultBuildingFeatureFlags: BuildingFeatureFlags = {
  latePenaltyEnabled: false,
  latePenaltyType: "percent",
  latePenaltyValue: 2,
  earlyDiscountEnabled: false,
  earlyDiscountPercent: 0,
  subMetersEnabled: false,
  pollsEnabled: false,
  amenitiesEnabled: false,
  parkingEnabled: false,
  multiBlockEnabled: false,
  smsOtpEnabled: false,
  smsNotificationsEnabled: false,
  mixedAreaPercent: 70,
  mixedPersonPercent: 30,
};

export const gatewayProviders = [
  "zarinpal",
  "zibal",
  "payping",
  "card_to_card",
  "mock",
] as const;
export type GatewayProvider = (typeof gatewayProviders)[number];

export const planCodes = [
  "trial",
  "starter",
  "pro",
  "tower",
  "vip_lifetime",
] as const;
export type PlanCode = (typeof planCodes)[number];
