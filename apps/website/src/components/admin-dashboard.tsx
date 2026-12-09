"use client";

import { useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import {
  Building2,
  Check,
  Search,
  Receipt,
  TicketPercent,
  X,
} from "lucide-react";
import {
  formatPersianInt,
  formatToman,
  toPersianDigits as fa,
} from "@vahedban/ui";
import type { GatewayProvider, ManagementPreset, PlanCode } from "@vahedban/db";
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

import {
  AdminShell,
  adminHref,
  adminSections,
  type AdminSection,
} from "./admin-shell";
import { AdminOverview } from "./admin-overview";
import {
  adminDate,
  adminSearchText,
  gatewayTitle,
  orderStatus,
  planTitle,
  presetTitle,
  subscriptionStatus,
} from "./admin-display";
import "./admin-workspace.css";

export type AdminProps = {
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
    preset: ManagementPreset;
    planCode: PlanCode;
    subStatus: "trial" | "active" | "past_due" | "expired" | "suspended";
    endsAt: string | null;
  }[];
  orders: {
    id: string;
    userName: string;
    buildingName: string;
    kind: "subscription" | "sms_pack";
    planCode: PlanCode | null;
    billingCycle: string | null;
    smsCount: number | null;
    amountRial: number;
    gatewayProvider: GatewayProvider;
    cardTrackingCode: string | null;
    receiptImageUrl: string | null;
    status: keyof typeof orderStatus;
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
  const location = useSearchParams();
  const requestedSection = location.get("section");
  const tab =
    requestedSection && Object.hasOwn(adminSections, requestedSection)
      ? (requestedSection as AdminSection)
      : "overview";
  const queuedOnly = location.get("queue") === "1";
  const [search, setSearch] = useState("");
  const normalizedSearch = adminSearchText(search);
  const matches = (...values: (string | null)[]) =>
    adminSearchText(values.join(" ")).includes(normalizedSearch);
  const buildings =
    tab === "buildings"
      ? props.buildings.filter((b) =>
          matches(b.name, b.city, planTitle[b.planCode]),
        )
      : [];
  const orders =
    tab === "orders"
      ? props.orders.filter(
          (o) =>
            (!queuedOnly || o.status === "awaiting_review") &&
            matches(
              o.buildingName,
              o.userName,
              o.cardTrackingCode,
              orderStatus[o.status][0],
            ),
        )
      : [];
  const tickets =
    tab === "support"
      ? props.tickets.filter(
          (t) =>
            (!queuedOnly || t.status === "open") &&
            matches(t.subject, t.contactName, t.contactPhone, t.buildingName),
        )
      : [];

  function navigate(section: AdminSection, queue = false) {
    const href = adminHref(section) + (queue ? "&queue=1" : "");
    if (href !== window.location.pathname + window.location.search) {
      window.history.pushState(null, "", href);
    }
    setSearch("");
  }

  function toggleQueue() {
    const href = adminHref(tab) + (queuedOnly ? "" : "&queue=1");
    window.history.replaceState(null, "", href);
  }

  // Building edit state
  const [smsAdd, setSmsAdd] = useState<Record<string, string>>({});

  // Kavenegar state
  const [kavEnabled, setKavEnabled] = useState(props.kavenegar.enabled);
  const [kavMode, setKavMode] = useState<"demo" | "live">(props.kavenegar.mode);
  const [kavKey, setKavKey] = useState("");
  const [kavTpl, setKavTpl] = useState(props.kavenegar.otpTemplate);
  const [kavNoticeTpl, setKavNoticeTpl] = useState(
    props.kavenegar.noticeTemplate,
  );
  const [kavPrice, setKavPrice] = useState(
    String(Math.ceil(props.kavenegar.pricePerSmsRial / 10)),
  );

  // Coupon create state
  const [cCode, setCCode] = useState("");
  const [cType, setCType] = useState<"percent" | "fixed">("percent");
  const [cValue, setCValue] = useState("20");
  const [cMax, setCMax] = useState("");

  // Support replies
  const [replies, setReplies] = useState<Record<string, string>>({});

  // Gateway form states
  const [selectedGateway, setSelectedGateway] = useState<
    GatewayProvider | undefined
  >(props.gateways[0]?.provider);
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

  function runAction(action: () => Promise<void>) {
    startTransition(async () => {
      try {
        await action();
      } catch (error) {
        const message = error instanceof Error ? error.message : "";
        toast.error(
          /^\p{Script=Arabic}/u.test(message)
            ? message
            : "عملیات انجام نشد. دوباره تلاش کنید.",
        );
      }
    });
  }

  async function logout() {
    try {
      const response = await fetch("/api/admin/logout", { method: "POST" });
      if (!response.ok) throw new Error();
      router.replace("/admin/login");
      router.refresh();
    } catch {
      toast.error("خروج انجام نشد. دوباره تلاش کنید.");
    }
  }

  return (
    <AdminShell
      section={tab}
      adminName={props.adminName}
      counts={{
        orders: props.stats.pendingReviews,
        support: props.stats.openTickets,
      }}
      onNavigate={navigate}
      onLogout={logout}
    >
      {tab === "overview" && <AdminOverview {...props} onNavigate={navigate} />}

      {tab === "buildings" && (
        <section aria-label="فهرست ساختمان‌ها" className="admin-panel">
          <AdminListFilter
            label="جست‌وجوی ساختمان یا شهر"
            value={search}
            count={buildings.length}
            onChange={setSearch}
          />
          {buildings.length === 0 && (
            <p className="admin-empty">
              {search.trim()
                ? "ساختمانی با این مشخصات پیدا نشد."
                : "هنوز ساختمانی ثبت نشده است."}
            </p>
          )}
          <div className="admin-records">
            {buildings.map((b) => (
              <div key={b.id} className="admin-record">
                <div className="admin-record-identity">
                  <span className="admin-icon-tile">
                    <Building2 size={19} aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="admin-record-title">{b.name}</h2>
                      <span
                        className={
                          "status " + subscriptionStatus[b.subStatus][1]
                        }
                      >
                        {subscriptionStatus[b.subStatus][0]}
                      </span>
                    </div>
                    <p className="admin-record-meta">
                      {b.city && <span>{b.city}</span>}
                      <span>{formatPersianInt(b.unitCount)} واحد</span>
                      <span>{planTitle[b.planCode]}</span>
                      <span>{presetTitle[b.preset]}</span>
                    </p>
                    <p className="admin-record-meta">
                      <span>اعتبار پیامک {formatPersianInt(b.smsBalance)}</span>
                      {b.endsAt && (
                        <span>پایان اشتراک {adminDate(b.endsAt)}</span>
                      )}
                    </p>
                  </div>
                </div>

                <div className="admin-record-actions">
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() =>
                      runAction(async () => {
                        await updateBuildingSubscriptionAdmin({
                          buildingId: b.id,
                          planCode: "vip_lifetime",
                          status: "active",
                        });
                        toast.success(`اشتراک دائمی برای «${b.name}» فعال شد.`);
                        router.refresh();
                      })
                    }
                    className="admin-button"
                  >
                    فعال‌سازی اشتراک دائمی
                  </button>
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() =>
                      runAction(async () => {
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
                    className="admin-button"
                  >
                    تمدید ۳۰ روز
                  </button>
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() =>
                      runAction(async () => {
                        await updateBuildingSubscriptionAdmin({
                          buildingId: b.id,
                          planCode: b.planCode,
                          status:
                            b.subStatus === "suspended"
                              ? "active"
                              : "suspended",
                        });
                        toast.success("وضعیت ساختمان به‌روز شد.");
                        router.refresh();
                      })
                    }
                    className="admin-button admin-button--danger"
                  >
                    {b.subStatus === "suspended" ? "رفع تعلیق" : "تعلیق"}
                  </button>
                  <div className="flex items-center gap-1">
                    <input
                      type="number"
                      min={1}
                      aria-label={"تعداد پیامک برای " + b.name}
                      placeholder="تعداد پیامک"
                      value={smsAdd[b.id] ?? ""}
                      onChange={(e) =>
                        setSmsAdd((p) => ({ ...p, [b.id]: e.target.value }))
                      }
                      className="form-control w-28 !px-2 text-xs"
                    />
                    <button
                      type="button"
                      disabled={pending || Number(smsAdd[b.id] || 0) <= 0}
                      onClick={() => {
                        const qty = Number(smsAdd[b.id] || 0);
                        if (qty <= 0) return;
                        runAction(async () => {
                          await updateBuildingSubscriptionAdmin({
                            buildingId: b.id,
                            planCode: b.planCode,
                            status:
                              b.subStatus === "past_due"
                                ? "active"
                                : b.subStatus,
                            smsTopUp: qty,
                          });
                          setSmsAdd((p) => ({ ...p, [b.id]: "" }));
                          toast.success(`${fa(String(qty))} پیامک شارژ شد.`);
                          router.refresh();
                        });
                      }}
                      className="admin-button admin-button--primary"
                    >
                      شارژ پیامک
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {tab === "orders" && (
        <section className="admin-panel" aria-label="فهرست سفارش‌ها">
          <AdminListFilter
            label="جست‌وجوی ساختمان، نام یا کد پیگیری"
            value={search}
            count={orders.length}
            onChange={setSearch}
            queue={{
              label: "در انتظار بررسی",
              active: queuedOnly,
              toggle: toggleQueue,
            }}
          />
          {orders.length === 0 ? (
            <p className="admin-empty">
              {search.trim()
                ? "سفارشی با این مشخصات پیدا نشد."
                : queuedOnly
                  ? "فیشی در انتظار بررسی نیست."
                  : "هنوز سفارشی ثبت نشده است."}
            </p>
          ) : (
            <div className="admin-records">
              {orders.map((o) => (
                <div key={o.id} className="admin-record">
                  <div className="admin-record-identity">
                    <span className="admin-icon-tile">
                      <Receipt size={19} aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <h2 className="admin-record-title">{o.buildingName}</h2>
                      <p className="admin-record-meta">
                        <span>{o.userName}</span>
                        <span>
                          {o.kind === "sms_pack"
                            ? "بسته " +
                              formatPersianInt(o.smsCount ?? 0) +
                              " پیامک"
                            : "اشتراک " +
                              (o.planCode ? planTitle[o.planCode] : "") +
                              (o.billingCycle === "yearly"
                                ? " سالانه"
                                : " ماهانه")}
                        </span>
                        <span>{adminDate(o.createdAt)}</span>
                      </p>
                      <p className="admin-record-meta">
                        <strong className="text-foreground">
                          {formatToman(o.amountRial)}
                        </strong>
                        <span>{gatewayTitle[o.gatewayProvider]}</span>
                        {o.cardTrackingCode && (
                          <span>
                            کد پیگیری <bdi>{fa(o.cardTrackingCode)}</bdi>
                          </span>
                        )}
                      </p>
                      {o.receiptImageUrl && (
                        <a
                          href={o.receiptImageUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="admin-text-link"
                        >
                          مشاهده تصویر فیش
                        </a>
                      )}
                    </div>
                  </div>
                  <div className="admin-record-actions">
                    <span className={"status " + orderStatus[o.status][1]}>
                      {orderStatus[o.status][0]}
                    </span>
                    {o.status === "awaiting_review" && (
                      <>
                        <button
                          type="button"
                          disabled={pending}
                          onClick={() =>
                            runAction(async () => {
                              await reviewOrderAdmin(o.id, "approve");
                              toast.success("سفارش تأیید و فعال شد.");
                              router.refresh();
                            })
                          }
                          className="admin-button admin-button--primary"
                        >
                          <Check size={14} />
                          تأیید و فعال‌سازی
                        </button>
                        <button
                          type="button"
                          disabled={pending}
                          onClick={() =>
                            runAction(async () => {
                              await reviewOrderAdmin(o.id, "reject");
                              toast.success("سفارش رد شد.");
                              router.refresh();
                            })
                          }
                          className="admin-button admin-button--danger"
                        >
                          <X size={14} />
                          رد
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {tab === "gateways" && (
        <div className="admin-settings-grid">
          <div className="admin-panel admin-config">
            <label className="admin-field">
              <span>درگاه پرداخت</span>
              <select
                value={selectedGateway ?? ""}
                onChange={(event) =>
                  setSelectedGateway(event.target.value as GatewayProvider)
                }
                className="form-control"
                disabled={pending || props.gateways.length === 0}
              >
                {props.gateways.length === 0 && (
                  <option value="">درگاهی تعریف نشده است</option>
                )}
                {props.gateways.map((gateway) => (
                  <option key={gateway.provider} value={gateway.provider}>
                    {gateway.displayName} ·{" "}
                    {gateway.enabled ? "فعال" : "غیرفعال"}
                  </option>
                ))}
              </select>
            </label>
            {props.gateways
              .filter((gateway) => gateway.provider === selectedGateway)
              .map((g) => {
                const st = gwStates[g.provider];
                return (
                  <div key={g.provider} className="admin-config-details">
                    <div className="flex items-center justify-between">
                      <div>
                        <h2 className="admin-record-title">{g.displayName}</h2>
                        {g.provider !== "card_to_card" &&
                          g.provider !== "mock" && (
                            <p className="text-muted-foreground">
                              {g.hasMerchantKey
                                ? "کلید اتصال ثبت شده"
                                : "کلید اتصال ثبت نشده"}
                            </p>
                          )}
                      </div>
                      <label className="flex cursor-pointer items-center gap-2 font-medium">
                        <input
                          type="checkbox"
                          checked={st.enabled}
                          onChange={(e) =>
                            setGwStates((p) => ({
                              ...p,
                              [g.provider]: {
                                ...st,
                                enabled: e.target.checked,
                              },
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
                          aria-label="شماره کارت"
                          placeholder="شماره کارت"
                          value={st.cardNumber}
                          onChange={(e) =>
                            setGwStates((p) => ({
                              ...p,
                              [g.provider]: {
                                ...st,
                                cardNumber: e.target.value,
                              },
                            }))
                          }
                        />
                        <input
                          className="form-control"
                          aria-label="نام صاحب حساب"
                          placeholder="نام صاحب حساب"
                          value={st.cardHolder}
                          onChange={(e) =>
                            setGwStates((p) => ({
                              ...p,
                              [g.provider]: {
                                ...st,
                                cardHolder: e.target.value,
                              },
                            }))
                          }
                        />
                        <input
                          className="form-control"
                          dir="ltr"
                          aria-label="شماره شبا"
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
                          aria-label="کلید اتصال درگاه"
                          placeholder={
                            g.hasMerchantKey
                              ? "کلید جدید (برای تغییر وارد کنید)"
                              : "کلید اتصال درگاه"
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
                                [g.provider]: {
                                  ...st,
                                  sandbox: e.target.checked,
                                },
                              }))
                            }
                          />
                          حالت آزمایشی
                        </label>
                      </div>
                    ) : null}

                    <button
                      type="button"
                      disabled={pending}
                      onClick={() =>
                        runAction(async () => {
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
                      className="admin-button admin-button--primary"
                    >
                      ذخیره تنظیمات درگاه
                    </button>
                  </div>
                );
              })}
          </div>

          <section className="admin-panel admin-config">
            <div className="flex items-center gap-2">
              <TicketPercent size={17} className="text-primary" />
              <h2 className="admin-record-title">کدهای تخفیف</h2>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                className="form-control"
                dir="ltr"
                aria-label="کد تخفیف"
                placeholder="کد (مثلاً BAHAR30)"
                value={cCode}
                onChange={(e) => setCCode(e.target.value)}
              />
              <select
                className="form-control"
                aria-label="نوع تخفیف"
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
                aria-label="مقدار تخفیف"
                placeholder="مقدار"
                value={cValue}
                onChange={(e) => setCValue(e.target.value)}
              />
              <input
                className="form-control"
                type="number"
                aria-label="سقف مصرف"
                placeholder="سقف مصرف (اختیاری)"
                value={cMax}
                onChange={(e) => setCMax(e.target.value)}
              />
            </div>
            <button
              type="button"
              disabled={pending}
              onClick={() =>
                runAction(async () => {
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
              className="admin-button admin-button--primary w-full"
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
                      runAction(async () => {
                        await toggleCouponAdmin(c.code, !c.active);
                        router.refresh();
                      })
                    }
                    className="admin-button"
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
        <div className="admin-settings-grid">
          <section className="admin-panel admin-config">
            <h2 className="text-sm font-bold">اتصال کاوه‌نگار</h2>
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
                <label htmlFor="kavenegar-mode">حالت اجرا</label>
                <select
                  id="kavenegar-mode"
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
                <label htmlFor="kavenegar-otp-template">الگوی کد ورود</label>
                <input
                  id="kavenegar-otp-template"
                  className="form-control"
                  dir="ltr"
                  value={kavTpl}
                  onChange={(e) => setKavTpl(e.target.value)}
                />
              </div>
            </div>
            <div className="space-y-1">
              <label htmlFor="kavenegar-key">کلید اتصال کاوه‌نگار</label>
              <input
                id="kavenegar-key"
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
                <label htmlFor="kavenegar-notice-template">
                  الگوی اطلاع‌رسانی (اختیاری)
                </label>
                <input
                  id="kavenegar-notice-template"
                  className="form-control"
                  dir="ltr"
                  value={kavNoticeTpl}
                  onChange={(e) => setKavNoticeTpl(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="kavenegar-price">
                  نرخ پایه هر پیامک (تومان)
                </label>
                <input
                  id="kavenegar-price"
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
                runAction(async () => {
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
              className="admin-button admin-button--primary w-full"
            >
              ذخیره تنظیمات پیامک
            </button>
          </section>

          <section className="admin-panel admin-config">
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
                      {l.status === "sent"
                        ? "ارسال‌شده"
                        : l.status === "demo"
                          ? "آزمایشی"
                          : "ناموفق"}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {tab === "support" && (
        <section
          className="admin-panel"
          aria-label="فهرست درخواست‌های پشتیبانی"
        >
          <AdminListFilter
            label="جست‌وجوی موضوع، نام یا موبایل"
            value={search}
            count={tickets.length}
            onChange={setSearch}
            queue={{
              label: "فقط درخواست‌های باز",
              active: queuedOnly,
              toggle: toggleQueue,
            }}
          />
          {tickets.length === 0 ? (
            <p className="admin-empty">
              {search.trim()
                ? "درخواستی با این مشخصات پیدا نشد."
                : queuedOnly
                  ? "درخواست بازی وجود ندارد."
                  : "هنوز درخواستی ثبت نشده است."}
            </p>
          ) : (
            <div className="admin-records">
              {tickets.map((t) => (
                <article key={t.id} className="admin-ticket">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="admin-record-title">{t.subject}</h2>
                      <p className="mt-1 text-muted-foreground">
                        {t.contactName} ·{" "}
                        <span dir="ltr">{fa(t.contactPhone)}</span>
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
                            runAction(async () => {
                              await setAdminTicketStatus(t.id, "closed");
                              router.refresh();
                            })
                          }
                          className="admin-button"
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
                    <div className="flex flex-wrap gap-2 sm:flex-nowrap">
                      <input
                        className="form-control"
                        aria-label={"پاسخ به " + t.subject}
                        placeholder="پاسخ را بنویسید"
                        value={replies[t.id] ?? ""}
                        onChange={(e) =>
                          setReplies((p) => ({ ...p, [t.id]: e.target.value }))
                        }
                      />
                      <button
                        type="button"
                        disabled={pending || !(replies[t.id] ?? "").trim()}
                        onClick={() => {
                          const text = (replies[t.id] ?? "").trim();
                          if (!text) return;
                          runAction(async () => {
                            await replyAdminTicket(t.id, text);
                            setReplies((p) => ({ ...p, [t.id]: "" }));
                            toast.success("پاسخ ارسال شد.");
                            router.refresh();
                          });
                        }}
                        className="admin-button admin-button--primary shrink-0"
                      >
                        ارسال پاسخ
                      </button>
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>
      )}
    </AdminShell>
  );
}

function AdminListFilter({
  label,
  value,
  count,
  onChange,
  queue,
}: {
  label: string;
  value: string;
  count: number;
  onChange: (value: string) => void;
  queue?: { label: string; active: boolean; toggle: () => void };
}) {
  return (
    <div className="admin-list-filter">
      <label className="admin-search">
        <span className="sr-only">{label}</span>
        <Search size={17} aria-hidden="true" />
        <input
          type="search"
          placeholder={label}
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
      </label>
      {queue && (
        <button
          className="admin-button"
          type="button"
          aria-pressed={queue.active}
          onClick={queue.toggle}
        >
          {queue.label}
        </button>
      )}
      <span className="admin-result-count" aria-live="polite">
        {formatPersianInt(count)} مورد
      </span>
    </div>
  );
}
