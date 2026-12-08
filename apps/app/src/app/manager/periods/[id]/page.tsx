import { Select } from "@/components/ui/select";
import { PeriodActions } from "@/components/finance/period-actions";
import {
  ExpenseActions,
  ExpenseScopeButton,
} from "@/components/finance/expense-actions";
import { notFound } from "next/navigation";
import Link from "next/link";
import { and, eq } from "drizzle-orm";
import {
  ArrowRight,
  CheckCircle2,
  Download,
  FileText,
  Image as ImageIcon,
} from "lucide-react";
import {
  ActionButton,
  ActionForm,
  FormModal,
} from "@/components/finance/forms";
import { JalaliDateField } from "@/components/finance/calendar";
import { PeriodUnits } from "@/components/finance/period-units";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FieldHint } from "@/components/ui/field-hint";
import { MoneyInput } from "@/components/finance/money-input";
import {
  addExpenseLine,
  finalizePeriod,
  previewPeriod,
} from "@/lib/actions/building";
import { db } from "@/lib/db";
import { billingPeriod, invoiceLineItem, unitInvoice } from "@/lib/db/schema";
import { getFinanceData } from "@/lib/queries/finance";
import { requireManager } from "@/lib/session";
import {
  formatToman,
  tomanInputToRial,
  toPersianDigits as fa,
} from "@/lib/format/money";
import { formatJalaliDate, isoDate } from "@/lib/format/jalali";
import { formatAllocationBasis } from "@/lib/format/allocation-basis";
import { getPeriodChargePlan } from "@/lib/queries/charge-plan";
import { PeriodChargePlanningCards } from "@/components/finance/period-charge-planning";
import { costCoveredByCharge } from "@/lib/billing/charge-model";
import { BillCoverageField } from "@/components/finance/bill-coverage-field";
import { UtilityBillFields } from "@/components/finance/utility-bill-fields";
import { utilityBillFromForm } from "@/lib/billing/utility-bill";

function clampedDate(start: Date, end: Date) {
  const now = new Date();
  if (now < start) return isoDate(start);
  if (now > end) return isoDate(end);
  return isoDate(now);
}

