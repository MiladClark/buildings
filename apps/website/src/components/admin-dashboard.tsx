"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { toast } from "sonner";
import {
  Building2,
  Check,
  CreditCard,
  Headphones,
  LayoutGrid,
  LogOut,
  MessageSquareText,
  Receipt,
  TicketPercent,
  X,
} from "lucide-react";
import { VahedbanLogo, formatToman, toPersianDigits as fa } from "@vahedban/ui";
import type { GatewayProvider, PlanCode } from "@vahedban/db";
import {
  createCouponAdmin,
  replyAdminTicket,
  reviewOrderAdmin,
  saveGatewayConfigAdmin,
  saveKavenegarConfigAdmin,
  setAdminTicketStatus,
  toggleCouponAdmin,
  updateBuildingSubscriptionAdmin,
} from "@/lib/actions/admin";

type AdminProps = {
  adminName: string;
  stats: {
    totalBuildings: number;
    totalUnits: number;
    paidRevenueRial: number;
    pendingReviews: number;
    openTickets: number;
    smsSentCount: number;
  };
  buildings: {
    id: string;
    name: string;
    city: string | null;
    unitCount: number;
    smsBalance: number;
    preset: string;
    planCode: PlanCode;
    subStatus: "trial" | "active" | "past_due" | "expired" | "suspended";
    endsAt: string | null;
  }[];
  orders: {
    id: string;
    userName: string;
    buildingName: string;
    kind: string;
    planCode: string | null;
    billingCycle: string | null;
    smsCount: number | null;
    amountRial: number;
    gatewayProvider: string;
    cardTrackingCode: string | null;
    receiptImageUrl: string | null;
    status: string;
    createdAt: string;
  }[];
  gateways: {
    provider: GatewayProvider;
    displayName: string;
    enabled: boolean;
    sandbox: boolean;
    hasMerchantKey: boolean;
    cardNumber: string | null;
    cardHolder: string | null;
    sheba: string | null;
  }[];
  kavenegar: {
    enabled: boolean;
    mode: "demo" | "live";
    hasApiKey: boolean;
    otpTemplate: string;
    noticeTemplate: string;
    pricePerSmsRial: number;
  };
  smsLogs: {
    id: string;
    phone: string;
    kind: string;
    template: string;
    status: string;
    createdAt: string;
  }[];
  coupons: {
    code: string;
    discountType: "percent" | "fixed";
    discountValue: number;
    usedCount: number;
    maxUses: number | null;
    active: boolean;
  }[];
  tickets: {
    id: string;
    contactName: string;
    contactPhone: string;
    buildingName: string | null;
    subject: string;
    category: string;
    status: "open" | "answered" | "closed";
    createdAt: string;
    messages: {
      id: string;
      senderRole: "user" | "admin";
      senderName: string;
      body: string;
    }[];
  }[];
};

