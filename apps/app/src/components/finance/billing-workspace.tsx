"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Check,
  CreditCard,
  MessageSquareText,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FieldHint } from "@/components/ui/field-hint";
import {
  startManagerCheckout,
  updateBuildingSmsToggles,
} from "@/lib/actions/saas-manager";
import { formatToman, toPersianDigits as fa } from "@/lib/format/money";
import type { GatewayProvider, PlanCode } from "@vahedban/db";

type PlanRow = {
  code: PlanCode;
  name: string;
  description: string;
  maxUnits: number | null;
  maxBuildings: number | null;
  monthlyPriceRial: number;
  yearlyPriceRial: number;
  features: string[];
};

type SmsPackRow = {
  id: string;
  name: string;
  smsCount: number;
  priceRial: number;
};

type GatewayRow = {
  provider: GatewayProvider;
  displayName: string;
  cardNumber: string | null;
  cardHolder: string | null;
  sheba: string | null;
};

type OrderRow = {
  id: string;
  kind: "subscription" | "sms_pack";
  planCode: string | null;
  billingCycle: string | null;
  smsCount: number | null;
  amountRial: number;
  gatewayProvider: string;
  status: string;
  createdAt: string;
};

const STATUS_LABELS: Record<string, { text: string; tone: string }> = {
  paid: { text: "پرداخت‌شده", tone: "status-success" },
  awaiting_review: { text: "در انتظار بررسی فیش", tone: "status-warning" },
  pending: { text: "در انتظار پرداخت", tone: "status-neutral" },
  rejected: { text: "ردشده", tone: "status-danger" },
  cancelled: { text: "لغوشده", tone: "status-neutral" },
};

