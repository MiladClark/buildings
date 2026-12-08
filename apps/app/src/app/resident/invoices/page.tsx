import Link from "next/link";
import { CircleCheck, Receipt, Wallet } from "lucide-react";

import { InvoiceHistory } from "@/components/finance/invoice-history";
import { EmptyState } from "@/components/finance/forms";
import { Button } from "@/components/ui/button";
import { FieldHint } from "@/components/ui/field-hint";
import { formatToman, toPersianDigits as fa } from "@/lib/format/money";
import { getResidentInvoices } from "@/lib/queries/dashboard";
import { getFinanceData } from "@/lib/queries/finance";
import { requireResident } from "@/lib/session";

export default async function ResidentInvoicesPage() {
  const { member } = await requireResident();
  if (!member.unitId)
    return (
      <EmptyState
        title="واحد شما متصل نشده"
        description="از مدیر ساختمان بخواهید حساب شما را به واحدتان متصل کند."
      />
    );

  const [invoices, finance] = await Promise.all([
    getResidentInvoices(member.unitId),
    getFinanceData(member.buildingId),
  ]);
  const account = finance.settlement.accounts.find(
    (a) => a.unitId === member.unitId,
  );
  const netBalance = account?.balanceRial ?? 0;
  const freeCredit = account?.creditRial ?? 0;

  // Draft periods that already have shares computed for this unit
  const draftRows = finance.periods
    .filter((p) => p.status === "draft")
    .map((p) => {
      const unitShares = finance.settlement.shares.filter(
        (s) => s.periodId === p.id && s.unitId === member.unitId,
      );
      if (!unitShares.length) return null;
      const total = unitShares.reduce((s, r) => s + r.amountRial, 0);
      const paid = unitShares.reduce((s, r) => s + r.paidRial, 0);
      const balance = unitShares.reduce((s, r) => s + r.balanceRial, 0);
      return {
        id: `draft-${p.id}`,
        period: `${p.title} (پیش‌فاکتور)`,
        total,
        paid,
        balance,
        due: p.dueDate?.toISOString() ?? null,
        draft: true,
        pdfHref: `/api/export/period/${p.id}/unit/${member.unitId}/pdf`,
        pngHref: `/api/export/period/${p.id}/unit/${member.unitId}/png`,
      };
    })
    .filter((r): r is NonNullable<typeof r> => r !== null);

  const finalizedRows = invoices.map(({ invoice: i, period: p }) => ({
    id: i.id,
    period: p.title,
    total: i.totalRial,
    paid: i.paidRial,
    balance: i.balanceRial,
    due: p.dueDate?.toISOString() ?? null,
    draft: false,
    pdfHref: `/api/export/invoice/${i.id}/pdf`,
    pngHref: `/api/export/invoice/${i.id}/png`,
  }));

  const allRows = [...draftRows, ...finalizedRows];
  const latest = allRows[0];

  return (
    <div className="space-y-6">
      <div className="page-heading">
        <div>
          <div className="flex items-center gap-1.5">
            <h1>فیش‌ها و پیش‌فاکتورها</h1>
            <FieldHint label="فیش رسمی و پیش‌فاکتور">
              پیش‌فاکتور دوره‌های باز قبل از نهایی‌سازی نیز قابل دانلود است تا
              در جریان سهم خود قرار بگیرید.
            </FieldHint>
          </div>
          <p>مشاهده سهم هر دوره، بستانکاری و دانلود PDF یا تصویر</p>
        </div>
        {netBalance > 0 && (
          <Button asChild size="sm">
            <Link href="/resident/payments">اعلام واریز</Link>
          </Button>
        )}
      </div>

      <section
        aria-label="خلاصه فیش‌های من"
        className="grid max-sm:divide-y max-sm:divide-border max-sm:overflow-hidden max-sm:rounded-2xl max-sm:border max-sm:border-border max-sm:bg-card sm:grid-cols-3 sm:gap-4"
      >
        {[
          {
            label: netBalance < 0 ? "بستانکاری آزاد شما" : "مانده قابل پرداخت",
            value: formatToman(Math.abs(netBalance)),
            note:
              netBalance > 0
                ? "نیازمند پرداخت"
                : freeCredit > 0
                  ? `${formatToman(freeCredit)} اعتبار آزاد در حساب`
                  : "حساب شما تسویه است",
            icon: Wallet,
          },
          {
            label: "آخرین صورت‌حساب",
            value: latest ? formatToman(latest.total) : "—",
            note: latest?.period ?? "هنوز فیشی صادر نشده",
            icon: Receipt,
          },
          {
            label: "فیش‌های تسویه‌شده",
            value: fa(
              String(invoices.filter((row) => row.invoice.balanceRial <= 0).length),
            ),
            note: `از ${fa(String(invoices.length))} فیش رسمی`,
            icon: CircleCheck,
          },
        ].map((item) => (
          <div
            key={item.label}
            className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-1.5 p-4 sm:block sm:rounded-2xl sm:border sm:border-border sm:bg-card sm:p-5"
          >
            <div className="flex items-center justify-between gap-3">
              <p className="text-xs text-muted-foreground">{item.label}</p>
              <item.icon
                size={19}
                className="hidden text-primary sm:block"
                strokeWidth={1.75}
                aria-hidden="true"
              />
            </div>
            <p className="min-w-0 break-words text-left text-base font-bold tabular-nums min-[360px]:text-lg sm:mt-3 sm:text-right sm:text-xl">
              {item.value}
            </p>
            <p className="col-span-2 text-[11px] text-muted-foreground sm:mt-2">
              {item.note}
            </p>
          </div>
        ))}
      </section>

      <InvoiceHistory rows={allRows} />
    </div>
  );
}
