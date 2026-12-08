import { ExpenseList } from "@/components/finance/expense-list";
import { ExpenseEntryForm } from "@/components/finance/expense-entry-form";
import { StandaloneExpenses } from "@/components/finance/standalone-expenses";
import { LinkedFormModal as FormModal } from "@/components/finance/linked-modal";
import { FieldHint } from "@/components/ui/field-hint";
import { getFinanceData } from "@/lib/queries/finance";
import { usesChargeFund } from "@/lib/billing/charge-model";
import { utilityKinds } from "@/lib/billing/utility-bill";
import { requireManager } from "@/lib/session";
import { isoDate, formatJalaliDate } from "@/lib/format/jalali";
import { formatToman, formatTomanNumber } from "@/lib/format/money";
import Link from "next/link";
import {
  CostPaymentButton,
  TreasurySummary,
  TreasuryLedger,
} from "@/components/finance/treasury";
import { Button } from "@/components/ui/button";

export default async function ExpensesPage({
  searchParams,
}: {
  searchParams: Promise<{
    new?: string;
    ticket?: string;
    mode?: string;
    view?: string;
  }>;
}) {
  const { member } = await requireManager();
  const data = await getFinanceData(member.buildingId);
  const query = await searchParams;
  const view = ["payments", "bills", "archive"].includes(query.view ?? "")
    ? query.view
    : "costs";
  const ticket = data.maintenance.find(
    (t) => t.id === query.ticket && !t.deletedAt,
  );
  const periodIsFund = (periodId: string) => {
    const p = data.periods.find((x) => x.id === periodId);
    if (!p) return false;
    const plan = data.chargePlans.find((cp) => cp.periodId === p.id);
    return usesChargeFund(p, plan?.manualMonthlyRial);
  };

  const drafts = data.periods
    .filter((p) => p.status === "draft")
    .map((p) => ({
      id: p.id,
      title: p.title,
      fund: periodIsFund(p.id),
    }));
  const separate = data.standaloneExpenses.filter(
    (c) => !c.deletedAt && !c.linkedExpenseId,
  );
  const categories = data.categories
    .filter(
      (c) =>
        c.active &&
        c.allocationMethod !== "excluded" &&
        c.allocationMethod !== "fixed_per_unit",
    )
    .map((c) => ({ id: c.id, name: c.name }));
  const today = isoDate(new Date());
  const bills = data.treasury.costs
    .filter((c) => c.utilityBill)
    .sort((a, b) =>
      (a.utilityBill?.dueOn || "9999").localeCompare(
        b.utilityBill?.dueOn || "9999",
      ),
    );

  return (
    <div className="space-y-6">
      <div className="page-heading">
        <div>
          <div className="flex items-center gap-1.5">
            <h1>هزینه‌ها و قبوض</h1>
            <FieldHint title="مدیریت هزینه‌ها" label="توضیح هزینه‌ها">
              ثبت هزینه یا قبض، سند بدهی و تقسیم را می‌سازد ولی تا زمانی که
              «پرداخت از صندوق» را ثبت نکنید، از موجودی نقدی کسر نمی‌شود.
            </FieldHint>
          </div>
          <p>ثبت هزینه‌ها، مدیریت قبوض و پرداخت واقعی از صندوق</p>
        </div>
        <FormModal
          key={[query.new, query.ticket, query.mode].join(":")}
          title="ثبت هزینه جدید"
          initialOpen={query.new === "1"}
          description="مبلغ هزینه را به تومان وارد کنید."
        >
          <ExpenseEntryForm
            categories={categories}
            periods={drafts}
            today={today}
            ticket={ticket ? { id: ticket.id, title: ticket.title } : undefined}
            independent={query.mode === "independent"}
          />
        </FormModal>
      </div>

      <TreasurySummary treasury={data.treasury} />

      <nav aria-label="بخش‌های هزینه‌ها" className="workspace-tabs">
        {[
          ["costs", "فهرست هزینه‌ها"],
          ["payments", "پرداخت از صندوق"],
          ["bills", "قبوض و سررسیدها"],
          ["archive", "بایگانی مستقل"],
        ].map(([key, label]) => (
          <Link
            key={key}
            href={`/manager/expenses?view=${key}`}
            aria-current={view === key ? "page" : undefined}
          >
            {label}
          </Link>
        ))}
      </nav>

      {view === "payments" && (
        <TreasuryLedger
          treasury={data.treasury}
          today={today}
          history={data.disbursements.map((d) => ({
            ...d,
            paidAt: d.paidAt.toISOString(),
            createdAt: d.createdAt.toISOString(),
            cancelledAt: d.cancelledAt?.toISOString() ?? null,
          }))}
        />
      )}

      {view === "bills" && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-muted-foreground">
              {bills.length.toLocaleString("fa-IR")} قبض ثبت‌شده
            </p>
            <Button asChild variant="outline" size="sm">
              <Link href="/manager/bills">صفحه کامل فیلتر قبوض</Link>
            </Button>
          </div>
          {bills.length ? (
            <div className="grid items-start gap-4 xl:grid-cols-2">
              {bills.map((c) => (
                <div key={c.key} className="panel space-y-4 p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h2 className="text-sm font-semibold">{c.title}</h2>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {utilityKinds[c.utilityBill!.kind]} · {c.periodTitle}
                      </p>
                    </div>
                    <span
                      className={`status ${c.settled ? "status-success" : c.utilityBill?.dueOn && c.utilityBill.dueOn < today ? "status-danger" : "status-warning"}`}
                    >
                      {c.state}
                    </span>
                  </div>
                  <div className="flex items-end justify-between gap-4 border-t border-border pt-3 text-xs">
                    <div>
                      <p className="text-muted-foreground">مبلغ قبض</p>
                      <p className="mt-1 text-base font-bold">
                        {formatToman(c.estimateRial)}
                      </p>
                    </div>
                    <div className="text-end">
                      <p className="text-muted-foreground">مهلت پرداخت</p>
                      <p className="mt-1 font-medium">
                        {c.utilityBill?.dueOn
                          ? formatJalaliDate(
                              new Date(`${c.utilityBill.dueOn}T12:00:00Z`),
                            )
                          : "ثبت نشده"}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <CostPaymentButton
                      cost={c}
                      balance={data.treasury.balanceRial}
                      today={today}
                    />
                    <Button asChild size="sm" variant="ghost">
                      <Link href="/manager/bills">جزئیات و ویرایش قبض</Link>
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="panel p-8 text-center">
              <p className="text-sm font-semibold">هنوز قبضی ثبت نشده</p>
              <p className="mt-2 text-xs text-muted-foreground">
                هنگام ثبت هزینه، بخش «ثبت اطلاعات قبض» را فعال کنید.
              </p>
            </div>
          )}
        </section>
      )}

      {view === "costs" && (
        <dl className="cost-totals grid sm:grid-cols-3">
          {[
            [
              "کل هزینه‌های فعال",
              data.expenses.reduce((s, r) => s + r.expense.amountRial, 0) +
                separate.reduce((s, c) => s + c.amountRial, 0),
            ],
            [
              "هزینه‌های مستقل (خارج از دوره)",
              separate.reduce((s, c) => s + c.amountRial, 0),
            ],
            [
              "هزینه‌های داخل دوره‌ها",
              data.expenses.reduce((s, r) => s + r.expense.amountRial, 0),
            ],
          ].map(([label, amount], index) => (
            <div
              className={
                index > 0
                  ? "border-t border-border p-5 sm:border-s sm:border-t-0"
                  : "p-5"
              }
              key={label}
            >
              <dt className="text-xs text-muted-foreground">{label}</dt>
              <dd className="mt-2.5 text-xl font-bold tabular-nums">
                {formatTomanNumber(Number(amount))}{" "}
                <span className="text-xs font-normal text-muted-foreground">
                  تومان
                </span>
              </dd>
            </div>
          ))}
        </dl>
      )}

      {view === "archive" && (
        <StandaloneExpenses
          initialFilter="deleted"
          rows={data.standaloneExpenses.map((c) => ({
            id: c.id,
            description: c.description,
            category:
              data.categories.find((cat) => cat.id === c.categoryId)?.name ??
              "—",
            date: formatJalaliDate(c.expenseDate),
            amount: c.amountRial,
            receipts: data.payments
              .filter(
                ({ payment: p }) =>
                  p.standaloneExpenseId === c.id && p.kind === "receipt",
              )
              .reduce((s, r) => s + r.payment.amountRial, 0),
            advances: data.payments
              .filter(
                ({ payment: p }) =>
                  p.standaloneExpenseId === c.id && p.kind === "advance",
              )
              .reduce((s, r) => s + r.payment.amountRial, 0),
            state: c.linkedExpenseId
              ? (data.periods.find(
                  (p) =>
                    p.id ===
                    data.expenses.find(
                      (e) => e.expense.id === c.linkedExpenseId,
                    )?.expense.periodId,
                )?.title ?? "در دوره")
              : "مستقل",
            deleted: !!c.deletedAt,
          }))}
        />
      )}

      {view === "costs" && (
        <ExpenseList
          tickets={data.maintenance
            .filter((t) => !t.deletedAt)
            .map((t) => ({ id: t.id, title: t.title }))}
          categoryOptions={categories}
          rows={[
            ...data.expenses.map(({ expense: e, category: c }) => ({
              billingTreatment: e.billingTreatment,
              coverageMonths: e.coverageMonths,
              utilityBill: e.utilityBill,
              includeEmptyUnits: e.includeEmptyUnits,
              payerRole: e.payerRole,
              fund: periodIsFund(e.periodId),
              id: e.id,
              maintenanceTicketId: e.maintenanceTicketId,
              ticketTitle:
                data.maintenance.find((t) => t.id === e.maintenanceTicketId)
                  ?.title ?? "—",
              periodId: e.periodId,
              category: c.name,
              categoryId: c.id,
              description: e.description || c.name,
              amount: e.amountRial,
              date: e.expenseDate.toISOString(),
              method: c.allocationMethod,
              period:
                data.periods.find((p) => p.id === e.periodId)?.title || "",
              draft:
                data.periods.find((p) => p.id === e.periodId)?.status ===
                "draft",
              standaloneId: data.standaloneExpenses.find(
                (cost) => cost.linkedExpenseId === e.id,
              )?.id,
            })),
            ...separate.map((c) => ({
              id: c.id,
              standaloneId: c.id,
              periodId: "",
              categoryId: c.categoryId,
              category:
                data.categories.find((cat) => cat.id === c.categoryId)?.name ??
                "—",
              description: c.description,
              amount: c.amountRial,
              date: c.expenseDate.toISOString(),
              method:
                data.categories.find((cat) => cat.id === c.categoryId)
                  ?.allocationMethod ?? "per_unit",
              period: "مستقل (خارج از دوره)",
              draft: true,
              payerRole: c.payerRole,
              maintenanceTicketId: c.maintenanceTicketId,
              ticketTitle:
                data.maintenance.find((t) => t.id === c.maintenanceTicketId)
                  ?.title ?? "—",
              utilityBill: c.utilityBill,
            })),
          ].sort((a, b) => b.date.localeCompare(a.date))}
        />
      )}
    </div>
  );
}