export default async function PeriodDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { member } = await requireManager();
  const period = await db.query.billingPeriod.findFirst({
    where: and(
      eq(billingPeriod.id, id),
      eq(billingPeriod.buildingId, member.buildingId),
    ),
  });
  if (!period || period.deletedAt) notFound();
  const data = await getFinanceData(member.buildingId);
  const chargePlan = await getPeriodChargePlan(member.buildingId, id, data);
  const expenses = data.expenses.filter((r) => r.expense.periodId === id);
  const preview = period.status === "draft" ? await previewPeriod(id) : null;
  const invoices = data.invoices.filter((r) => r.invoice.periodId === id);
  const lines = await db
    .select({ line: invoiceLineItem, invoice: unitInvoice })
    .from(invoiceLineItem)
    .innerJoin(unitInvoice, eq(invoiceLineItem.invoiceId, unitInvoice.id))
    .where(eq(unitInvoice.periodId, id));

  const billableCategories = data.categories.filter(
    (c) =>
      c.active &&
      c.allocationMethod !== "excluded" &&
      c.allocationMethod !== "fixed_per_unit",
  );

  async function save(f: FormData) {
    "use server";
    const emptyVal = String(f.get("includeEmptyUnits") || "");
    const roleVal = String(f.get("payerRole") || "");
    await addExpenseLine({
      coverageMonths: f.get("coverageMonths")
        ? Number(f.get("coverageMonths"))
        : null,
      billingTreatment: String(f.get("billingTreatment") || "auto") as
        | "auto"
        | "separate",
      includeEmptyUnits: emptyVal === "" ? null : emptyVal === "true",
      payerRole:
        roleVal === "" ? null : (roleVal as "resident" | "owner"),
      periodId: id,
      categoryId: String(f.get("categoryId")),
      amountRial: tomanInputToRial(f.get("amountToman")),
      expenseDate: String(f.get("expenseDate")),
      utilityBill: utilityBillFromForm(f),
      description: String(f.get("description") || ""),
    });
  }

  const rows = data.units
    .filter((u) =>
      period.status === "draft"
        ? !u.deletedAt
        : invoices.some((r) => r.invoice.unitId === u.id),
    )
    .map((u) => {
      const invoice = invoices.find((r) => r.invoice.unitId === u.id)?.invoice;
      const snapshotLines = lines
        .filter((r) => r.invoice.unitId === u.id)
        .map((r) => ({
          name: r.line.title,
          basis: formatAllocationBasis(r.line.basis) || "",
          amount: r.line.amountRial,
          payerRole: (r.line.payerRole ?? "resident") as "resident" | "owner",
        }));
      const previewUnit = preview?.byUnit[u.id];
      const unitLines = invoice
        ? snapshotLines
        : (previewUnit?.lines ?? []).map((l) => ({
            name: l.categoryName,
            basis: l.basis,
            amount: l.amountRial,
            payerRole: l.payerRole,
          }));
      const ownerTotal = unitLines
        .filter((l) => l.payerRole === "owner")
        .reduce((s, l) => s + l.amount, 0);
      const total = invoice?.subtotalRial ?? previewUnit?.totalRial ?? 0;
      return {
        id: u.id,
        label: u.label,
        name: u.tenantName || u.ownerName || "نام ثبت نشده",
        total,
        ownerTotal,
        residentTotal: total - ownerTotal,
        balance:
          invoice?.balanceRial ??
          data.settlement.shares
            .filter((s) => s.unitId === u.id && s.periodId === id)
            .reduce((sum, s) => sum + s.balanceRial, 0),
        invoiceId: invoice?.id ?? null,
        lines: unitLines,
      };
    });

  const hasContent = expenses.length > 0 || chargePlan.fund;
  const isFinalized = period.status !== "draft";
  const defaultExpenseDate = clampedDate(period.startDate, period.endDate);

  return (
    <div className="space-y-6">
      <Link
        href="/manager/periods"
        className="inline-flex items-center gap-2 text-xs text-muted-foreground hover:text-foreground"
      >
        <ArrowRight size={15} />
        بازگشت به دوره‌ها
      </Link>

      <div className="page-heading">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1>{period.title}</h1>
            <span
              className={`status ${isFinalized ? "status-success" : "status-warning"}`}
            >
              {isFinalized ? "نهایی‌شده" : "پیش‌نویس"}
            </span>
          </div>
          <p>
            {formatJalaliDate(period.startDate)} تا{" "}
            {formatJalaliDate(period.endDate)} · سررسید{" "}
            {period.dueDate ? formatJalaliDate(period.dueDate) : "تعیین نشده"}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button asChild variant="outline" size="sm">
            <a href={`/api/export/period/${id}/excel`}>
              <Download size={15} />
              خروجی Excel
            </a>
          </Button>
          {!isFinalized && (
            <ActionButton
              action={async () => {
                "use server";
                await finalizePeriod(id);
              }}
              variant="default"
              size="sm"
              confirm="پس از نهایی‌سازی، فیش رسمی واحدها ثابت و ثبت می‌شود. ادامه می‌دهید؟"
            >
              نهایی‌سازی و صدور فیش
            </ActionButton>
          )}
          <PeriodActions
            detail
            period={{
              ...period,
              startDate: period.startDate.toISOString(),
              endDate: period.endDate.toISOString(),
              dueDate: period.dueDate?.toISOString() ?? null,
            }}
          />
        </div>
      </div>

      {/* 3-step period workflow */}
      <div className="panel px-5 py-3.5">
        <div className="grid gap-2 text-xs sm:grid-cols-3">
          {[
            {
              step: "۱",
              title: "شارژ و هزینه‌ها",
              done: hasContent,
              active: !hasContent,
            },
            {
              step: "۲",
              title: "پیش‌فاکتور و ارسال PDF",
              done: isFinalized,
              active: hasContent && !isFinalized,
            },
            {
              step: "۳",
              title: "نهایی‌سازی و ثبت رسمی",
              done: isFinalized,
              active: false,
            },
          ].map((item) => (
            <div
              key={item.step}
              className={`flex items-center gap-2.5 rounded-xl px-3 py-2 ${
                item.active
                  ? "bg-primary/10 font-semibold text-primary"
                  : item.done
                    ? "bg-secondary/60 text-foreground"
                    : "text-muted-foreground"
              }`}
            >
              {item.done ? (
                <CheckCircle2 size={15} className="shrink-0 text-primary" />
              ) : (
                <span className="flex size-5 shrink-0 items-center justify-center rounded-full border border-current text-[11px]">
                  {item.step}
                </span>
              )}
              <span>{item.title}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        {[
          {
            label: "هزینه‌های ثبت‌شده",
            value: expenses.reduce((s, r) => s + r.expense.amountRial, 0),
          },
          {
            label: "جمع قابل مطالبه از واحدها",
            value: rows.reduce((s, r) => s + r.total, 0),
          },
          {
            label: isFinalized ? "مانده وصول‌نشده دوره" : "مبلغ در انتظار وصول",
            value: rows.reduce((s, r) => s + r.balance, 0),
          },
        ].map((s) => (
          <div key={s.label} className="panel p-5">
            <p className="text-xs text-muted-foreground">{s.label}</p>
            <p className="mt-3 text-xl font-bold">{formatToman(s.value)}</p>
          </div>
        ))}
      </div>

      <PeriodChargePlanningCards
        periodId={id}
        plan={chargePlan}
        finalized={isFinalized}
      />

      <section className="panel">
        <div className="panel-head flex-wrap gap-3">
          <div>
            <div className="flex items-center gap-1.5">
              <h2 className="panel-title">ریز هزینه‌های دوره</h2>
              <FieldHint label="ریز هزینه‌ها">
                {chargePlan.fund
                  ? "هزینه‌های مشترک از محل شارژ ثابت تأمین می‌شوند و فقط آب یا هزینه‌های جداگانه روی فیش اضافه می‌شوند."
                  : "هر هزینه بر اساس روش تقسیم دسته‌اش مستقیماً بین واحدها سرشکن می‌شود."}
              </FieldHint>
            </div>
            <p className="panel-subtitle">
              {fa(String(expenses.length))} هزینه ثبت‌شده
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button asChild variant="outline" size="sm">
              <a
                href={`/api/export/period/${id}/expenses/pdf`}
                aria-label="دانلود PDF ریز هزینه‌های دوره"
              >
                <FileText size={15} />
                PDF هزینه‌ها
              </a>
            </Button>
            <Button asChild variant="outline" size="sm">
              <a
                href={`/api/export/period/${id}/expenses/png`}
                aria-label="دانلود تصویر ریز هزینه‌های دوره"
              >
                <ImageIcon size={15} />
                تصویر هزینه‌ها
              </a>
            </Button>
            {!isFinalized && (
              <FormModal
                title="افزودن هزینه"
                description="مبلغ واقعی هزینه ساختمان را به تومان وارد کنید."
              >
                <ActionForm action={save} className="form-grid">
                  <div className="form-field">
                    <label htmlFor="detail-cat">دسته هزینه</label>
                    <Select id="detail-cat" name="categoryId">
                      {billableCategories.map((c) => (
                        <option value={c.id} key={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </Select>
                  </div>
                  <div className="form-field">
                    <label htmlFor="detail-amount">مبلغ (تومان)</label>
                    <MoneyInput
                      id="detail-amount"
                      name="amountToman"
                      placeholder="مثلاً ۴٬۵۰۰٬۰۰۰"
                      required
                    />
                  </div>
                  <JalaliDateField
                    name="expenseDate"
                    label="تاریخ هزینه"
                    defaultValue={defaultExpenseDate}
                    required
                  />
                  <div className="form-field">
                    <label htmlFor="detail-desc">شرح هزینه</label>
                    <Input id="detail-desc" name="description" />
                  </div>
                  <div className="form-field">
                    <label htmlFor="detail-role">مسئول پرداخت</label>
                    <Select
                      id="detail-role"
                      name="payerRole"
                      defaultValue=""
                    >
                      <option value="">مطابق تنظیم دسته</option>
                      <option value="resident">ساکن (جاری)</option>
                      <option value="owner">مالک (عمرانی)</option>
                    </Select>
                  </div>
                  <div className="form-field">
                    <label htmlFor="detail-empty">سهم واحد خالی</label>
                    <Select
                      id="detail-empty"
                      name="includeEmptyUnits"
                      defaultValue=""
                    >
                      <option value="">مطابق تنظیم دسته</option>
                      <option value="true">شامل واحد خالی</option>
                      <option value="false">بدون واحد خالی</option>
                    </Select>
                  </div>
                  <BillCoverageField />
                  <UtilityBillFields />
                  {chargePlan.fund && (
                    <div className="form-field col-span-full">
                      <label htmlFor="detail-billing">روش تأمین هزینه</label>
                      <Select
                        id="detail-billing"
                        name="billingTreatment"
                        defaultValue="auto"
                      >
                        <option value="auto">
                          از محل شارژ پایه (آب جداگانه)
                        </option>
                        <option value="separate">
                          دریافت جداگانه از واحدها (فوق‌العاده)
                        </option>
                      </Select>
                    </div>
                  )}
                  <Button type="submit" className="w-fit">
                    افزودن هزینه
                  </Button>
                </ActionForm>
              </FormModal>
            )}
          </div>
        </div>
        <div className="px-6 pb-4">
          {expenses.length ? (
            expenses.map(({ expense: e, category: c }) => {
              const effectiveRole = e.payerRole ?? c.payerRole ?? "resident";
              return (
                <div
                  key={e.id}
                  className="flex flex-wrap items-center justify-between gap-3 border-t border-border py-3.5"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-xs font-semibold">
                        {e.description || c.name}
                      </p>
                      {effectiveRole === "owner" && (
                        <span className="status status-warning">سهم مالک</span>
                      )}
                    </div>
                    <p className="mt-1 text-[11px] text-muted-foreground">
                      {c.name} · {formatJalaliDate(e.expenseDate)}
                      {chargePlan.fund && (
                        <>
                          {" "}
                          ·{" "}
                          {costCoveredByCharge(c, e, true)
                            ? "از محل شارژ"
                            : "دریافت جداگانه"}
                        </>
                      )}
                      {e.maintenanceTicketId && (
                        <Link
                          className="ms-2 text-primary hover:underline"
                          href={`/manager/maintenance?ticket=${e.maintenanceTicketId}`}
                        >
                          درخواست مرتبط
                        </Link>
                      )}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="text-xs font-semibold">
                      {formatToman(e.amountRial)}
                    </span>
                    <ExpenseScopeButton id={e.id} draft={!isFinalized} />
                    <ExpenseActions
                      fund={chargePlan.fund}
                      standaloneId={
                        data.standaloneExpenses.find(
                          (cost) => cost.linkedExpenseId === e.id,
                        )?.id
                      }
                      expense={{
                        billingTreatment: e.billingTreatment,
                        coverageMonths: e.coverageMonths,
                        utilityBill: e.utilityBill,
                        includeEmptyUnits: e.includeEmptyUnits,
                        payerRole: e.payerRole,
                        id: e.id,
                        maintenanceTicketId: e.maintenanceTicketId,
                        categoryId: e.categoryId,
                        amount: e.amountRial,
                        description: e.description ?? "",
                        date: e.expenseDate.toISOString(),
                        draft: !isFinalized,
                      }}
                      tickets={data.maintenance
                        .filter((t) => !t.deletedAt)
                        .map((t) => ({ id: t.id, title: t.title }))}
                      categories={billableCategories.map((cat) => ({
                        id: cat.id,
                        name: cat.name,
                      }))}
                    />
                  </div>
                </div>
              );
            })
          ) : (
            <p className="py-8 text-center text-xs text-muted-foreground">
              اولین هزینه این دوره را ثبت کنید.
            </p>
          )}
        </div>
      </section>

      <PeriodUnits periodId={id} rows={rows} finalized={isFinalized} />
    </div>
  );
}
