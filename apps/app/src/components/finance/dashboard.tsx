"use client";
import { RowActions } from "@/components/ui/row-actions";
import { Select } from "@/components/ui/select";
import { FieldHint } from "@/components/ui/field-hint";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  ArrowUpLeft,
  Plus,
  Download,
  Wallet,
  Receipt,
  Building2,
  ArrowDownLeft,
  CircleCheck,
  ChevronLeft,
  Landmark,
  Info,
  AlertTriangle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DeferredCalendar,
  DeferredDashboardCharts,
  DeferredDataGrid,
} from "@/components/finance/lazy-section";
import { EmptyState } from "@/components/finance/forms";
import { sendUnitReminder } from "@/lib/actions/building";
import {
  formatToman,
  formatTomanNumber,
  toPersianDigits as fa,
} from "@/lib/format/money";
import { formatJalaliDate } from "@/lib/format/jalali";
import type { DashboardData } from "@/lib/queries/finance";

export function Dashboard({
  data,
  name,
}: {
  data: DashboardData;
  name: string;
}) {
  const defaultPeriod =
    data.periods.find((p) => p.status !== "draft")?.id ??
    data.periods[0]?.id ??
    "all";
  const [selectedPeriodId, setPeriodId] = useState(defaultPeriod);
  const periodId =
    selectedPeriodId === "all" ||
    data.periods.some((p) => p.id === selectedPeriodId)
      ? selectedPeriodId
      : defaultPeriod;
  const [tab, setTab] = useState("all");
  const expenses = data.expenses.filter(
    (e) => periodId === "all" || e.periodId === periodId,
  );
  const received = data.payments.reduce((s, p) => s + p.amount, 0);
  const totalDebt = data.summaries.reduce(
    (s, u) => s + Math.max(0, u.balance),
    0,
  );
  const debtors = data.summaries.filter((u) => u.balance > 0).length;
  const activeUnits = data.summaries.filter((u) => !u.deleted);
  const occupants = activeUnits.reduce((s, u) => s + u.occupants, 0);
  const categories = Object.entries(
    expenses.reduce<Record<string, number>>((a, e) => {
      a[e.name] = (a[e.name] ?? 0) + e.amount;
      return a;
    }, {}),
  ).map(([catName, amount]) => ({ name: catName, amount }));
  const events = data.calendarEvents;
  const rows = useMemo(
    () =>
      data.summaries
        .filter(
          (u) =>
            tab === "all" || (tab === "debt" ? u.balance > 0 : u.balance <= 0),
        )
        .map((u) => ({
          ...u,
          unit: `واحد ${fa(u.label)}`,
          persons: u.temporarilyAbsent
            ? "غایب موقت"
            : u.occupancy === "empty"
              ? "خالی"
              : `${fa(String(u.occupants))} نفر`,
          status:
            u.balance < 0
              ? "بستانکار"
              : u.balance > 0
                ? u.overdue
                  ? "سررسید گذشته"
                  : "بدهکار"
                : u.debt > 0
                  ? "نیاز به تخصیص اعتبار"
                  : "تسویه‌شده",
        })),
    [data.summaries, tab],
  );
  const current = data.periods.find((p) => p.id === periodId);
  const heldStandalone = data.treasury.heldStandaloneCosts ?? [];
  const totalHeldStandalone = heldStandalone.reduce(
    (s, c) => s + c.heldReceiptsRial,
    0,
  );
  const stats = [
    {
      label: "موجودی صندوق",
      hint: "موجودی اولیه + دریافت‌های تأییدشده منهای پرداخت‌های واقعی و بازپرداخت‌ها. ثبت هزینه بدون پرداخت، این عدد را کم نمی‌کند.",
      value: data.treasury.balanceRial,
      icon: Wallet,
      note: `در انتظار پرداخت: ${formatToman(data.treasury.pendingRial)}`,
      money: true,
    },
    {
      label: "کل دریافت‌ها",
      hint: "مجموع واریزهای نقدی و بانکی تأییدشده از واحدها.",
      value: received,
      icon: ArrowDownLeft,
      note: `${fa(String(data.payments.length))} واریز تأییدشده`,
      money: true,
    },
    {
      label: "مطالبات واحدها",
      hint: "جمع مانده خالص واحدهای بدهکار (بدهی فیش‌ها منهای بستانکاری آزاد).",
      value: totalDebt,
      icon: Receipt,
      note: debtors
        ? `${fa(String(debtors))} واحد بدهکار`
        : "همه واحدها تسویه هستند",
      money: true,
    },
    {
      label: "واحدها",
      hint: "واحدهای فعال، نفرات حاضر (مبنای تقسیم آب)، غایبان موقت و واحدهای خالی.",
      value: activeUnits.length,
      icon: Building2,
      note: `${fa(String(occupants))} نفر حاضر · ${fa(String(activeUnits.filter((u) => u.temporarilyAbsent).length))} غایب · ${fa(String(activeUnits.filter((u) => u.occupancy === "empty").length))} خالی`,
      money: false,
    },
  ];
  return (
    <div className="space-y-6">
      <div className="page-heading !mb-0">
        <div>
          <h1>نمای کلی</h1>
          <p>{name ? `${name}، ` : ""}خلاصه وضعیت مالی و واحدها</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" asChild>
            <Link href="/manager/expenses?view=payments#fund-payments">
              پرداخت از صندوق
            </Link>
          </Button>
          <Button variant="outline" asChild>
            <Link href="/api/export/finance">
              <Download size={15} />
              گزارش Excel
            </Link>
          </Button>
          <Button asChild>
            <Link href="/manager/expenses?new=1">
              <Plus size={16} />
              هزینه جدید
            </Link>
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
        <div className="flex flex-wrap items-center gap-2.5 text-xs">
          <span className="whitespace-nowrap text-muted-foreground">
            بازه نمودار:
          </span>
          <Select
            aria-label="دوره مالی داشبورد"
            value={periodId}
            onValueChange={(value) => setPeriodId(value)}
            className="min-w-44 border-border text-xs"
          >
            <option value="all">همه دوره‌ها</option>
            {data.periods.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title}
              </option>
            ))}
          </Select>
          {current && (
            <span
              className={`status ${current.status === "draft" ? "status-warning" : "status-success"}`}
            >
              {current.status === "draft" ? "پیش‌نویس" : "نهایی‌شده"}
            </span>
          )}
        </div>
        <Link
          href="/manager/periods"
          className="inline-flex items-center gap-1 whitespace-nowrap text-xs text-muted-foreground transition-colors hover:text-primary"
        >
          دوره‌های شارژ
          <ChevronLeft size={14} />
        </Link>
      </div>

      <div className="grid grid-cols-2 gap-3.5 xl:grid-cols-4">
        {stats.map((s, i) => (
          <div className="panel min-w-0 p-4 sm:p-5" key={s.label}>
            <div className="mb-4 flex items-center justify-between gap-2">
              <span className="flex items-center gap-1 text-xs text-muted-foreground">
                {s.label}
                <FieldHint label={s.label}>{s.hint}</FieldHint>
              </span>
              <s.icon
                size={18}
                className={i === 0 ? "text-primary" : "text-muted-foreground"}
                strokeWidth={1.75}
              />
            </div>
            <p
              className={`stat-figure ${i === 0 ? (s.value < 0 ? "text-destructive" : "text-primary") : ""}`}
            >
              <bdi dir="ltr">
                {s.money
                  ? formatTomanNumber(s.value)
                  : fa(s.value.toLocaleString("en-US"))}
              </bdi>
              {s.money && <span className="currency">تومان</span>}
            </p>
            <p className="mt-2.5 text-[11px] leading-5 text-muted-foreground">
              {s.note}
            </p>
          </div>
        ))}
      </div>

      {data.pendingCount > 0 && (
        <Link
          href="/manager/payments"
          className="flex items-center gap-3 rounded-xl border border-primary/30 bg-secondary px-4 py-3 text-xs font-medium transition-colors hover:border-primary"
        >
          <Landmark size={18} className="shrink-0 text-primary" />
          <span>
            {fa(String(data.pendingCount))} اعلام واریز منتظر تأیید شماست.
          </span>
          <ArrowUpLeft size={16} className="ms-auto shrink-0 text-primary" />
        </Link>
      )}

      {totalHeldStandalone > 0 && (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-[color-mix(in_srgb,var(--warning)_35%,var(--border))] bg-[var(--warning-bg)] px-4 py-3 text-xs">
          <AlertTriangle
            size={18}
            className="shrink-0 text-[var(--warning)]"
          />
          <span className="min-w-0 flex-1 leading-6">
            <strong>{formatToman(totalHeldStandalone)}</strong> بابت{" "}
            {fa(String(heldStandalone.length))} هزینه مستقل محفوظ است و هنوز در
            تسویه فیش واحدها اعمال نشده.
          </span>
          <FieldHint label="مبالغ محفوظ مستقل" title="مبلغ محفوظ چیست؟">
            این مبالغ بابت هزینه‌های مستقل (خارج از دوره) دریافت شده‌اند. تا
            زمانی که هزینه به یک دوره منتقل نشود، در تسویه فیش‌های ماهانه واحدها
            لحاظ نمی‌شود.
          </FieldHint>
          <Button asChild size="sm" variant="outline">
            <Link
              href={
                heldStandalone[0]?.target.standaloneExpenseId
                  ? `/manager/expenses/independent/${heldStandalone[0].target.standaloneExpenseId}`
                  : "/manager/expenses"
              }
            >
              بررسی هزینه مستقل
            </Link>
          </Button>
        </div>
      )}

      {!data.periods.length && (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-border bg-secondary/50 px-5 py-4">
          <Info size={20} className="text-primary" />
          <div className="flex-1">
            <p className="text-xs font-semibold">شروع حساب‌وکتاب ساختمان</p>
            <p className="mt-1 text-xs text-muted-foreground">
              واحدها را تنظیم کنید و اولین دوره شارژ را بسازید.
            </p>
          </div>
          <Button asChild size="sm">
            <Link href="/manager/periods?new=1">
              ایجاد اولین دوره
              <ChevronLeft size={14} />
            </Link>
          </Button>
        </div>
      )}

      <DeferredDashboardCharts
        timeline={data.cashTimeline}
        categories={categories}
      />

      <section className="panel min-w-0">
        <div className="panel-head">
          <div className="flex items-center gap-1.5">
            <h2 className="panel-title">حساب واحدها</h2>
            <FieldHint label="حساب واحدها">
              مانده خالص هر واحد برابر با بدهی فیش‌های صادرشده منهای بستانکاری
              آزاد است.
            </FieldHint>
          </div>
          <Link
            href="/manager/payments"
            className="inline-flex items-center gap-1 whitespace-nowrap text-xs text-primary hover:underline"
          >
            دریافت و تسویه
            <ArrowUpLeft size={14} />
          </Link>
        </div>
        <div className="mx-5 mb-4 flex gap-5 border-b border-border text-xs">
          {[
            { id: "all", label: "همه", count: data.summaries.length },
            { id: "debt", label: "بدهکار", count: debtors },
            {
              id: "settled",
              label: "تسویه و بستانکار",
              count: data.summaries.length - debtors,
            },
          ].map((t) => (
            <button
              key={t.id}
              className={`flex items-center gap-1.5 border-b-2 pb-2.5 transition-colors ${tab === t.id ? "border-primary font-semibold text-primary" : "border-transparent text-muted-foreground hover:text-foreground"}`}
              onClick={() => setTab(t.id)}
            >
              {t.label}
              <span className="rounded-md bg-muted px-1.5 py-0.5 text-[10px]">
                {fa(String(t.count))}
              </span>
            </button>
          ))}
        </div>
        <DeferredDataGrid
          data={rows}
          columns={[
            { key: "unit", label: "واحد" },
            { key: "name", label: "ساکن / مالک" },
            { key: "persons", label: "وضعیت" },
            { key: "balance", label: "مانده حساب", type: "money" },
            { key: "status", label: "وضعیت تسویه", type: "status" },
          ]}
          searchPlaceholder="جست‌وجوی واحد یا نام"
          filename="unit-balances"
          pageSize={5}
          renderAction={(u) => (
            <RowActions
              items={[
                {
                  label: `ثبت واریز واحد ${fa(u.label)}`,
                  href: `/manager/payments?new=1&unit=${u.id}`,
                },
                ...(u.invoiceId
                  ? [
                      {
                        label: "فیش PDF",
                        href: `/api/export/invoice/${u.invoiceId}/pdf`,
                      },
                    ]
                  : []),
                ...(u.balance > 0 && u.canRemind
                  ? [
                      {
                        label: `یادآوری پرداخت`,
                        action: () => sendUnitReminder(u.id),
                        success: "یادآوری در پنل ساکن ثبت شد.",
                      },
                    ]
                  : []),
              ]}
            />
          )}
        />
      </section>

      <div className="grid items-start gap-5 xl:grid-cols-[1.5fr_1fr]">
        <section className="panel">
          <div className="panel-head">
            <h2 className="panel-title">آخرین واریزها</h2>
            <Link
              href="/manager/payments"
              className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
            >
              مشاهده همه
              <ChevronLeft size={14} />
            </Link>
          </div>
          {data.payments.length ? (
            <div className="px-5 pb-2">
              {data.payments.slice(0, 4).map((p) => (
                <div
                  className="flex items-center gap-3 border-t border-border py-3"
                  key={p.id}
                >
                  <span className="flex size-8.5 shrink-0 items-center justify-center rounded-lg bg-secondary text-primary">
                    <ArrowDownLeft size={16} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-medium">
                      واحد {fa(p.label)}{" "}
                      <span className="font-normal text-muted-foreground">
                        · {p.name}
                      </span>
                    </p>
                    <p className="mt-1 text-[11px] text-muted-foreground">
                      {formatJalaliDate(new Date(p.date))} ·{" "}
                      {p.method === "bank_transfer"
                        ? "بانکی"
                        : p.method === "cash"
                          ? "نقدی"
                          : "سایر"}
                    </p>
                  </div>
                  <span className="shrink-0 text-xs font-semibold tabular-nums">
                    {formatToman(p.amount)}
                  </span>
                  <CircleCheck
                    size={15}
                    className="hidden shrink-0 text-primary sm:block"
                  />
                </div>
              ))}
            </div>
          ) : (
            <EmptyState
              title="واریزی ثبت نشده"
              description="واریزهای تأییدشده اینجا نمایش داده می‌شوند."
              action={
                <Button asChild size="sm" variant="outline">
                  <Link href="/manager/payments">ثبت دریافت</Link>
                </Button>
              }
            />
          )}
        </section>
        <section className="panel">
          <div className="panel-head">
            <h2 className="panel-title">تقویم</h2>
            <Link
              href="/manager/calendar"
              className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
            >
              تقویم کامل
              <ChevronLeft size={14} />
            </Link>
          </div>
          <DeferredCalendar events={events} compact />
        </section>
      </div>
    </div>
  );
}
