import type { GatewayProvider, ManagementPreset, PlanCode } from "@vahedban/db";
import { toLatinDigits } from "@vahedban/ui";

export const planTitle: Record<PlanCode, string> = {
  trial: "آزمایشی",
  starter: "شروع",
  pro: "حرفه‌ای",
  tower: "برج و سازمان",
  vip_lifetime: "ویژهٔ دائمی",
};

export const subscriptionStatus = {
  trial: ["آزمایشی", "status-warning"],
  active: ["فعال", "status-success"],
  past_due: ["معوق", "status-warning"],
  expired: ["منقضی", "status-neutral"],
  suspended: ["معلق", "status-danger"],
} as const;

export const presetTitle: Record<ManagementPreset, string> = {
  fund_hybrid: "صندوق و هزینه‌های مشترک",
  direct: "پرداخت مستقیم",
  mixed_area_person: "ترکیب متراژ و نفرات",
  floor_weight: "ضریب طبقه",
  multi_block: "چندبلوک",
};

export const gatewayTitle: Record<GatewayProvider, string> = {
  zarinpal: "زرین‌پال",
  zibal: "زیبال",
  payping: "پی‌پینگ",
  card_to_card: "کارت‌به‌کارت",
  mock: "درگاه آزمایشی",
};

export const orderStatus = {
  paid: ["تأییدشده", "status-success"],
  awaiting_review: ["در انتظار بررسی", "status-warning"],
  pending: ["در انتظار پرداخت", "status-neutral"],
  rejected: ["ردشده", "status-danger"],
  cancelled: ["لغوشده", "status-neutral"],
} as const;

const dateFormat = new Intl.DateTimeFormat("fa-IR", {
  year: "numeric",
  month: "short",
  day: "numeric",
  timeZone: "Asia/Tehran",
});

export function adminDate(value: string) {
  return dateFormat.format(new Date(value));
}

export function adminSearchText(value: string) {
  return toLatinDigits(value)
    .replace(/[يك]/g, (letter) => (letter === "ي" ? "ی" : "ک"))
    .replace(/[\s\u200c]+/g, " ")
    .trim()
    .toLowerCase();
}