export function AdminDashboard(props: AdminProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [tab, setTab] = useState<
    "overview" | "buildings" | "orders" | "gateways" | "sms" | "support"
  >("overview");

  // Building edit state
  const [smsAdd, setSmsAdd] = useState<Record<string, string>>({});

  // Kavenegar state
  const [kavEnabled, setKavEnabled] = useState(props.kavenegar.enabled);
  const [kavMode, setKavMode] = useState<"demo" | "live">(props.kavenegar.mode);
  const [kavKey, setKavKey] = useState("");
  const [kavTpl, setKavTpl] = useState(props.kavenegar.otpTemplate);
  const [kavNoticeTpl, setKavNoticeTpl] = useState(props.kavenegar.noticeTemplate);
  const [kavPrice, setKavPrice] = useState(String(Math.ceil(props.kavenegar.pricePerSmsRial / 10)));

  // Coupon create state
  const [cCode, setCCode] = useState("");
  const [cType, setCType] = useState<"percent" | "fixed">("percent");
  const [cValue, setCValue] = useState("20");
  const [cMax, setCMax] = useState("");

  // Support replies
  const [replies, setReplies] = useState<Record<string, string>>({});

  // Gateway form states
  const [gwStates, setGwStates] = useState(() =>
    Object.fromEntries(
      props.gateways.map((g) => [
        g.provider,
        {
          displayName: g.displayName,
          enabled: g.enabled,
          sandbox: g.sandbox,
          merchantKey: "",
          cardNumber: g.cardNumber ?? "",
          cardHolder: g.cardHolder ?? "",
          sheba: g.sheba ?? "",
        },
      ]),
    ),
  );

  async function logout() {
    await fetch("/api/admin/logout", { method: "POST" });
    router.push("/admin/login");
    router.refresh();
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-30 border-b border-border bg-card/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <VahedbanLogo size={36} showShadow={false} />
            <div>
              <p className="text-sm font-extrabold">پنل سوپرادمین واحدبان</p>
              <p className="text-[11px] text-muted-foreground">
                مدیریت فروش، اشتراک‌ها، درگاه‌ها، کاوه‌نگار و پشتیبانی ({props.adminName})
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <Link
              href="/"
              className="rounded-lg border border-border px-3 py-1.5 font-medium hover:bg-muted"
            >
              مشاهده وب‌سایت
            </Link>
            <button
              type="button"
              onClick={logout}
              className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-destructive hover:bg-destructive/10"
            >
              <LogOut size={14} />
              خروج
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
        <nav className="flex flex-wrap gap-2 border-b border-border pb-3 text-xs">
          {[
            { id: "overview" as const, label: "نمای کلی", icon: LayoutGrid },
            { id: "buildings" as const, label: `ساختمان‌ها (${fa(String(props.buildings.length))})`, icon: Building2 },
            {
              id: "orders" as const,
              label: `سفارش‌ها و فیش‌ها${props.stats.pendingReviews ? ` (${fa(String(props.stats.pendingReviews))})` : ""}`,
              icon: Receipt,
            },
            { id: "gateways" as const, label: "درگاه‌ها و تخفیف", icon: CreditCard },
            { id: "sms" as const, label: "پیامک کاوه‌نگار", icon: MessageSquareText },
            {
              id: "support" as const,
              label: `پشتیبانی و دمو (${fa(String(props.stats.openTickets))})`,
              icon: Headphones,
            },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 font-medium transition-colors ${
                tab === item.id
                  ? "bg-primary text-primary-foreground"
                  : "bg-card text-muted-foreground hover:bg-muted hover:text-foreground"
              }`}
            >
              <item.icon size={14} />
              {item.label}
            </button>
          ))}
        </nav>

        {tab === "overview" && (
          <div className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {[
                { label: "تعداد کل ساختمان‌ها", val: fa(String(props.stats.totalBuildings)) },
                { label: "کل واحدهای فعال", val: fa(String(props.stats.totalUnits)) },
                { label: "درآمد تاییدشده فروش", val: formatToman(props.stats.paidRevenueRial) },
                { label: "فیش کارت‌به‌کارت در انتظار بررسی", val: fa(String(props.stats.pendingReviews)) },
                { label: "تیکت‌ها و درخواست‌های باز", val: fa(String(props.stats.openTickets)) },
                { label: "پیامک‌های ارسال‌شده", val: fa(String(props.stats.smsSentCount)) },
              ].map((s) => (
                <div key={s.label} className="panel p-5">
                  <p className="text-xs text-muted-foreground">{s.label}</p>
                  <p className="mt-2.5 text-2xl font-extrabold text-primary">
                    {s.val}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === "buildings" && (
          <section className="panel divide-y divide-border">
            {props.buildings.map((b) => (
              <div
                key={b.id}
                className="flex flex-wrap items-center justify-between gap-4 p-5 text-xs"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-bold">{b.name}</h3>
                    <span
                      className={`status ${
                        b.planCode === "vip_lifetime" || b.subStatus === "active"
                          ? "status-success"
                          : b.subStatus === "suspended"
                            ? "status-danger"
                            : "status-warning"
                      }`}
                    >
                      {b.planCode} · {b.subStatus}
                    </span>
                  </div>
                  <p className="text-muted-foreground">
                    {b.city || "شهر ثبت نشده"} · {fa(String(b.unitCount))} واحد ·
                    اعتبار پیامک: <strong>{fa(String(b.smsBalance))}</strong> · مدل:{" "}
                    {b.preset}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() =>
                      startTransition(async () => {
                        await updateBuildingSubscriptionAdmin({
                          buildingId: b.id,
                          planCode: "vip_lifetime",
                          status: "active",
                        });
                        toast.success(`وضعیت VIP دائمی برای «${b.name}» فعال شد.`);
                        router.refresh();
                      })
                    }
                    className="rounded-lg border border-primary/40 bg-secondary px-2.5 py-1.5 font-medium text-primary hover:bg-primary hover:text-primary-foreground"
                  >
                    تنظیم VIP دائمی
                  </button>
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() =>
                      startTransition(async () => {
                        await updateBuildingSubscriptionAdmin({
                          buildingId: b.id,
                          planCode: b.planCode === "trial" ? "pro" : b.planCode,
                          status: "active",
                          addDays: 30,
                        });
                        toast.success("۳۰ روز به اشتراک اضافه شد.");
                        router.refresh();
                      })
                    }
                    className="rounded-lg border border-border px-2.5 py-1.5 hover:bg-muted"
                  >
                    +۳۰ روز
                  </button>
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() =>
                      startTransition(async () => {
                        await updateBuildingSubscriptionAdmin({
                          buildingId: b.id,
                          planCode: b.planCode,
                          status:
                            b.subStatus === "suspended" ? "active" : "suspended",
                        });
                        toast.success("وضعیت ساختمان به‌روز شد.");
                        router.refresh();
                      })
                    }
                    className="rounded-lg border border-border px-2.5 py-1.5 text-destructive hover:bg-destructive/10"
                  >
                    {b.subStatus === "suspended" ? "رفع تعلیق" : "تعلیق"}
                  </button>
                  <div className="flex items-center gap-1">
                    <input
                      type="number"
                      min={1}
                      placeholder="+پیامک"
                      value={smsAdd[b.id] ?? ""}
                      onChange={(e) =>
                        setSmsAdd((p) => ({ ...p, [b.id]: e.target.value }))
                      }
                      className="form-control !h-8 w-20 !px-2 text-xs"
                    />
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() => {
                        const qty = Number(smsAdd[b.id] || 0);
                        if (qty <= 0) return;
                        startTransition(async () => {
                          await updateBuildingSubscriptionAdmin({
                            buildingId: b.id,
                            planCode: b.planCode,
                            status: b.subStatus === "past_due" ? "active" : b.subStatus,
                            smsTopUp: qty,
                          });
                          setSmsAdd((p) => ({ ...p, [b.id]: "" }));
                          toast.success(`${fa(String(qty))} پیامک شارژ شد.`);
                          router.refresh();
                        });
                      }}
                      className="rounded-lg bg-primary px-2.5 py-1.5 font-medium text-primary-foreground"
                    >
                      شارژ
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </section>
        )}

        {tab === "orders" && (
          <section className="panel divide-y divide-border">
            {props.orders.length === 0 ? (
              <p className="p-8 text-center text-xs text-muted-foreground">
                هنوز سفارشی ثبت نشده است.
              </p>
            ) : (
              props.orders.map((o) => (
                <div
                  key={o.id}
                  className="flex flex-wrap items-center justify-between gap-4 p-5 text-xs"
                >
                  <div className="space-y-1">
                    <p className="font-bold">
                      {o.buildingName} · {o.userName} —{" "}
                      {o.kind === "sms_pack"
                        ? `بسته ${fa(String(o.smsCount ?? 0))} پیامک`
                        : `اشتراک ${o.planCode} (${o.billingCycle === "yearly" ? "سالانه" : "ماهانه"})`}
                    </p>
                    <p className="text-muted-foreground">
                      درگاه: {o.gatewayProvider} · مبلغ:{" "}
                      <strong className="text-foreground">
                        {formatToman(o.amountRial)}
                      </strong>
                      {o.cardTrackingCode && ` · پیگیری: ${o.cardTrackingCode}`}
                    </p>
                    {o.receiptImageUrl && (
                      <a
                        href={o.receiptImageUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-block text-primary underline"
                      >
                        مشاهده تصویر فیش واریزی
                      </a>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`status ${
                        o.status === "paid"
                          ? "status-success"
                          : o.status === "awaiting_review"
                            ? "status-warning"
                            : "status-neutral"
                      }`}
                    >
                      {o.status === "paid"
                        ? "تأییدشده"
                        : o.status === "awaiting_review"
                          ? "در انتظار تأیید فیش"
                          : o.status === "rejected"
                            ? "ردشده"
                            : o.status}
                    </span>
                    {o.status === "awaiting_review" && (
                      <>
                        <button
                          type="button"
                          disabled={pending}
                          onClick={() =>
                            startTransition(async () => {
                              await reviewOrderAdmin(o.id, "approve");
                              toast.success("سفارش تأیید و فعال شد.");
                              router.refresh();
                            })
                          }
                          className="inline-flex items-center gap-1 rounded-lg bg-primary px-3 py-1.5 font-medium text-primary-foreground"
                        >
                          <Check size={14} />
                          تأیید و فعال‌سازی
                        </button>
                        <button
                          type="button"
                          disabled={pending}
                          onClick={() =>
                            startTransition(async () => {
                              await reviewOrderAdmin(o.id, "reject");
                              toast.success("سفارش رد شد.");
                              router.refresh();
                            })
                          }
                          className="inline-flex items-center gap-1 rounded-lg border border-destructive/40 px-3 py-1.5 text-destructive"
                        >
                          <X size={14} />
                          رد
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))
            )}
          </section>
        )}

        {tab === "gateways" && (
          <div className="grid items-start gap-6 lg:grid-cols-[1.3fr_1fr]">
            <div className="space-y-4">
              {props.gateways.map((g) => {
                const st = gwStates[g.provider];
                return (
                  <div key={g.provider} className="panel space-y-3 p-5 text-xs">
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="text-sm font-bold">{g.displayName}</h3>
                        <p className="text-muted-foreground">
                          کد: {g.provider} ·{" "}
                          {g.hasMerchantKey ? "کلید تنظیم شده" : "بدون کلید"}
                        </p>
                      </div>
                      <label className="flex cursor-pointer items-center gap-2 font-medium">
                        <input
                          type="checkbox"
                          checked={st.enabled}
                          onChange={(e) =>
                            setGwStates((p) => ({
                              ...p,
                              [g.provider]: { ...st, enabled: e.target.checked },
                            }))
                          }
                        />
                        فعال
                      </label>
                    </div>

                    {g.provider === "card_to_card" ? (
                      <div className="grid gap-3 sm:grid-cols-3">
                        <input
                          className="form-control"
                          dir="ltr"
                          placeholder="شماره کارت"
                          value={st.cardNumber}
                          onChange={(e) =>
                            setGwStates((p) => ({
                              ...p,
                              [g.provider]: { ...st, cardNumber: e.target.value },
                            }))
                          }
                        />
                        <input
                          className="form-control"
                          placeholder="نام صاحب حساب"
                          value={st.cardHolder}
                          onChange={(e) =>
                            setGwStates((p) => ({
                              ...p,
                              [g.provider]: { ...st, cardHolder: e.target.value },
                            }))
                          }
                        />
                        <input
                          className="form-control"
                          dir="ltr"
                          placeholder="شماره شبا IR..."
                          value={st.sheba}
                          onChange={(e) =>
                            setGwStates((p) => ({
                              ...p,
                              [g.provider]: { ...st, sheba: e.target.value },
                            }))
                          }
                        />
                      </div>
                    ) : g.provider !== "mock" ? (
                      <div className="grid items-center gap-3 sm:grid-cols-[1fr_auto]">
                        <input
                          className="form-control"
                          dir="ltr"
                          type="password"
                          placeholder={
                            g.hasMerchantKey
                              ? "کلید جدید (برای تغییر وارد کنید)"
                              : "Merchant ID / API Token"
                          }
                          value={st.merchantKey}
                          onChange={(e) =>
                            setGwStates((p) => ({
                              ...p,
                              [g.provider]: {
                                ...st,
                                merchantKey: e.target.value,
                              },
                            }))
                          }
                        />
                        <label className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={st.sandbox}
                            onChange={(e) =>
                              setGwStates((p) => ({
                                ...p,
                                [g.provider]: { ...st, sandbox: e.target.checked },
                              }))
                            }
                          />
                          حالت Sandbox
                        </label>
                      </div>
                    ) : null}

                    <button
                      type="button"
                      disabled={pending}
                      onClick={() =>
                        startTransition(async () => {
                          await saveGatewayConfigAdmin({
                            provider: g.provider,
                            displayName: st.displayName,
                            enabled: st.enabled,
                            sandbox: st.sandbox,
                            merchantKey: st.merchantKey,
                            cardNumber: st.cardNumber,
                            cardHolder: st.cardHolder,
                            sheba: st.sheba,
                          });
                          toast.success(`تنظیمات ${g.displayName} ذخیره شد.`);
                          router.refresh();
                        })
                      }
                      className="rounded-lg bg-primary px-4 py-2 font-medium text-primary-foreground"
                    >
                      ذخیره تنظیمات درگاه
                    </button>
                  </div>
                );
              })}
            </div>

            <section className="panel space-y-4 p-5 text-xs">
              <div className="flex items-center gap-2">
                <TicketPercent size={17} className="text-primary" />
                <h3 className="text-sm font-bold">کدهای تخفیف</h3>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  className="form-control"
                  dir="ltr"
                  placeholder="کد (مثلاً BAHAR30)"
                  value={cCode}
                  onChange={(e) => setCCode(e.target.value)}
                />
                <select
                  className="form-control"
                  value={cType}
                  onChange={(e) =>
                    setCType(e.target.value as "percent" | "fixed")
                  }
                >
                  <option value="percent">درصدی (٪)</option>
                  <option value="fixed">مبلغ ثابت (تومان)</option>
                </select>
                <input
                  className="form-control"
                  type="number"
                  placeholder="مقدار"
                  value={cValue}
                  onChange={(e) => setCValue(e.target.value)}
                />
                <input
                  className="form-control"
                  type="number"
                  placeholder="سقف مصرف (اختیاری)"
                  value={cMax}
                  onChange={(e) => setCMax(e.target.value)}
                />
              </div>
              <button
                type="button"
                disabled={pending}
                onClick={() =>
                  startTransition(async () => {
                    try {
                      await createCouponAdmin({
                        code: cCode,
                        discountType: cType,
                        discountValue:
                          cType === "fixed"
                            ? Number(cValue) * 10
                            : Number(cValue),
                        maxUses: cMax ? Number(cMax) : null,
                      });
                      setCCode("");
                      toast.success("کد تخفیف ساخته شد.");
                      router.refresh();
                    } catch (err) {
                      toast.error(err instanceof Error ? err.message : "خطا");
                    }
                  })
                }
                className="w-full rounded-lg bg-primary py-2 font-medium text-primary-foreground"
              >
                ساخت کد تخفیف
              </button>

              <div className="divide-y divide-border pt-2">
                {props.coupons.map((c) => (
                  <div
                    key={c.code}
                    className="flex items-center justify-between py-2.5"
                  >
                    <div>
                      <p dir="ltr" className="font-mono font-bold">
                        {c.code}
                      </p>
                      <p className="text-muted-foreground">
                        {c.discountType === "percent"
                          ? `${fa(String(c.discountValue))}٪`
                          : formatToman(c.discountValue)}{" "}
                        · مصرف: {fa(String(c.usedCount))}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        startTransition(async () => {
                          await toggleCouponAdmin(c.code, !c.active);
                          router.refresh();
                        })
                      }
                      className="rounded-lg border border-border px-2.5 py-1"
                    >
                      {c.active ? "غیرفعال کن" : "فعال کن"}
                    </button>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}

        {tab === "sms" && (
          <div className="grid items-start gap-6 lg:grid-cols-[1fr_1.3fr]">
            <section className="panel space-y-4 p-6 text-xs">
              <h2 className="text-sm font-bold">تنظیمات اتصال کاوه‌نگار (appverify)</h2>
              <label className="flex items-center gap-2 font-medium">
                <input
                  type="checkbox"
                  checked={kavEnabled}
                  onChange={(e) => setKavEnabled(e.target.checked)}
                />
                سرویس پیامک کاوه‌نگار در پلتفرم فعال باشد
              </label>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label>حالت اجرا</label>
                  <select
                    className="form-control"
                    value={kavMode}
                    onChange={(e) =>
                      setKavMode(e.target.value as "demo" | "live")
                    }
                  >
                    <option value="demo">آزمایشی (نمایش کد)</option>
                    <option value="live">زنده (ارسال کاوه‌نگار)</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label>نام تمپلیت OTP</label>
                  <input
                    className="form-control"
                    dir="ltr"
                    value={kavTpl}
                    onChange={(e) => setKavTpl(e.target.value)}
                  />
                </div>
              </div>
              <div className="space-y-1">
                <label>کلید API کاوه‌نگار (ذخیره رمزنگاری‌شده AES-256)</label>
                <input
                  className="form-control"
                  dir="ltr"
                  type="password"
                  placeholder={
                    props.kavenegar.hasApiKey
                      ? "کلید ثبت شده (برای جایگزینی وارد کنید)"
                      : "API Key کاوه‌نگار"
                  }
                  value={kavKey}
                  onChange={(e) => setKavKey(e.target.value)}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label>تمپلیت اطلاع‌رسانی (اختیاری)</label>
                  <input
                    className="form-control"
                    dir="ltr"
                    value={kavNoticeTpl}
                    onChange={(e) => setKavNoticeTpl(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <label>نرخ پایه هر پیامک (تومان)</label>
                  <input
                    className="form-control"
                    type="number"
                    value={kavPrice}
                    onChange={(e) => setKavPrice(e.target.value)}
                  />
                </div>
              </div>
              <button
                type="button"
                disabled={pending}
                onClick={() =>
                  startTransition(async () => {
                    await saveKavenegarConfigAdmin({
                      enabled: kavEnabled,
                      mode: kavMode,
                      apiKey: kavKey,
                      otpTemplate: kavTpl,
                      noticeTemplate: kavNoticeTpl,
                      pricePerSmsRial: Number(kavPrice || 50) * 10,
                    });
                    setKavKey("");
                    toast.success("تنظیمات کاوه‌نگار ذخیره شد.");
                    router.refresh();
                  })
                }
                className="w-full rounded-xl bg-primary py-2.5 font-semibold text-primary-foreground"
              >
                ذخیره تنظیمات کاوه‌نگار
              </button>
            </section>

            <section className="panel p-6 text-xs">
              <h2 className="mb-4 text-sm font-bold">گزارش آخرین پیامک‌ها</h2>
              {props.smsLogs.length === 0 ? (
                <p className="text-muted-foreground">هنوز پیامکی ثبت نشده است.</p>
              ) : (
                <div className="divide-y divide-border">
                  {props.smsLogs.map((l) => (
                    <div
                      key={l.id}
                      className="flex items-center justify-between py-2.5"
                    >
                      <div>
                        <p dir="ltr" className="font-mono font-semibold">
                          {l.phone}
                        </p>
                        <p className="text-muted-foreground">
                          {l.kind} · {l.template}
                        </p>
                      </div>
                      <span
                        className={`status ${
                          l.status === "sent"
                            ? "status-success"
                            : l.status === "demo"
                              ? "status-warning"
                              : "status-danger"
                        }`}
                      >
                        {l.status}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        {tab === "support" && (
          <div className="space-y-4">
            {props.tickets.length === 0 ? (
              <div className="panel p-8 text-center text-xs text-muted-foreground">
                هنوز تیکت یا درخواست مشاوره‌ای ثبت نشده است.
              </div>
            ) : (
              props.tickets.map((t) => (
                <div key={t.id} className="panel space-y-4 p-5 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-bold">{t.subject}</h3>
                      <p className="mt-1 text-muted-foreground">
                        {t.contactName} · <span dir="ltr">{fa(t.contactPhone)}</span>
                        {t.buildingName ? ` · ساختمان ${t.buildingName}` : ""} ·
                        دسته:{" "}
                        {t.category === "demo"
                          ? "مشاوره و دمو"
                          : t.category === "billing"
                            ? "اشتراک و مالی"
                            : t.category === "technical"
                              ? "فنی"
                              : "پشتیبانی"}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`status ${
                          t.status === "answered"
                            ? "status-success"
                            : t.status === "closed"
                              ? "status-neutral"
                              : "status-warning"
                        }`}
                      >
                        {t.status === "answered"
                          ? "پاسخ‌داده‌شده"
                          : t.status === "closed"
                            ? "بسته"
                            : "باز"}
                      </span>
                      {t.status !== "closed" && (
                        <button
                          type="button"
                          onClick={() =>
                            startTransition(async () => {
                              await setAdminTicketStatus(t.id, "closed");
                              router.refresh();
                            })
                          }
                          className="rounded-lg border border-border px-2.5 py-1"
                        >
                          بستن تیکت
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="space-y-2 border-t border-border pt-3">
                    {t.messages.map((m) => (
                      <div
                        key={m.id}
                        className={`rounded-xl px-4 py-2.5 ${
                          m.senderRole === "admin"
                            ? "bg-secondary/60"
                            : "bg-muted/60"
                        }`}
                      >
                        <p className="font-semibold">{m.senderName}</p>
                        <p className="mt-1 whitespace-pre-wrap">{m.body}</p>
                      </div>
                    ))}
                  </div>
                  {t.status !== "closed" && (
                    <div className="flex gap-2">
                      <input
                        className="form-control"
                        placeholder="پاسخ به مدیر یا مشتری..."
                        value={replies[t.id] ?? ""}
                        onChange={(e) =>
                          setReplies((p) => ({ ...p, [t.id]: e.target.value }))
                        }
                      />
                      <button
                        type="button"
                        disabled={pending}
                        onClick={() => {
                          const text = (replies[t.id] ?? "").trim();
                          if (!text) return;
                          startTransition(async () => {
                            await replyAdminTicket(t.id, text);
                            setReplies((p) => ({ ...p, [t.id]: "" }));
                            toast.success("پاسخ ارسال شد.");
                            router.refresh();
                          });
                        }}
                        className="shrink-0 rounded-xl bg-primary px-4 font-semibold text-primary-foreground"
                      >
                        ارسال پاسخ
                      </button>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        )}
      </main>
    </div>
  );
}
