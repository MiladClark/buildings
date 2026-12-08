"use client";

import { useId, useState } from "react";
import Link from "next/link";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SearchInput } from "@/components/ui/search-input";
import { Select } from "@/components/ui/select";
import { FieldHint } from "@/components/ui/field-hint";
import { ActionForm, FormModal } from "./forms";
import { DataGrid } from "./data-grid";
import { MoneyInput } from "./money-input";
import { JalaliDateField } from "./calendar";
import { payExpense, voidExpensePayment } from "@/lib/actions/disbursements";
import {
  formatToman,
  formatVariance,
  tomanInputToRial,
  toToman,
  toPersianDigits as fa,
} from "@/lib/format/money";
import { formatJalaliDate } from "@/lib/format/jalali";
import type { Disbursement, Treasury } from "@/lib/billing/treasury";

type Cost = Treasury["costs"][number];
type HistoryRow = Omit<Disbursement, "paidAt" | "createdAt" | "cancelledAt"> & {
  paidAt: string;
  createdAt: string;
  cancelledAt: string | null;
};

export function TreasurySummary({ treasury }: { treasury: Treasury }) {
  const [expanded, setExpanded] = useState(false);
  const breakdownId = useId();
  const items: [string, number][] = [
    ...(treasury.openingBalanceRial !== 0
      ? [["موجودی اولیه صندوق", treasury.openingBalanceRial] as [string, number]]
      : []),
    ["دریافت نقدی از واحدها", treasury.receivedRial],
    ["پرداخت واقعی از صندوق", treasury.disbursementsRial],
    ...(treasury.refundedRial > 0
      ? [["بازپرداخت بستانکاری", treasury.refundedRial] as [string, number]]
      : []),
    ["مانده هزینه‌های پرداخت‌نشده", treasury.pendingRial],
  ];

  return (
    <section className="panel p-5 space-y-4" aria-label="صندوق ساختمان">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-1.5">
            <h2 className="panel-title">موجودی نقدی صندوق</h2>
            <FieldHint title="محاسبه موجودی صندوق" label="توضیح موجودی صندوق">
              موجودی اولیه + دریافت‌های نقدی واحدها − پرداخت‌های واقعی از حساب −
              بازپرداخت‌های بستانکاری. ثبت هزینه به تنهایی موجودی را کم نمی‌کند.
            </FieldHint>
          </div>
          <p
            className={`mt-2.5 text-2xl font-bold tabular-nums ${treasury.balanceRial < 0 ? "text-destructive" : ""}`}
          >
            {formatToman(treasury.balanceRial)}
          </p>
        </div>
        <Button variant="outline" asChild size="sm">
          <Link href="/manager/expenses?view=payments#fund-payments">
            ثبت پرداخت از صندوق
          </Link>
        </Button>
      </div>
      <button
        type="button"
        className="text-xs font-medium text-primary sm:hidden"
        aria-expanded={expanded}
        aria-controls={breakdownId}
        onClick={() => setExpanded(!expanded)}
      >
        {expanded ? "بستن جزئیات صندوق" : "مشاهده جزئیات صندوق"}
      </button>
      <div
        id={breakdownId}
        className={expanded ? "block" : "hidden sm:block"}
      >
        <dl className="grid gap-4 border-t border-border pt-4 text-sm sm:grid-cols-3 lg:grid-cols-4">
          {items.map(([label, value]) => (
            <div key={label}>
              <dt className="text-xs text-muted-foreground">{label}</dt>
              <dd className="mt-1.5 font-semibold tabular-nums">
                {formatToman(value)}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

function DisbursementForm({
  cost,
  balance,
  today,
}: {
  cost: Cost;
  balance: number;
  today: string;
}) {
  const formId = useId();
  const [receiptId] = useState(() => crypto.randomUUID());
  const [itemized, setItemized] = useState(false);
  const [items, setItems] = useState([
    { id: "first", description: "", amount: "" },
  ]);
  const [amountText, setAmountText] = useState(() => {
    const remaining = Math.max(0, cost.estimateRial - cost.paidRial);
    return remaining
      ? toToman(remaining).toLocaleString("en-US", { maximumFractionDigits: 0 })
      : "";
  });
  const [final, setFinal] = useState(true);
  const parse = (value: string) => {
    try {
      return tomanInputToRial(value);
    } catch {
      return 0;
    }
  };
  const amount = itemized
    ? items.reduce((s, i) => s + parse(i.amount), 0)
    : parse(amountText);
  const variance = cost.paidRial + amount - cost.estimateRial;

  return (
    <ActionForm
      className="space-y-4"
      success="پرداخت ثبت شد و موجودی صندوق به‌روز شد."
      action={async (f) => {
        const purchaseItems = itemized
          ? items.map((i) => ({
              description: i.description,
              amountRial: tomanInputToRial(i.amount),
            }))
          : [];
        await payExpense({
          id: receiptId,
          ...cost.target,
          amountRial: itemized
            ? purchaseItems.reduce((s, i) => s + i.amountRial, 0)
            : tomanInputToRial(f.get("amount")),
          payee: String(f.get("payee") || ""),
          paidAt: String(f.get("paidAt")),
          method: String(f.get("method")) as Disbursement["method"],
          reference: String(f.get("reference") || ""),
          note: String(f.get("note") || ""),
          items: purchaseItems,
          finalPayment: final,
        });
      }}
    >
      <dl className="grid grid-cols-2 gap-3 rounded-xl bg-secondary p-3.5 text-xs">
        <div>
          <dt className="text-muted-foreground">مبلغ ثبت‌شده هزینه</dt>
          <dd className="mt-1 font-semibold">
            {formatToman(cost.estimateRial)}
          </dd>
        </div>
        <div>
          <dt className="text-muted-foreground">پرداخت‌شده قبلی</dt>
          <dd className="mt-1 font-semibold">{formatToman(cost.paidRial)}</dd>
        </div>
      </dl>
      <div className="form-field">
        <label htmlFor={`${formId}-payee`}>گیرنده وجه / فروشنده</label>
        <Input
          id={`${formId}-payee`}
          name="payee"
          required
          maxLength={200}
          placeholder="مثلاً آقای احمدی"
        />
      </div>
      <label className="flex items-center gap-2 text-xs font-medium">
        <input
          type="checkbox"
          checked={itemized}
          onChange={(e) => setItemized(e.target.checked)}
        />
        ثبت ریز اقلام خرید
      </label>
      {itemized ? (
        <div className="space-y-3">
          {items.map((item, index) => (
            <div
              key={item.id}
              className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] items-end gap-2"
            >
              <div className="form-field">
                <label htmlFor={`${formId}-${item.id}-name`}>نام کالا</label>
                <Input
                  id={`${formId}-${item.id}-name`}
                  required
                  maxLength={200}
                  placeholder="مثلاً لامپ"
                  value={item.description}
                  onChange={(e) =>
                    setItems((rows) =>
                      rows.map((r) =>
                        r.id === item.id
                          ? { ...r, description: e.target.value }
                          : r,
                      ),
                    )
                  }
                />
              </div>
              <div className="form-field">
                <label htmlFor={`${formId}-${item.id}-amount`}>
                  قیمت (تومان)
                </label>
                <MoneyInput
                  id={`${formId}-${item.id}-amount`}
                  required
                  value={item.amount}
                  onChange={(e) =>
                    setItems((rows) =>
                      rows.map((r) =>
                        r.id === item.id ? { ...r, amount: e.target.value } : r,
                      ),
                    )
                  }
                />
              </div>
              <Button
                type="button"
                size="icon"
                variant="ghost"
                disabled={items.length === 1}
                aria-label={`حذف قلم ${fa(String(index + 1))}`}
                onClick={() =>
                  setItems((rows) => rows.filter((r) => r.id !== item.id))
                }
              >
                <Trash2 size={15} />
              </Button>
            </div>
          ))}
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={items.length >= 100}
            onClick={() =>
              setItems((rows) => [
                ...rows,
                { id: crypto.randomUUID(), description: "", amount: "" },
              ])
            }
          >
            <Plus size={14} />
            افزودن کالا
          </Button>
          <p className="text-xs font-semibold" aria-live="polite">
            جمع اقلام: {formatToman(amount)}
          </p>
        </div>
      ) : (
        <div className="form-field">
          <label htmlFor={`${formId}-amount`}>مبلغ پرداخت واقعی (تومان)</label>
          <MoneyInput
            id={`${formId}-amount`}
            name="amount"
            required
            value={amountText}
            onChange={(e) => setAmountText(e.target.value)}
          />
        </div>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <JalaliDateField
          name="paidAt"
          label="تاریخ پرداخت"
          required
          defaultValue={today}
        />
        <div className="form-field">
          <label htmlFor={`${formId}-method`}>روش پرداخت</label>
          <Select
            id={`${formId}-method`}
            name="method"
            defaultValue="bank_transfer"
          >
            <option value="bank_transfer">بانکی</option>
            <option value="cash">نقدی</option>
            <option value="other">سایر</option>
          </Select>
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="form-field">
          <label htmlFor={`${formId}-reference`}>شماره پیگیری (اختیاری)</label>
          <Input id={`${formId}-reference`} name="reference" maxLength={200} />
        </div>
        <div className="form-field">
          <label htmlFor={`${formId}-note`}>توضیح (اختیاری)</label>
          <Input id={`${formId}-note`} name="note" maxLength={2000} />
        </div>
      </div>
      <label className="flex items-center gap-2 text-xs font-medium">
        <input
          type="checkbox"
          checked={final}
          onChange={(e) => setFinal(e.target.checked)}
        />
        تسویه نهایی (پرداخت دیگری باقی نمانده)
      </label>
      <div
        className="space-y-1 rounded-xl bg-secondary p-3.5 text-xs leading-6"
        aria-live="polite"
      >
        <p>
          کسر از صندوق: <strong>{formatToman(amount)}</strong> · موجودی بعدی:{" "}
          <strong>{formatToman(balance - amount)}</strong>
        </p>
        {final && (
          <p className="text-muted-foreground">
            مبلغ نهایی: {formatToman(cost.paidRial + amount)} ·{" "}
            {formatVariance(variance)}
          </p>
        )}
        {balance - amount < 0 && (
          <p className="font-medium text-destructive">
            با ثبت این پرداخت، صندوق کسری خواهد داشت.
          </p>
        )}
      </div>
      <Button type="submit" className="w-full">
        تأیید پرداخت و کسر از صندوق
      </Button>
    </ActionForm>
  );
}

export function CostPaymentButton({
  cost,
  balance,
  today,
}: {
  cost: Cost;
  balance: number;
  today: string;
}) {
  return (
    <FormModal
      title={`پرداخت ${cost.title}`}
      description="مبلغ واقعی پرداخت‌شده از صندوق را ثبت کنید."
      trigger={
        <Button size="sm" variant="outline" disabled={cost.settled}>
          {cost.settled
            ? "تسویه‌شده"
            : cost.paidRial > 0
              ? "پرداخت بعدی"
              : "ثبت پرداخت"}
        </Button>
      }
    >
      <DisbursementForm cost={cost} balance={balance} today={today} />
    </FormModal>
  );
}

function DisbursementReceiptModal({
  row: d,
}: {
  row: HistoryRow & { title: string; dateLabel: string; state: string };
}) {
  const [open, setOpen] = useState(false);

  return (
    <FormModal
      open={open}
      onOpenChange={setOpen}
      title="سند پرداخت"
      description={`${d.title} · ${d.payee}`}
      trigger={
        <Button size="sm" variant="outline">
          رسید
        </Button>
      }
    >
      <div className="space-y-3 text-xs leading-6">
        <p className="text-sm">
          مبلغ پرداخت: <strong>{formatToman(d.amountRial)}</strong>
        </p>
        <p>
          تاریخ: {d.dateLabel} ·{" "}
          {d.method === "cash"
            ? "نقدی"
            : d.method === "bank_transfer"
              ? "بانکی"
              : "سایر"}{" "}
          · وضعیت: <strong>{d.state}</strong>
        </p>
        {d.reference && <p>شماره پیگیری: {d.reference}</p>}
        {d.note && <p>توضیح: {d.note}</p>}
        <p className="break-all text-[11px] text-muted-foreground">
          شناسه سند: {d.id} · ثبت در {formatJalaliDate(new Date(d.createdAt))}
        </p>
        {d.items.length > 0 && (
          <div className="rounded-xl border border-border p-3">
            <h3 className="mb-2 font-semibold">ریز اقلام خرید</h3>
            <ul className="divide-y divide-border">
              {d.items.map((item, index) => (
                <li
                  key={index}
                  className="flex justify-between gap-4 py-1.5"
                >
                  <span>{item.description}</span>
                  <span className="shrink-0 font-medium">
                    {formatToman(item.amountRial)}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
        {d.cancelledAt ? (
          <p className="rounded-xl bg-secondary p-3 text-xs">
            لغو شده در {formatJalaliDate(new Date(d.cancelledAt))} · دلیل:{" "}
            {d.cancellationReason}
          </p>
        ) : (
          <div className="pt-2">
            <FormModal
              title="لغو ثبت پرداخت اشتباه"
              description={`مبلغ ${formatToman(d.amountRial)} به موجودی صندوق برمی‌گردد و سند برای پیگیری باقی می‌ماند.`}
              trigger={
                <Button variant="outline" size="sm">
                  لغو پرداخت اشتباه
                </Button>
              }
            >
              <ActionForm
                className="space-y-4"
                success="پرداخت لغو شد و مبلغ به صندوق برگشت."
                onSuccess={() => setOpen(false)}
                action={async (f) =>
                  voidExpensePayment(d.id, String(f.get("reason") || ""))
                }
              >
                <label className="form-field">
                  <span>دلیل لغو</span>
                  <Input
                    name="reason"
                    required
                    maxLength={2000}
                    placeholder="مثلاً ثبت تکراری یا اشتباه"
                  />
                </label>
                <Button type="submit" variant="destructive">
                  تأیید لغو و بازگشت موجودی
                </Button>
              </ActionForm>
            </FormModal>
          </div>
        )}
      </div>
    </FormModal>
  );
}

export function TreasuryLedger({
  treasury,
  history,
  today,
  standaloneId,
}: {
  treasury: Treasury;
  history: HistoryRow[];
  today: string;
  standaloneId?: string;
}) {
  const [filter, setFilter] = useState("pending");
  const [historyFilter, setHistoryFilter] = useState("active");
  const scope = treasury.costs.filter(
    (c) => !standaloneId || c.target.standaloneExpenseId === standaloneId,
  );
  const rows = scope
    .filter(
      (c) => filter === "all" || (filter === "paid" ? c.settled : !c.settled),
    )
    .map((c) => ({
      ...c,
      scopeLabel: `${c.periodTitle} · ${formatJalaliDate(new Date(c.date))}`,
    }));
  const payments = history
    .filter(
      (d) =>
        (!standaloneId || d.standaloneExpenseId === standaloneId) &&
        (historyFilter === "all" ||
          (historyFilter === "cancelled" ? !!d.cancelledAt : !d.cancelledAt)),
    )
    .map((d) => ({
      ...d,
      title:
        treasury.costs.find((c) =>
          d.standaloneExpenseId
            ? c.target.standaloneExpenseId === d.standaloneExpenseId
            : c.target.expenseId === d.expenseId,
        )?.title ?? "هزینه بایگانی‌شده",
      dateLabel: formatJalaliDate(new Date(d.paidAt)),
      state: d.cancelledAt
        ? "لغوشده"
        : d.finalPayment
          ? "نهایی"
          : "علی‌الحساب",
    }));

  return (
    <div className="space-y-6" id="fund-payments">
      <section className="panel">
        <div className="panel-head flex-wrap gap-3">
          <div>
            <h2 className="panel-title">پرداخت هزینه‌ها از صندوق</h2>
            <p className="panel-subtitle">ثبت خروج واقعی پول برای هر هزینه</p>
          </div>
          <Select
            aria-label="وضعیت پرداخت هزینه‌ها"
            value={filter}
            onValueChange={setFilter}
          >
            <option value="pending">در انتظار پرداخت</option>
            <option value="paid">پرداخت‌شده</option>
            <option value="all">همه هزینه‌ها</option>
          </Select>
        </div>
        <MobileCostList
          costs={rows}
          balance={treasury.balanceRial}
          today={today}
        />
        <div className="hidden lg:block">
          <DataGrid
            data={rows}
            getRowId={(r) => r.key}
            filename="expense-payment-status"
            searchPlaceholder="جست‌وجوی هزینه..."
            emptyTitle={
              filter === "pending"
                ? "هزینه‌ای در انتظار پرداخت نیست"
                : "هزینه‌ای ثبت نشده"
            }
            emptyDescription="ابتدا هزینه را ثبت کنید و پس از پرداخت واقعی از صندوق تأیید نمایید."
            columns={[
              { key: "title", label: "هزینه" },
              { key: "scopeLabel", label: "دوره / تاریخ" },
              { key: "estimateRial", label: "مبلغ هزینه", type: "money" },
              { key: "paidRial", label: "پرداخت‌شده", type: "money" },
              { key: "remainingRial", label: "مانده", type: "money" },
              { key: "state", label: "وضعیت", type: "status" },
            ]}
            renderAction={(c) => (
              <CostPaymentButton
                cost={c}
                balance={treasury.balanceRial}
                today={today}
              />
            )}
          />
        </div>
      </section>

      <section className="panel">
        <div className="panel-head flex-wrap gap-3">
          <div>
            <h2 className="panel-title">اسناد پرداخت از صندوق</h2>
            <p className="panel-subtitle">رسید، ریز اقلام و لغو ثبت اشتباه</p>
          </div>
          <Select
            aria-label="فیلتر اسناد پرداخت"
            value={historyFilter}
            onValueChange={setHistoryFilter}
          >
            <option value="active">پرداخت‌های فعال</option>
            <option value="cancelled">لغوشده</option>
            <option value="all">همه اسناد</option>
          </Select>
        </div>
        <DataGrid
          data={payments}
          getRowId={(r) => r.id}
          filename="fund-disbursements"
          columns={[
            { key: "title", label: "بابت" },
            { key: "payee", label: "گیرنده" },
            { key: "dateLabel", label: "تاریخ" },
            { key: "amountRial", label: "مبلغ", type: "money" },
            { key: "state", label: "وضعیت", type: "status" },
          ]}
          emptyTitle="سند پرداختی ثبت نشده"
          emptyDescription="پس از ثبت پرداخت واقعی، سند آن در این فهرست نمایش داده می‌شود."
          renderAction={(d) => <DisbursementReceiptModal key={d.id} row={d} />}
        />
      </section>
    </div>
  );
}

function MobileCostList({
  costs,
  balance,
  today,
}: {
  costs: Cost[];
  balance: number;
  today: string;
}) {
  const [search, setSearch] = useState("");
  const [showAll, setShowAll] = useState(false);
  const rows = costs.filter((c) =>
    `${c.title} ${c.category} ${c.periodTitle}`.includes(search.trim()),
  );
  return (
    <div className="lg:hidden">
      <div className="px-5 pb-4">
        <SearchInput
          aria-label="جست‌وجوی هزینه یا دوره"
          label="جست‌وجوی هزینه یا دوره"
          placeholder="جست‌وجوی هزینه یا دوره..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>
      <ul className="divide-y divide-border">
        {(showAll ? rows : rows.slice(0, 5)).map((c) => (
          <li key={c.key} className="space-y-3 p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-semibold break-words">{c.title}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {c.periodTitle} · {formatJalaliDate(new Date(c.date))}
                </p>
              </div>
              <CostPaymentButton cost={c} balance={balance} today={today} />
            </div>
            <dl className="grid grid-cols-2 gap-3 text-xs">
              {[
                ["مبلغ هزینه", c.estimateRial],
                ["پرداخت واقعی", c.paidRial],
                ["مانده", c.remainingRial],
              ].map(([label, value]) => (
                <div key={label}>
                  <dt className="text-muted-foreground">{label}</dt>
                  <dd className="mt-1 tabular-nums">
                    {formatToman(Number(value))}
                  </dd>
                </div>
              ))}
              <div>
                <dt className="text-muted-foreground">وضعیت</dt>
                <dd className="mt-1">{c.state}</dd>
              </div>
            </dl>
            {c.directRial > 0 && (
              <p className="text-xs text-muted-foreground">
                پرداخت از جیب واحدها: {formatToman(c.directRial)}
              </p>
            )}
          </li>
        ))}
      </ul>
      {!rows.length && (
        <p className="px-5 pb-5 text-xs text-muted-foreground">
          هزینه‌ای در این فهرست نیست.
        </p>
      )}
      {rows.length > 5 && (
        <div className="px-5 pb-4">
          <Button
            variant="outline"
            className="w-full"
            onClick={() => setShowAll((value) => !value)}
          >
            {showAll
              ? "نمایش کمتر"
              : `نمایش همه ${fa(String(rows.length))} هزینه`}
          </Button>
        </div>
      )}
    </div>
  );
}
