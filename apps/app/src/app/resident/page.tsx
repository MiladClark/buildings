import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import {
  ArrowUpLeft,
  Receipt,
  Wallet,
  CircleCheck,
  MessageCircle,
  CircleAlert,
  FileText,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { FieldHint } from "@/components/ui/field-hint";
import { EmptyState } from "@/components/finance/forms";
import { db } from "@/lib/db";
import { appNotification } from "@/lib/db/schema";
import { requireResident } from "@/lib/session";
import { getFinanceData } from "@/lib/queries/finance";
import { CostSettlements } from "@/components/finance/cost-settlements";
import {
  formatToman,
  formatTomanNumber,
  toPersianDigits as fa,
} from "@/lib/format/money";
import { formatJalaliDate } from "@/lib/format/jalali";

export default async function ResidentDashboardPage() {
  const { session, member } = await requireResident();
  if (!member.unitId)
    return (
      <EmptyState
        title="واحد شما هنوز متصل نشده"
        description="از مدیر ساختمان بخواهید حساب شما را به واحدتان متصل کند."
      />
    );
  const [finance, notifications] = await Promise.all([
    getFinanceData(member.buildingId),
    db
      .select()
      .from(appNotification)
      .where(eq(appNotification.userId, session.user.id))
      .orderBy(desc(appNotification.createdAt))
      .limit(6),
  ]);
  const invoices = finance.invoices
    .filter((r) => r.invoice.unitId === member.unitId)
    .sort(
      (a, b) =>
        b.period.startDate.getTime() - a.period.startDate.getTime() ||
        b.period.createdAt.getTime() - a.period.createdAt.getTime(),
    );
  const payments = finance.payments
    .filter(
      (r) =>
        r.payment.unitId === member.unitId && r.payment.kind !== "opening_credit",
    )
    .map((r) => r.payment);
  const u = finance.units.find((r) => r.id === member.unitId);
  const latest = invoices[0];
  const account = finance.settlement.accounts.find(
    (a) => a.unitId === member.unitId,
  )!;
  const balance = account.balanceRial;
  const lines = latest
    ? finance.invoiceLines
        .filter((l) => l.invoiceId === latest.invoice.id)
        .sort((a, b) => a.sortOrder - b.sortOrder)
    : [];
  const ownerTotal = lines
    .filter((l) => l.payerRole === "owner")
    .reduce((s, l) => s + l.amountRial, 0);

  // Check if there is an active draft period with shares for this unit
  const unitDraftShares = finance.settlement.shares.filter(
    (s) => s.unitId === member.unitId && s.draft,
  );
  const latestDraftPeriod = finance.periods.find(
    (p) =>
      p.status === "draft" &&
      unitDraftShares.some((s) => s.periodId === p.id),
  );
  const latestDraftTotal = latestDraftPeriod
    ? unitDraftShares
        .filter((s) => s.periodId === latestDraftPeriod.id)
        .reduce((sum, s) => sum + s.amountRial, 0)
    : 0;

  const summary = [
    {
      title: balance < 0 ? "بستانکاری آزاد شما" : "مانده قابل پرداخت",
      amount: Math.abs(balance),
      description:
        balance === 0
          ? account.debtRial > 0
            ? "اعتبارتان بدهی را پوشش می‌دهد"
            : "حساب شما تسویه است"
          : balance < 0
            ? "برای دوره‌های بعد محفوظ است"
            : "خالص بدهی پس از کسر اعتبار",
      icon: Wallet,
    },
    {
      title: "سهم آخرین فیش",
      amount: latest?.invoice.subtotalRial ?? 0,
      description: latest?.period.title ?? "فیش رسمی صادر نشده",
      icon: Receipt,
    },
    {
      title: "کل واریزهای تأییدشده",
      amount: payments.reduce((sum, payment) => sum + payment.amountRial, 0),
      description: "جمع واریزهای ثبت‌شده شما",
      icon: CircleCheck,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="page-heading">
        <div>
          <h1>{session.user.name}، خوش آمدید</h1>
          <p>واحد {fa(u?.label ?? "—")} · خلاصه حساب و فیش‌های ساختمان</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline" size="sm">
            <Link href="/resident/chat">
              <MessageCircle size={16} />
              گفتگو
            </Link>
          </Button>
          <Button asChild size="sm">
            <Link href="/resident/payments">
              اعلام واریز
              <ArrowUpLeft size={15} />
            </Link>
          </Button>
        </div>
      </div>

      <section
        aria-label="خلاصه حساب واحد"
        className="grid max-sm:divide-y max-sm:divide-border max-sm:overflow-hidden max-sm:rounded-2xl max-sm:border max-sm:border-border max-sm:bg-card sm:grid-cols-3 sm:gap-4"
      >
        {summary.map((item) => (
          <div
            key={item.title}
            className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] items-center gap-x-3 gap-y-1 p-4 sm:block sm:rounded-2xl sm:border sm:border-border sm:bg-card sm:p-5"
          >
            <item.icon
              size={20}
              aria-hidden="true"
              className="mb-3 hidden text-primary sm:block"
            />
            <p className="text-xs text-muted-foreground">{item.title}</p>
            <p className="min-w-0 break-words text-left text-base font-bold tabular-nums min-[360px]:text-lg sm:mt-2.5 sm:text-right sm:text-2xl">
              {formatTomanNumber(item.amount)}{" "}
              <span className="text-xs font-normal text-muted-foreground sm:text-base sm:font-semibold">
                تومان
              </span>
            </p>
            <p className="col-span-2 text-[11px] text-muted-foreground sm:mt-2">
              {item.description}
            </p>
          </div>
        ))}
      </section>

      {balance > 0 && (
        <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-[color-mix(in_srgb,var(--warning)_35%,var(--border))] bg-[var(--warning-bg)] px-5 py-3.5 text-xs">
          <CircleAlert size={19} className="shrink-0 text-[var(--warning)]" />
          <div className="min-w-0 flex-1">
            <p className="font-semibold">
              مانده قابل پرداخت: {formatToman(balance)}
            </p>
            {latest?.period.dueDate && (
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                سررسید: {formatJalaliDate(latest.period.dueDate)}
              </p>
            )}
          </div>
          <Button asChild size="sm">
            <Link href="/resident/payments">پرداخت و اعلام واریز</Link>
          </Button>
        </div>
      )}

      {latestDraftPeriod && latestDraftTotal > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-secondary/50 px-5 py-3.5 text-xs">
          <div className="flex items-center gap-2">
            <FileText size={16} className="text-primary" />
            <span>
              پیش‌فاکتور <strong>{latestDraftPeriod.title}</strong> آماده است:{" "}
              <strong>{formatToman(latestDraftTotal)}</strong>
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Button asChild size="sm" variant="outline">
              <a
                href={`/api/export/period/${latestDraftPeriod.id}/unit/${member.unitId}/pdf`}
              >
                دانلود PDF پیش‌فاکتور
              </a>
            </Button>
            <Button asChild size="sm" variant="ghost">
              <Link href="/resident/invoices">همه فیش‌ها</Link>
            </Button>
          </div>
        </div>
      )}

      <div className="grid items-start gap-6 lg:grid-cols-[1.5fr_1fr]">
        <section className="panel">
          <div className="panel-head">
            <div>
              <div className="flex items-center gap-1.5">
                <h2 className="panel-title">جزئیات آخرین فیش</h2>
                {ownerTotal > 0 && (
                  <FieldHint label="تفکیک سهم مالک و ساکن">
                    هزینه‌های عمرانی و سرمایه‌ای با برچسب «سهم مالک» جدا نمایش
                    داده شده‌اند تا تسویه بین مستأجر و مالک شفاف باشد.
                  </FieldHint>
                )}
              </div>
              <p className="panel-subtitle">
                {latest?.period.title ?? "سهم هزینه‌های ساختمان"}
              </p>
            </div>
            {latest && (
              <a
                href={`/api/export/invoice/${latest.invoice.id}/pdf`}
                className="text-xs font-medium text-primary hover:underline"
              >
                دریافت PDF
              </a>
            )}
          </div>
          {latest ? (
            <div className="px-6 pb-6">
              {lines.map((l) => (
                <div
                  key={l.id}
                  className="flex items-center justify-between gap-4 border-t border-border py-3.5"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-xs font-medium">{l.title}</p>
                      {l.payerRole === "owner" && (
                        <span className="status status-warning">سهم مالک</span>
                      )}
                    </div>
                    {l.basis && (
                      <p className="mt-1 text-[11px] text-muted-foreground">
                        {l.basis}
                      </p>
                    )}
                  </div>
                  <span className="shrink-0 text-xs font-medium">
                    {formatToman(l.amountRial)}
                  </span>
                </div>
              ))}
              {ownerTotal > 0 && (
                <div className="mt-3 space-y-1.5 rounded-xl bg-muted/60 px-4 py-3 text-xs">
                  <p className="flex justify-between">
                    <span className="text-muted-foreground">سهم ساکن (جاری)</span>
                    <strong>
                      {formatToman(latest.invoice.subtotalRial - ownerTotal)}
                    </strong>
                  </p>
                  <p className="flex justify-between">
                    <span className="text-muted-foreground">سهم مالک (عمرانی)</span>
                    <strong>{formatToman(ownerTotal)}</strong>
                  </p>
                </div>
              )}
              <div className="mt-3 flex justify-between rounded-xl bg-secondary px-4 py-3 text-xs">
                <span>سررسید پرداخت</span>
                <span className="font-medium">
                  {latest.period.dueDate
                    ? formatJalaliDate(latest.period.dueDate)
                    : "تعیین نشده"}
                </span>
              </div>
            </div>
          ) : (
            <EmptyState
              title="هنوز فیش رسمی صادر نشده"
              description="پیش‌فاکتور دوره‌های باز از بخش فیش‌ها قابل دریافت است."
            />
          )}
        </section>

        <section className="panel">
          <div className="panel-head">
            <h2 className="panel-title">خبرهای حساب شما</h2>
            <Link
              href="/resident/notifications"
              className="text-xs text-muted-foreground hover:text-foreground"
            >
              همه اعلان‌ها
            </Link>
          </div>
          {notifications.length ? (
            <div className="px-6 pb-6">
              {notifications.map((n) => (
                <div key={n.id} className="border-t border-border py-3.5">
                  <p className="text-xs font-semibold">{n.title}</p>
                  <p className="mt-1.5 text-xs leading-6 text-muted-foreground">
                    {n.body}
                  </p>
                  <p className="mt-1.5 text-[11px] text-muted-foreground">
                    {formatJalaliDate(n.createdAt)}
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState
              title="همه‌چیز مرتب است"
              description="اعلان صدور فیش و وضعیت واریزها اینجا نمایش داده می‌شود."
            />
          )}
        </section>
      </div>

      <CostSettlements
        resident
        shares={finance.settlement.shares
          .filter((s) => s.unitId === member.unitId)
          .sort(
            (a, b) =>
              finance.periods.findIndex((p) => p.id === a.periodId) -
              finance.periods.findIndex((p) => p.id === b.periodId),
          )}
        units={finance.units.filter((u) => u.id === member.unitId)}
        accounts={[account]}
      />
    </div>
  );
}
