import { LinkedFormModal as FormModal } from "@/components/finance/linked-modal";
import { PaymentHistory, PaymentRequests } from "@/components/finance/payments";
import { ReceiptForm } from "@/components/finance/receipt-form";
import { BulkReceiptModal } from "@/components/finance/bulk-receipt-modal";
import { UnitAccounts } from "@/components/finance/unit-accounts";
import { ActionButton } from "@/components/finance/forms";
import { FieldHint } from "@/components/ui/field-hint";
import { invoiceRecipient } from "@/lib/export/invoice-recipient";
import { getFinanceData } from "@/lib/queries/finance";
import { voidUnitRefund } from "@/lib/actions/refunds";
import { requireManager } from "@/lib/session";
import { formatJalaliDate, isoDate } from "@/lib/format/jalali";
import { formatToman, toPersianDigits as fa } from "@/lib/format/money";
import { ChevronDown } from "lucide-react";
import { TreasurySummary } from "@/components/finance/treasury";

export default async function PaymentsPage({
  searchParams,
}: {
  searchParams: Promise<{
    new?: string;
    unit?: string;
    period?: string;
    category?: string;
    receipt?: string;
  }>;
}) {
  const query = await searchParams;
  const { member } = await requireManager();
  const data = await getFinanceData(member.buildingId);
  const shares = [...data.settlement.shares].sort(
    (a, b) =>
      data.periods.findIndex((p) => p.id === a.periodId) -
      data.periods.findIndex((p) => p.id === b.periodId),
  );
  const accounts = data.settlement.accounts.map((a) => ({
    ...a,
    label: `واحد ${fa(data.units.find((u) => u.id === a.unitId)?.label ?? "")}`,
    state:
      a.balanceRial < 0
        ? "بستانکار"
        : a.balanceRial > 0
          ? "بدهکار"
          : a.debtRial > 0
            ? "نیاز به تخصیص اعتبار"
            : "تسویه‌شده",
  }));

  const activeStandaloneCosts = data.standaloneExpenses
    .filter((c) => !c.deletedAt && !c.linkedExpenseId)
    .map((c) => {
      const collected = data.payments
        .filter((p) => p.payment.standaloneExpenseId === c.id)
        .reduce((s, p) => s + p.payment.amountRial, 0);
      return {
        id: c.id,
        description: c.description,
        remainingRial: Math.max(0, c.amountRial - collected),
      };
    });

  const receipts = data.payments.map(({ payment: p, unit: u }) => {
    const standalone = data.standaloneExpenses.find(
      (c) => c.id === p.standaloneExpenseId,
    );
    const held = !!standalone && !standalone.linkedExpenseId;
    const applied = data.applications
      .filter((a) => a.paymentId === p.id)
      .reduce((s, a) => s + a.amountRial, 0);
    return {
      id: p.id,
      standaloneExpenseId: p.standaloneExpenseId,
      standaloneTitle: standalone?.description,
      kind: p.kind,
      unitId: p.unitId,
      periodId: p.periodId,
      categoryId: p.categoryId,
      applications: data.applications.filter((a) => a.paymentId === p.id),
      unit: `واحد ${fa(u.label)}`,
      name: invoiceRecipient(u).name || "نام ثبت نشده",
      amount: p.amountRial,
      date: p.paidAt.toISOString(),
      method: p.method,
      note: p.note || "",
      purpose:
        p.kind === "opening_credit"
          ? "بستانکاری اولیه"
          : standalone
            ? `${standalone.description} · ${held ? "مستقل" : "منتقل‌شده به دوره"}${p.kind === "advance" ? " · طلب واحد" : ""}`
            : p.categoryId
              ? `${data.categories.find((c) => c.id === p.categoryId)?.name ?? "هزینه"} · ${data.periods.find((r) => r.id === p.periodId)?.title ?? "دوره حذف‌شده"}`
              : "واریز عمومی",
      applied: p.allocationTracked ? formatToman(applied) : "طبق تسویه قبلی",
      credit: held
        ? `محفوظ مستقل: ${formatToman(p.amountRial)}`
        : p.allocationTracked
          ? formatToman(p.amountRial - applied)
          : "در حساب واحد",
    };
  });

  const activeRefunds = data.refunds.filter((r) => !r.cancelledAt);
  const today = isoDate(new Date());

  return (
    <div className="space-y-6">
      <div className="page-heading">
        <div>
          <div className="flex items-center gap-1.5">
            <h1>دریافت‌ها و پرداخت‌ها</h1>
            <FieldHint title="حساب‌وکتاب دریافت‌ها" label="توضیح دریافت و پرداخت">
              واریز واحدها و پرداخت واقعی هزینه از صندوق، جداگانه ثبت می‌شوند.
              با انتخاب هر واحد یا هزینه، مبلغ مانده به‌طور خودکار پر می‌شود.
            </FieldHint>
          </div>
          <p>وضعیت حساب واحدها، وصول شارژ و بازپرداخت بستانکاری</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <BulkReceiptModal
            units={data.units
              .filter((u) => !u.deletedAt)
              .map((u) => ({
                id: u.id,
                label: u.label,
                name: invoiceRecipient(u).name || "نام ثبت نشده",
                balanceRial:
                  data.settlement.accounts.find((a) => a.unitId === u.id)
                    ?.balanceRial ?? 0,
              }))}
            periods={data.periods
              .filter((p) => !p.deletedAt && p.status !== "archived")
              .map((p) => ({
                id: p.id,
                title: p.title,
                status: p.status,
              }))}
            shares={shares}
            today={today}
          />
          <FormModal
            key={[query.new, query.unit, query.period, query.category].join(
              ":",
            )}
            initialOpen={query.new === "1"}
            title="ثبت دریافت جدید"
            description="واحد و موضوع را انتخاب کنید؛ مانده بدهی به‌طور خودکار وارد می‌شود."
          >
            <ReceiptForm
              defaultUnitId={query.unit}
              defaultPurpose={
                query.period && query.category
                  ? { periodId: query.period, categoryId: query.category }
                  : undefined
              }
              units={data.units
                .filter((u) => !u.deletedAt)
                .map((u) => ({ id: u.id, label: u.label }))}
              standaloneCosts={activeStandaloneCosts}
              accounts={data.settlement.accounts}
              shares={shares}
              today={today}
            />
          </FormModal>
        </div>
      </div>

      <TreasurySummary treasury={data.treasury} />

      <div className="grid gap-4 sm:grid-cols-3">
        {[
          {
            label: "کل دریافت‌های نقدی",
            hint: "جمع تمام واریزهای نقدی و بانکی واحدها؛ شامل طلب خرید مستقیم یا بستانکاری اولیه نمی‌شود.",
            value: data.payments
              .filter((p) => p.payment.kind === "receipt")
              .reduce((s, p) => s + p.payment.amountRial, 0),
          },
          {
            label: "بستانکاری قابل استفاده",
            hint: "اضافه‌واریز آزاد واحدها که قابل تخصیص به بدهی‌ها یا بازپرداخت از صندوق است.",
            value: accounts.reduce((s, a) => s + a.creditRial, 0),
          },
          {
            label: "مبالغ محفوظ مستقل و پیش‌نویس",
            hint: "واریزهایی که بابت هزینه‌های مستقل یا دوره‌های پیش‌نویس دریافت شده و هنوز منتقل نشده‌اند.",
            value: accounts.reduce((s, a) => s + a.reservedRial, 0),
          },
        ].map((s) => (
          <div className="panel p-5" key={s.label}>
            <div className="flex items-center gap-1">
              <p className="text-xs text-muted-foreground">{s.label}</p>
              <FieldHint label={s.label}>{s.hint}</FieldHint>
            </div>
            <p className="mt-3 text-2xl font-bold text-primary">
              {formatToman(s.value)}
            </p>
          </div>
        ))}
      </div>

      <UnitAccounts
        standaloneCosts={activeStandaloneCosts}
        shares={shares}
        accounts={accounts}
        receipts={receipts}
        treasuryBalanceRial={data.treasury.balanceRial}
        today={today}
        units={data.units.map((u) => ({
          id: u.id,
          label: u.label,
          name: invoiceRecipient(u).name || "نام ثبت نشده",
          floor: u.floor,
          deleted: !!u.deletedAt,
          occupancy:
            u.status === "empty"
              ? "خالی"
              : u.temporarilyAbsent
                ? "غایب موقت"
                : u.status === "owner_occupied"
                  ? "مالک‌نشین"
                  : "دارای مستأجر",
        }))}
      />

      {activeRefunds.length > 0 && (
        <section className="panel">
          <div className="panel-head">
            <div className="flex items-center gap-1.5">
              <h2 className="panel-title">بازپرداخت‌های بستانکاری</h2>
              <FieldHint label="بازپرداخت بستانکاری">
                مبالغی که از محل صندوق به واحدهای بستانکار عودت داده شده است. در
                صورت لغو، مبلغ به بستانکاری واحد و موجودی صندوق برمی‌گردد.
              </FieldHint>
            </div>
          </div>
          <div className="divide-y divide-border px-6 pb-3">
            {activeRefunds.map((r) => {
              const u = data.units.find((x) => x.id === r.unitId);
              return (
                <div
                  key={r.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3.5 text-xs"
                >
                  <div>
                    <p className="font-semibold">
                      واحد {fa(u?.label ?? "—")} · {formatToman(r.amountRial)}
                    </p>
                    <p className="mt-1 text-muted-foreground">
                      {formatJalaliDate(r.paidAt)}
                      {r.note ? ` · ${r.note}` : ""}
                    </p>
                  </div>
                  <ActionButton
                    size="sm"
                    variant="outline"
                    confirm="این بازپرداخت لغو شود؟ مبلغ به موجودی صندوق و بستانکاری واحد بازمی‌گردد."
                    success="بازپرداخت لغو شد."
                    action={async () => {
                      "use server";
                      await voidUnitRefund(r.id, "لغو توسط مدیر");
                    }}
                  >
                    لغو بازپرداخت
                  </ActionButton>
                </div>
              );
            })}
          </div>
        </section>
      )}

      <details open={!!query.receipt} className="group">
        <summary className="flex min-h-14 cursor-pointer flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card px-5 py-3.5 text-sm font-semibold [&::-webkit-details-marker]:hidden">
          <span>دفتر کل دریافت‌ها</span>
          <span className="flex items-center gap-3 text-xs font-normal text-muted-foreground">
            {fa(String(receipts.length))} مورد · مشاهده و اصلاح
            <ChevronDown
              size={17}
              className="transition-transform group-open:rotate-180"
            />
          </span>
        </summary>
        <div className="mt-4">
          <PaymentHistory
            key={query.receipt ?? "history"}
            focusReceiptId={query.receipt}
            units={data.units.map((u) => ({
              id: u.id,
              label: u.deletedAt ? `${u.label} (حذف‌شده)` : u.label,
            }))}
            shares={shares}
            rows={receipts}
          />
        </div>
      </details>

      <PaymentRequests
        requests={data.requests.map(
          ({ request: r, unit: u, confirmedAmountRial }) => ({
            id: r.id,
            unit: `واحد ${fa(u.label)}`,
            amount: r.amountRial,
            confirmed:
              confirmedAmountRial == null
                ? "—"
                : formatToman(confirmedAmountRial),
            note: r.note,
            date: r.createdAt.toISOString(),
            status: r.status,
            purpose: r.categoryId
              ? `${data.categories.find((c) => c.id === r.categoryId)?.name ?? "هزینه"} · ${data.periods.find((p) => p.id === r.periodId)?.title ?? "دوره حذف‌شده"}`
              : "واریز عمومی",
          }),
        )}
      />
    </div>
  );
}