export function BillingWorkspace({
  subscription,
  smsBalance,
  smsOtpEnabled,
  smsNotificationsEnabled,
  plans,
  smsPackages,
  gateways,
  orders,
  paidSuccess,
  errorMessage,
}: {
  subscription: {
    planCode: PlanCode;
    planName: string;
    status: string;
    daysRemaining: number | null;
    maxUnits: number | null;
    isExpired: boolean;
  };
  smsBalance: number;
  smsOtpEnabled: boolean;
  smsNotificationsEnabled: boolean;
  plans: PlanRow[];
  smsPackages: SmsPackRow[];
  gateways: GatewayRow[];
  orders: OrderRow[];
  paidSuccess?: boolean;
  errorMessage?: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [cycle, setCycle] = useState<"monthly" | "yearly">("yearly");
  const [gateway, setGateway] = useState<GatewayProvider>(
    gateways[0]?.provider ?? "mock",
  );
  const [couponCode, setCouponCode] = useState("");
  const [cardTracking, setCardTracking] = useState("");
  const [receiptUrl, setReceiptUrl] = useState("");
  const [otpOn, setOtpOn] = useState(smsOtpEnabled);
  const [notifyOn, setNotifyOn] = useState(smsNotificationsEnabled);

  const selectedGateway = gateways.find((g) => g.provider === gateway);
  const purchasablePlans = plans.filter(
    (p) => p.code !== "trial" && p.code !== "vip_lifetime",
  );

  function handleSaveSms() {
    startTransition(async () => {
      try {
        await updateBuildingSmsToggles({
          smsOtpEnabled: otpOn,
          smsNotificationsEnabled: notifyOn,
        });
        toast.success("تنظیمات سرویس پیامک کاوه‌نگار ذخیره شد.");
        router.refresh();
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "خطا در ذخیره تنظیمات.");
      }
    });
  }

  function handleBuy(
    kind: "subscription" | "sms_pack",
    payload: { planCode?: PlanCode; smsPackId?: string },
  ) {
    if (gateway === "card_to_card" && !cardTracking.trim()) {
      toast.error("برای پرداخت کارت‌به‌کارت، شماره پیگیری فیش را وارد کنید.");
      return;
    }
    startTransition(async () => {
      try {
        const res = await startManagerCheckout({
          kind,
          planCode: payload.planCode,
          billingCycle: kind === "subscription" ? cycle : undefined,
          smsPackId: payload.smsPackId,
          couponCode: couponCode.trim() || undefined,
          gatewayProvider: gateway,
          cardTrackingCode: cardTracking.trim() || undefined,
          receiptImageUrl: receiptUrl.trim() || undefined,
        });
        if (res.redirectUrl) {
          window.location.href = res.redirectUrl;
        } else {
          toast.success(
            "فیش کارت‌به‌کارت ثبت شد و پس از تأیید پشتیبانی فعال می‌شود.",
          );
          setCardTracking("");
          setReceiptUrl("");
          router.refresh();
        }
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "خطا در ایجاد سفارش.");
      }
    });
  }

  return (
    <div className="space-y-6">
      {paidSuccess && (
        <div className="flex items-center gap-2.5 rounded-2xl border border-primary/30 bg-secondary px-5 py-3.5 text-xs font-medium text-primary">
          <ShieldCheck size={17} />
          پرداخت با موفقیت تأیید و اشتراک / اعتبار پیامک ساختمان فعال شد.
        </div>
      )}
      {errorMessage && (
        <div className="rounded-2xl border border-destructive/30 bg-destructive/10 px-5 py-3.5 text-xs font-medium text-destructive">
          {errorMessage}
        </div>
      )}

      {/* Status & SMS Wallet */}
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="panel p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs text-muted-foreground">وضعیت اشتراک فعلی</p>
              <h2 className="mt-1.5 text-xl font-bold">{subscription.planName}</h2>
            </div>
            <span
              className={`status ${
                subscription.planCode === "vip_lifetime" ||
                subscription.status === "active"
                  ? "status-success"
                  : subscription.isExpired
                    ? "status-danger"
                    : "status-warning"
              }`}
            >
              {subscription.planCode === "vip_lifetime"
                ? "VIP مادام‌العمر"
                : subscription.status === "trial"
                  ? `${fa(String(subscription.daysRemaining ?? 0))} روز باقی‌مانده`
                  : subscription.isExpired
                    ? "منقضی‌شده"
                    : `${fa(String(subscription.daysRemaining ?? 0))} روز فعال`}
            </span>
          </div>
          <p className="mt-3 text-xs text-muted-foreground">
            سقف واحد مجاز:{" "}
            <strong className="text-foreground">
              {subscription.maxUnits == null
                ? "نامحدود"
                : `${fa(String(subscription.maxUnits))} واحد`}
            </strong>
            {" · "}ورود با رمز عبور برای همه واحدها رایگان است.
          </p>
        </section>

        <section className="panel space-y-4 p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-1.5">
                <MessageSquareText size={16} className="text-primary" />
                <h2 className="text-sm font-bold">کیف پول پیامک کاوه‌نگار</h2>
                <FieldHint label="پیامک کاوه‌نگار">
                  در حالت عادی ورود با رمز عبور کاملاً رایگان است. با شارژ بسته
                  پیامک، ورود با کد تایید (OTP) و پیامک یادآوری سررسید برای
                  واحدهای این ساختمان فعال می‌شود.
                </FieldHint>
              </div>
              <p className="mt-2 text-2xl font-bold text-primary">
                {fa(smsBalance.toLocaleString("en-US"))} پیامک
              </p>
            </div>
          </div>

          <div className="space-y-2.5 border-t border-border pt-3 text-xs">
            <label className="flex cursor-pointer items-center gap-2.5">
              <input
                type="checkbox"
                checked={otpOn}
                onChange={(e) => setOtpOn(e.target.checked)}
              />
              <span>ورود دوحالته با کد پیامکی (OTP کاوه‌نگار) + رمز عبور</span>
            </label>
            <label className="flex cursor-pointer items-center gap-2.5">
              <input
                type="checkbox"
                checked={notifyOn}
                onChange={(e) => setNotifyOn(e.target.checked)}
              />
              <span>ارسال پیامک صدور فیش و یادآوری سررسید شارژ</span>
            </label>
          </div>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={pending}
            onClick={handleSaveSms}
          >
            ذخیره تنظیمات پیامک
          </Button>
        </section>
      </div>

      {/* Payment Gateway & Coupon Controls */}
      <section className="panel space-y-4 p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <CreditCard size={17} className="text-primary" />
            <h2 className="panel-title">روش پرداخت و کد تخفیف</h2>
          </div>
          <div className="flex items-center gap-2">
            <Input
              placeholder="کد تخفیف (اختیاری)"
              value={couponCode}
              onChange={(e) => setCouponCode(e.target.value)}
              className="!h-9 !min-h-9 w-44 text-xs"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {gateways.map((g) => (
            <button
              key={g.provider}
              type="button"
              onClick={() => setGateway(g.provider)}
              className={`rounded-xl border px-3.5 py-2 text-xs font-medium transition-colors ${
                gateway === g.provider
                  ? "border-primary bg-primary/10 text-primary"
                  : "border-border hover:bg-muted/50"
              }`}
            >
              {g.displayName}
            </button>
          ))}
        </div>

        {gateway === "card_to_card" && (
          <div className="space-y-3 rounded-xl border border-border bg-secondary/40 p-4 text-xs">
            <p className="font-semibold">اطلاعات واریز کارت‌به‌کارت:</p>
            <div className="flex flex-wrap gap-x-6 gap-y-1.5 text-muted-foreground">
              <span>
                شماره کارت:{" "}
                <strong dir="ltr" className="text-foreground">
                  {selectedGateway?.cardNumber || "در پنل سوپرادمین تنظیم شود"}
                </strong>
              </span>
              {selectedGateway?.cardHolder && (
                <span>
                  به نام:{" "}
                  <strong className="text-foreground">
                    {selectedGateway.cardHolder}
                  </strong>
                </span>
              )}
              {selectedGateway?.sheba && (
                <span>
                  شبا:{" "}
                  <strong dir="ltr" className="text-foreground">
                    {selectedGateway.sheba}
                  </strong>
                </span>
              )}
            </div>
            <div className="grid gap-3 pt-2 sm:grid-cols-2">
              <Input
                placeholder="شماره پیگیری / ۴ رقم آخر کارت (الزامی)"
                value={cardTracking}
                onChange={(e) => setCardTracking(e.target.value)}
              />
              <Input
                placeholder="لینک تصویر فیش (اختیاری)"
                dir="ltr"
                value={receiptUrl}
                onChange={(e) => setReceiptUrl(e.target.value)}
              />
            </div>
          </div>
        )}
      </section>

      {/* Subscription Plans */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold">پلن‌های اشتراک واحدبان</h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              انتخاب دوره سالانه حدود ۳۰٪ ارزان‌تر است.
            </p>
          </div>
          <div className="inline-flex rounded-xl border border-border bg-card p-1 text-xs">
            <button
              type="button"
              onClick={() => setCycle("monthly")}
              className={`rounded-lg px-3 py-1.5 font-medium ${
                cycle === "monthly" ? "bg-primary text-primary-foreground" : ""
              }`}
            >
              ماهانه
            </button>
            <button
              type="button"
              onClick={() => setCycle("yearly")}
              className={`rounded-lg px-3 py-1.5 font-medium ${
                cycle === "yearly" ? "bg-primary text-primary-foreground" : ""
              }`}
            >
              سالانه (۳۰٪ تخفیف)
            </button>
          </div>
        </div>

        <div className="grid gap-4 lg:grid-cols-3">
          {purchasablePlans.map((plan) => {
            const price =
              cycle === "yearly" ? plan.yearlyPriceRial : plan.monthlyPriceRial;
            const highlighted = plan.code === "pro";
            return (
              <div
                key={plan.code}
                className={`panel flex flex-col p-6 ${
                  highlighted ? "border-primary ring-1 ring-primary/30" : ""
                }`}
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-bold">{plan.name}</h3>
                  {highlighted && (
                    <span className="status status-success">محبوب‌ترین</span>
                  )}
                </div>
                <p className="mt-1.5 text-xs text-muted-foreground">
                  {plan.description}
                </p>
                <p className="mt-4 text-2xl font-extrabold text-primary">
                  {formatToman(price)}
                  <span className="ms-1 text-xs font-normal text-muted-foreground">
                    / {cycle === "yearly" ? "سالانه" : "ماهانه"}
                  </span>
                </p>
                <ul className="my-5 flex-1 space-y-2.5 text-xs">
                  {plan.features.map((f) => (
                    <li key={f} className="flex items-start gap-2">
                      <Check size={14} className="mt-0.5 shrink-0 text-primary" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
                <Button
                  type="button"
                  variant={highlighted ? "default" : "outline"}
                  disabled={pending}
                  onClick={() =>
                    handleBuy("subscription", { planCode: plan.code })
                  }
                  className="w-full"
                >
                  <Sparkles size={14} />
                  خرید / تمدید {plan.name}
                </Button>
              </div>
            );
          })}
        </div>
      </section>

      {/* SMS Packs */}
      <section className="space-y-4">
        <div>
          <h2 className="text-base font-bold">بسته‌های پیامک کاوه‌نگار</h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            بدون تاریخ انقضا — برای ورود OTP با الگوی appverify و یادآوری سررسید
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {smsPackages.map((pack) => (
            <div key={pack.id} className="panel flex flex-col justify-between p-5">
              <div>
                <p className="text-sm font-bold">{pack.name}</p>
                <p className="mt-2 text-lg font-extrabold text-primary">
                  {formatToman(pack.priceRial)}
                </p>
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={pending}
                onClick={() => handleBuy("sms_pack", { smsPackId: pack.id })}
                className="mt-4 w-full"
              >
                شارژ کیف پول پیامک
              </Button>
            </div>
          ))}
        </div>
      </section>

      {/* Orders History */}
      {orders.length > 0 && (
        <section className="panel">
          <div className="panel-head">
            <h2 className="panel-title">سابقه سفارش‌ها و پرداخت‌ها</h2>
          </div>
          <div className="divide-y divide-border px-6 pb-3">
            {orders.map((o) => {
              const st = STATUS_LABELS[o.status] ?? {
                text: o.status,
                tone: "status-neutral",
              };
              return (
                <div
                  key={o.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3.5 text-xs"
                >
                  <div>
                    <p className="font-semibold">
                      {o.kind === "sms_pack"
                        ? `شارژ ${fa(String(o.smsCount ?? 0))} پیامک`
                        : `اشتراک ${o.planCode} (${o.billingCycle === "yearly" ? "سالانه" : "ماهانه"})`}
                    </p>
                    <p className="mt-1 text-muted-foreground">
                      درگاه: {o.gatewayProvider}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <strong>{formatToman(o.amountRial)}</strong>
                    <span className={`status ${st.tone}`}>{st.text}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
