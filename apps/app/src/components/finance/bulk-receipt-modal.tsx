"use client";

import { useMemo, useState } from "react";
import { CheckSquare, ListChecks } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { FieldHint } from "@/components/ui/field-hint";
import { ActionForm, FormModal } from "./forms";
import { MoneyInput } from "./money-input";
import { JalaliDateField } from "./calendar";
import { recordBulkPayments } from "@/lib/actions/building";
import {
  formatToman,
  tomanInputToRial,
  toToman,
  toPersianDigits as fa,
} from "@/lib/format/money";
import type { CostShare } from "@/lib/billing/settlement-state";

type UnitItem = {
  id: string;
  label: string;
  name: string;
  balanceRial: number;
};

type PeriodOption = {
  id: string;
  title: string;
  status: string;
};

function BulkReceiptContent({
  units,
  periods,
  shares,
  today,
}: {
  units: UnitItem[];
  periods: PeriodOption[];
  shares: CostShare[];
  today: string;
}) {
  const [step, setStep] = useState<1 | 2>(1);
  const [scope, setScope] = useState<string>(periods[0]?.id ?? "all");
  const [method, setMethod] = useState<"bank_transfer" | "cash" | "other">(
    "bank_transfer",
  );
  const [paidAt, setPaidAt] = useState(today);
  const [batchKey] = useState(() => crypto.randomUUID());

  const candidateRows = useMemo(() => {
    return units
      .map((u) => {
        const dueRial =
          scope === "all"
            ? Math.max(0, u.balanceRial)
            : shares
                .filter((s) => s.unitId === u.id && s.periodId === scope)
                .reduce((sum, s) => sum + s.balanceRial, 0);
        return { ...u, dueRial };
      })
      .filter((u) => u.dueRial > 0);
  }, [units, shares, scope]);

  const [selected, setSelected] = useState<Record<string, boolean>>({});
  const [amounts, setAmounts] = useState<Record<string, string>>({});

  const isSelected = (id: string) => selected[id] ?? true;
  const amountTextFor = (u: { id: string; dueRial: number }) =>
    amounts[u.id] ??
    toToman(u.dueRial).toLocaleString("en-US", { maximumFractionDigits: 0 });

  const parseRial = (text: string) => {
    try {
      return tomanInputToRial(text);
    } catch {
      return 0;
    }
  };

  const chosenItems = candidateRows
    .filter((u) => isSelected(u.id))
    .map((u) => ({
      unitId: u.id,
      amountRial: parseRial(amountTextFor(u)),
      periodId: scope === "all" ? undefined : scope,
    }))
    .filter((i) => i.amountRial > 0);

  const totalSelectedRial = chosenItems.reduce((s, i) => s + i.amountRial, 0);

  const toggleAll = (checked: boolean) => {
    const next: Record<string, boolean> = {};
    for (const u of candidateRows) next[u.id] = checked;
    setSelected(next);
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-2 rounded-xl bg-muted/60 p-1.5 text-xs">
        <button
          type="button"
          onClick={() => setStep(1)}
          className={`flex-1 rounded-lg px-3 py-2 font-medium transition-colors ${step === 1 ? "bg-card text-foreground shadow-xs" : "text-muted-foreground"}`}
        >
          ۱. بازه و روش پرداخت
        </button>
        <button
          type="button"
          onClick={() => setStep(2)}
          className={`flex-1 rounded-lg px-3 py-2 font-medium transition-colors ${step === 2 ? "bg-card text-foreground shadow-xs" : "text-muted-foreground"}`}
        >
          ۲. انتخاب واحدها ({fa(String(candidateRows.length))})
        </button>
      </div>

      {step === 1 ? (
        <div className="space-y-4">
          <div className="form-field">
            <div className="flex items-center gap-1">
              <label htmlFor="bulk-scope">بابت کدام دوره؟</label>
              <FieldHint label="بازه وصول گروهی">
                با انتخاب یک دوره، مانده همان دوره برای هر واحد آماده می‌شود. با
                انتخاب «کل مانده بدهی»، جمع کل بدهی هر واحد پر می‌شود.
              </FieldHint>
            </div>
            <Select
              id="bulk-scope"
              value={scope}
              onValueChange={(v) => {
                setScope(v);
                setSelected({});
                setAmounts({});
              }}
            >
              <option value="all">کل مانده بدهی واحدها</option>
              {periods.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                  {p.status === "draft" ? " (پیش‌نویس)" : ""}
                </option>
              ))}
            </Select>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="form-field">
              <label htmlFor="bulk-method">روش پرداخت</label>
              <Select
                id="bulk-method"
                value={method}
                onValueChange={(v) =>
                  setMethod(v as "bank_transfer" | "cash" | "other")
                }
              >
                <option value="bank_transfer">بانکی</option>
                <option value="cash">نقدی</option>
                <option value="other">سایر</option>
              </Select>
            </div>
            <JalaliDateField
              name="bulkPaidAt"
              label="تاریخ واریز"
              defaultValue={paidAt}
              onChange={setPaidAt}
              required
            />
          </div>
          <div className="flex items-center justify-between rounded-xl bg-secondary/60 px-4 py-3 text-xs">
            <span>واحدهای دارای مانده در این بازه:</span>
            <strong>{fa(String(candidateRows.length))} واحد</strong>
          </div>
          <Button
            type="button"
            className="w-full"
            disabled={!candidateRows.length}
            onClick={() => setStep(2)}
          >
            ادامه و انتخاب واحدها
          </Button>
        </div>
      ) : (
        <ActionForm
          className="space-y-4"
          success="واریز واحدهای انتخاب‌شده یکجا ثبت شد."
          action={async () => {
            await recordBulkPayments({
              items: chosenItems,
              method,
              paidAt,
              batchKey,
            });
          }}
        >
          <div className="flex items-center justify-between gap-2 text-xs">
            <button
              type="button"
              onClick={() =>
                toggleAll(chosenItems.length < candidateRows.length)
              }
              className="inline-flex items-center gap-1.5 font-medium text-primary hover:underline"
            >
              <CheckSquare size={14} />
              {chosenItems.length < candidateRows.length
                ? "انتخاب همه"
                : "لغو انتخاب همه"}
            </button>
            <span className="text-muted-foreground">
              مبالغ به‌طور خودکار پر شده‌اند و قابل ویرایش‌اند
            </span>
          </div>

          <div className="max-h-72 divide-y divide-border overflow-y-auto rounded-xl border border-border">
            {candidateRows.map((u) => {
              const checked = isSelected(u.id);
              return (
                <div
                  key={u.id}
                  className="grid grid-cols-[auto_minmax(0,1fr)_140px] items-center gap-3 px-3.5 py-2.5"
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    aria-label={`انتخاب واحد ${fa(u.label)}`}
                    onChange={(e) =>
                      setSelected((prev) => ({
                        ...prev,
                        [u.id]: e.target.checked,
                      }))
                    }
                  />
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold">
                      واحد {fa(u.label)} · {u.name}
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      مانده: {formatToman(u.dueRial)}
                    </p>
                  </div>
                  <MoneyInput
                    aria-label={`مبلغ واحد ${fa(u.label)}`}
                    disabled={!checked}
                    value={amountTextFor(u)}
                    onChange={(e) =>
                      setAmounts((prev) => ({
                        ...prev,
                        [u.id]: e.target.value,
                      }))
                    }
                    className="!h-9 !min-h-9 text-xs"
                  />
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-secondary px-4 py-3 text-xs">
            <span>
              انتخاب‌شده: <strong>{fa(String(chosenItems.length))} واحد</strong>
            </span>
            <span>
              جمع وصول:{" "}
              <strong className="text-primary">
                {formatToman(totalSelectedRial)}
              </strong>
            </span>
          </div>

          <div className="flex items-center justify-between gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setStep(1)}
            >
              مرحله قبل
            </Button>
            <Button type="submit" disabled={!chosenItems.length}>
              ثبت {fa(String(chosenItems.length))} واریز
            </Button>
          </div>
        </ActionForm>
      )}
    </div>
  );
}

export function BulkReceiptModal({
  units,
  periods,
  shares,
  today,
}: {
  units: UnitItem[];
  periods: PeriodOption[];
  shares: CostShare[];
  today: string;
}) {
  return (
    <FormModal
      title="ثبت گروهی واریزها"
      description="وصول شارژ چند واحد را یکجا ثبت کنید."
      trigger={
        <Button variant="outline">
          <ListChecks size={15} />
          ثبت گروهی
        </Button>
      }
    >
      <BulkReceiptContent
        units={units}
        periods={periods}
        shares={shares}
        today={today}
      />
    </FormModal>
  );
}
