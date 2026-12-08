import Link from "next/link";
import { notFound } from "next/navigation";
import { AlertTriangle, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FieldHint } from "@/components/ui/field-hint";
import { FormModal } from "@/components/finance/forms";
import { ExpenseEntryForm } from "@/components/finance/expense-entry-form";
import { StandaloneCostActions } from "@/components/finance/standalone-expenses";
import { ReceiptForm } from "@/components/finance/receipt-form";
import { PaymentHistory } from "@/components/finance/payments";
import { getFinanceData } from "@/lib/queries/finance";
import { requireManager } from "@/lib/session";
import { formatToman, toPersianDigits as fa } from "@/lib/format/money";
import { formatJalaliDate, isoDate } from "@/lib/format/jalali";
import { invoiceRecipient } from "@/lib/export/invoice-recipient";
import { TreasurySummary, TreasuryLedger } from "@/components/finance/treasury";
import { UtilityBillDetails } from "@/components/finance/utility-bill-fields";

export default async function IndependentExpensePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { member } = await requireManager();
  const { id } = await params;
  const data = await getFinanceData(member.buildingId);
  const cost = data.standaloneExpenses.find((c) => c.id === id);
  if (!cost) notFound();
  const linked = data.expenses.find(
    (e) => e.expense.id === cost.linkedExpenseId,
  )?.expense;
  const period = data.periods.find((p) => p.id === linked?.periodId);
  const rows = data.payments.filter(
    ({ payment: p }) => p.standaloneExpenseId === id,
  );
  const received = rows
    .filter(({ payment: p }) => p.kind === "receipt")
    .reduce((s, r) => s + r.payment.amountRial, 0);
  const advances = rows
    .filter(({ payment: p }) => p.kind === "advance")
    .reduce((s, r) => s + r.payment.amountRial, 0);
  const totalCollected = received + advances;
  const overCollected = !cost.linkedExpenseId
    ? Math.max(0, totalCollected - cost.amountRial)
    : 0;
  const remainingRial = Math.max(0, cost.amountRial - totalCollected);
  const units = data.units.map((u) => ({ id: u.id, label: u.label }));
  const today = isoDate(new Date());

  return (
    <div className="space-y-6">
      <Link
        href="/manager/expenses?view=costs"
        className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground"
      >
        <ArrowRight size={14} />
        بازگشت به هزینه‌ها
      </Link>

      <div className="page-heading">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1>{cost.description}</h1>
            <span
              className={`status ${cost.deletedAt ? "status-danger" : period ? "status-success" : "status-warning"}`}
            >
              {cost.deletedAt
                ? "حذف‌شده"
                : period
                  ? `داخل ${period.title}`
                  : "مستقل"}
            </span>
          </div>
          <p>
            {data.categories.find((c) => c.id === cost.categoryId)?.name} ·{" "}
            {formatJalaliDate(cost.expenseDate)}
          </p>
        </div>
        {!cost.deletedAt && !cost.linkedExpenseId && (
          <FormModal
            title="ویرایش هزینه مستقل"
            description="مبلغ و مشخصات را اصلاح کنید؛ پرداخت‌های ثبت‌شده حفظ می‌شوند."
            trigger={<Button variant="outline" size="sm">ویرایش مشخصات</Button>}
          >
            <ExpenseEntryForm
              initial={{ ...cost, expenseDate: isoDate(cost.expenseDate) }}
              today={today}
              periods={[]}
              categories={data.categories
                .filter(
                  (c) =>
                    (c.active || c.id === cost.categoryId) &&
                    c.allocationMethod !== "excluded" &&
                    c.allocationMethod !== "fixed_per_unit",
                )
                .map((c) => ({ id: c.id, name: c.name }))}
            />
          </FormModal>
        )}
      </div>

      {overCollected > 0 && !cost.deletedAt && (
        <div
          role="alert"
          className="flex flex-wrap items-start gap-3 rounded-2xl border border-amber-300 bg-amber-50/80 px-5 py-4 text-xs text-amber-950"
        >
          <AlertTriangle size={18} className="mt-0.5 shrink-0 text-amber-600" />
          <div className="min-w-0 flex-1 space-y-1">
            <p className="font-semibold">
              مجموع واریزی واحدها ({formatToman(totalCollected)}) از مبلغ این
              هزینه ({formatToman(cost.amountRial)}) بیشتر است
            </p>
            <p className="text-amber-900/80">
              {formatToman(overCollected)} اضافه وصول شده و فعلاً محفوظ است. با
              انتقال این هزینه به یک دوره باز، مازاد هر واحد خودکار به بستانکاری
              آزادش اضافه می‌شود.
            </p>
          </div>
        </div>
      )}

      <section className="panel space-y-4 p-5">
        <div className="flex items-center gap-1.5">
          <h2 className="panel-title">وضعیت ثبت در شارژ</h2>
          <FieldHint title="هزینه مستقل چیست؟" label="توضیح هزینه مستقل">
            تا زمانی که هزینه مستقل به یک دوره مالی منتقل نشود، واریز واحدها
            بابت آن محفوظ می‌ماند و روی شارژهای دیگر مصرف نمی‌شود. پرداخت از جیب
            واحد، طلب همان واحد است و به موجودی نقدی صندوق اضافه نمی‌شود.
          </FieldHint>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {period && (
            <Button asChild variant="outline" size="sm">
              <Link href={`/manager/periods/${period.id}`}>
                مشاهده سهم‌ها در دوره
              </Link>
            </Button>
          )}
          {cost.maintenanceTicketId && (
            <Button asChild variant="ghost" size="sm">
              <Link
                href={`/manager/maintenance?ticket=${cost.maintenanceTicketId}`}
              >
                درخواست مرتبط
              </Link>
            </Button>
          )}
        </div>
        <StandaloneCostActions
          id={id}
          deleted={!!cost.deletedAt}
          linked={!!cost.linkedExpenseId}
          periods={data.periods
            .filter((p) => p.status === "draft")
            .map((p) => ({ id: p.id, title: p.title }))}
        />
      </section>

      <TreasurySummary treasury={data.treasury} />

      {cost.utilityBill && (
        <section className="panel space-y-4 p-6">
          <h2 className="panel-title">مشخصات قبض</h2>
          <UtilityBillDetails bill={cost.utilityBill} />
        </section>
      )}

      <TreasuryLedger
        treasury={data.treasury}
        today={today}
        standaloneId={id}
        history={data.disbursements.map((d) => ({
          ...d,
          paidAt: d.paidAt.toISOString(),
          createdAt: d.createdAt.toISOString(),
          cancelledAt: d.cancelledAt?.toISOString() ?? null,
        }))}
      />

      <dl className="panel grid sm:grid-cols-3">
        {[
          ["مبلغ ثبت‌شده هزینه", cost.amountRial],
          ["واریز به مدیر", received],
          ["پرداخت از جیب واحدها", advances],
        ].map(([label, amount], index) => (
          <div
            key={label}
            className={
              index > 0
                ? "border-t border-border p-5 sm:border-s sm:border-t-0"
                : "p-5"
            }
          >
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className="mt-2.5 text-xl font-bold tabular-nums">
              {formatToman(Number(amount))}
            </dd>
          </div>
        ))}
      </dl>

      {!cost.deletedAt && (
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-semibold">ثبت‌های این هزینه</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              واریز واحدها یا پرداخت مستقیم از جیب واحد
            </p>
          </div>
          <FormModal
            title="ثبت واریز یا پرداخت مستقیم"
            description="واحد و نوع ثبت را مشخص کنید."
          >
            <ReceiptForm
              units={units.filter(
                (u) => !data.units.find((r) => r.id === u.id)?.deletedAt,
              )}
              accounts={data.settlement.accounts}
              shares={data.settlement.shares}
              today={today}
              standaloneCosts={[
                { id, description: cost.description, remainingRial },
              ]}
              defaultStandaloneId={id}
            />
          </FormModal>
        </div>
      )}

      <PaymentHistory
        units={units}
        shares={data.settlement.shares}
        rows={rows.map(({ payment: p, unit: u }) => {
          const applications = data.applications.filter(
            (a) => a.paymentId === p.id,
          );
          const applied = applications.reduce((s, a) => s + a.amountRial, 0);
          return {
            id: p.id,
            unitId: p.unitId,
            periodId: p.periodId,
            categoryId: p.categoryId,
            standaloneExpenseId: id,
            standaloneTitle: cost.description,
            kind: p.kind,
            applications,
            unit: `واحد ${fa(u.label)}`,
            name: invoiceRecipient(u).name || "نام ثبت نشده",
            amount: p.amountRial,
            date: p.paidAt.toISOString(),
            method: p.method,
            note: p.note ?? "",
            purpose:
              p.kind === "advance"
                ? "پرداخت مستقیم · طلب واحد"
                : "واریز به مدیر",
            applied: formatToman(applied),
            credit: cost.linkedExpenseId
              ? formatToman(p.amountRial - applied)
              : `محفوظ: ${formatToman(p.amountRial)}`,
          };
        })}
      />
    </div>
  );
}
