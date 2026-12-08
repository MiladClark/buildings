"use client";
import { Select } from "@/components/ui/select";
import { FieldHint } from "@/components/ui/field-hint";

import { useCallback, useMemo, useRef, useState } from "react";
import { ActionForm } from "./forms";
import { MoneyInput } from "./money-input";
import { JalaliDateField } from "./calendar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  formatToman,
  tomanInputToRial,
  toToman,
  toPersianDigits as fa,
} from "@/lib/format/money";
import { isoDate } from "@/lib/format/jalali";
import { editReceipt } from "@/lib/actions/management";
import { recordPayment, requestPayment } from "@/lib/actions/building";
import type { CostShare } from "@/lib/billing/settlement-state";

function rialToInputText(rial: number): string {
  if (rial <= 0) return "";
  return toToman(rial).toLocaleString("en-US", { maximumFractionDigits: 0 });
}

export function ReceiptForm({
  units,
  shares,
  accounts,
  today,
  resident = false,
  initial,
  defaultUnitId,
  defaultPurpose,
  lockUnit = false,
  onSaved,
  standaloneCosts = [],
  defaultStandaloneId,
}: {
  units: { id: string; label: string }[];
  shares: CostShare[];
  accounts?: { unitId: string; balanceRial: number; debtRial: number }[];
  today: string;
  resident?: boolean;
  defaultUnitId?: string;
  defaultPurpose?: { periodId: string; categoryId: string };
  lockUnit?: boolean;
  onSaved?: () => void;
  standaloneCosts?: {
    id: string;
    description: string;
    remainingRial?: number;
  }[];
  defaultStandaloneId?: string;
  initial?: {
    id: string;
    unitId: string;
    periodId: string | null;
    categoryId: string | null;
    amountRial: number;
    paidAt: string;
    method: string;
    note: string;
    standaloneExpenseId?: string | null;
    standaloneTitle?: string;
    kind?: "receipt" | "advance" | "opening_credit";
    applications: {
      unitId: string;
      periodId: string;
      categoryId: string | null;
      amountRial: number;
    }[];
  };
}) {
  const initialUnitId =
    initial?.unitId ??
    (units.some((u) => u.id === defaultUnitId)
      ? defaultUnitId!
      : resident || lockUnit
        ? (units[0]?.id ?? "")
        : "");

  const initialPurpose = initial?.standaloneExpenseId
    ? `standalone:${initial.standaloneExpenseId}`
    : defaultStandaloneId
      ? `standalone:${defaultStandaloneId}`
      : initial
        ? initial.categoryId
          ? JSON.stringify([initial.periodId, initial.categoryId])
          : "general"
        : defaultPurpose
          ? JSON.stringify([
              defaultPurpose.periodId,
              defaultPurpose.categoryId,
            ])
          : initialUnitId
            ? "general"
            : "";

  const adjustedShares = useMemo(
    () =>
      shares.map((s) => {
        const removed =
          initial?.applications
            .filter(
              (a) =>
                a.unitId === s.unitId &&
                a.periodId === s.periodId &&
                a.categoryId === s.categoryId,
            )
            .reduce((sum, a) => sum + a.amountRial, 0) ?? 0;
        return {
          ...s,
          paidRial: Math.max(0, s.paidRial - removed),
          balanceRial: Math.max(0, s.amountRial - s.paidRial + removed),
        };
      }),
    [shares, initial],
  );

  const separateOptions = useMemo(
    () =>
      initial?.standaloneExpenseId &&
      !standaloneCosts.some((c) => c.id === initial.standaloneExpenseId)
        ? [
            ...standaloneCosts,
            {
              id: initial.standaloneExpenseId,
              description: initial.standaloneTitle ?? "هزینه مستقل قبلی",
            },
          ]
        : standaloneCosts,
    [initial, standaloneCosts],
  );

  const computeSuggestedRial = useCallback(
    (targetUnitId: string, targetPurpose: string): number => {
      if (!targetUnitId || !targetPurpose) return 0;
      if (targetPurpose.startsWith("standalone:")) {
        const sc = separateOptions.find(
          (c) => `standalone:${c.id}` === targetPurpose,
        );
        return Math.max(0, sc?.remainingRial ?? 0);
      }
      if (targetPurpose === "general") {
        const acc = accounts?.find((a) => a.unitId === targetUnitId);
        if (acc && acc.balanceRial > 0) return acc.balanceRial;
        const unitShares = adjustedShares.filter(
          (s) => s.unitId === targetUnitId && s.balanceRial > 0,
        );
        const finalizedDue = unitShares
          .filter((s) => !s.draft)
          .reduce((sum, s) => sum + s.balanceRial, 0);
        if (finalizedDue > 0) return finalizedDue;
        return unitShares.reduce((sum, s) => sum + s.balanceRial, 0);
      }
      const match = adjustedShares.find(
        (s) =>
          s.unitId === targetUnitId &&
          JSON.stringify([s.periodId, s.categoryId]) === targetPurpose,
      );
      return Math.max(0, match?.balanceRial ?? 0);
    },
    [accounts, adjustedShares, separateOptions],
  );

  const [unitId, setUnitId] = useState(initialUnitId);
  const [purpose, setPurpose] = useState(initialPurpose);
  const initialSuggested = initial
    ? initial.amountRial
    : computeSuggestedRial(initialUnitId, initialPurpose);
  const [amountText, setAmountText] = useState(() =>
    rialToInputText(initialSuggested),
  );
  const [kind, setKind] = useState<"receipt" | "advance">(
    initial?.kind === "advance" ? "advance" : "receipt",
  );
  const submission = useRef({ payload: "", key: "" });

  const amount = useMemo(() => {
    try {
      return tomanInputToRial(amountText);
    } catch {
      return 0;
    }
  }, [amountText]);

  const chosenStandalone = separateOptions.find(
    (c) => `standalone:${c.id}` === purpose,
  );
  const costs = adjustedShares.filter(
    (s) => s.unitId === unitId && s.categoryId && s.amountRial > 0,
  );
  const chosen = costs.find(
    (s) => JSON.stringify([s.periodId, s.categoryId]) === purpose,
  );
  const suggestedForCurrent = computeSuggestedRial(unitId, purpose);
  const applied = Math.min(amount, chosen?.balanceRial ?? 0);

  const handleUnitChange = (nextUnitId: string) => {
    setUnitId(nextUnitId);
    const source = initial?.standaloneExpenseId ?? defaultStandaloneId;
    const nextPurpose = source ? `standalone:${source}` : "general";
    setPurpose(nextPurpose);
    if (!initial) {
      setAmountText(
        rialToInputText(computeSuggestedRial(nextUnitId, nextPurpose)),
      );
    }
  };

  const handlePurposeChange = (nextPurpose: string) => {
    setPurpose(nextPurpose);
    if (!initial) {
      setAmountText(rialToInputText(computeSuggestedRial(unitId, nextPurpose)));
    }
  };

  return (
    <ActionForm
      className="form-grid"
      onSuccess={onSaved}
      success={
        resident
          ? "اعلام واریز برای تأیید مدیر ثبت شد."
          : initial
            ? "واریز اصلاح و مانده‌ها به‌روز شد."
            : "واریز ثبت و مانده واحد به‌روز شد."
      }
      action={async (f) => {
        if (!purpose || (purpose !== "general" && !chosen && !chosenStandalone))
          throw new Error("موضوع پرداخت را انتخاب کنید.");
        const common = {
          periodId: chosen?.periodId,
          categoryId: chosen?.categoryId ?? undefined,
          amountRial: tomanInputToRial(f.get("amountToman")),
          note: String(f.get("note") || ""),
        };
        if (resident) await requestPayment(common);
        else {
          const data = {
            ...common,
            standaloneExpenseId: chosenStandalone?.id,
            kind: chosenStandalone ? kind : ("receipt" as const),
            unitId,
            method: String(f.get("method")) as
              | "bank_transfer"
              | "cash"
              | "other",
            paidAt: String(f.get("paidAt")),
          };
          const payload = JSON.stringify(data);
          if (submission.current.payload !== payload)
            submission.current = { payload, key: crypto.randomUUID() };
          if (initial) await editReceipt(initial.id, data);
          else
            await recordPayment({
              ...data,
              receiptKey: submission.current.key,
            });
          submission.current = { payload: "", key: "" };
        }
      }}
    >
      {!resident && !lockUnit && (
        <div className="form-field">
          <label htmlFor="receipt-unit">واحد</label>
          <Select
            id="receipt-unit"
            value={unitId}
            onValueChange={handleUnitChange}
            required
          >
            <option value="" disabled>
              انتخاب واحد
            </option>
            {units.map((u) => (
              <option key={u.id} value={u.id}>
                واحد {fa(u.label)}
              </option>
            ))}
          </Select>
        </div>
      )}
      <div className={`form-field ${resident || lockUnit ? "col-span-full" : ""}`}>
        <div className="flex items-center gap-1">
          <label htmlFor="receipt-purpose">بابت</label>
          <FieldHint label="موضوع پرداخت" title="واریز عمومی یا اختصاصی؟">
            «واریز عمومی» به‌ترتیب قدیمی‌ترین بدهی فیش‌ها را تسویه می‌کند. اگر
            هزینه خاصی انتخاب کنید، فقط سهم همان هزینه تسویه شده و مازادش
            بستانکاری آزاد می‌ماند.
          </FieldHint>
        </div>
        <Select
          id="receipt-purpose"
          value={purpose}
          onValueChange={handlePurposeChange}
          required
          disabled={
            !unitId || !!initial?.standaloneExpenseId || !!defaultStandaloneId
          }
        >
          <option value="" disabled>
            انتخاب موضوع
          </option>
          <option value="general">واریز عمومی (تسویه بدهی کل)</option>
          {!resident &&
            separateOptions.map((c) => (
              <option key={c.id} value={`standalone:${c.id}`}>
                {c.description} · مستقل
              </option>
            ))}
          {costs.map((s) => (
            <option
              key={JSON.stringify([s.periodId, s.categoryId])}
              value={JSON.stringify([s.periodId, s.categoryId])}
            >
              {s.title} · {s.periodTitle} ·{" "}
              {s.balanceRial === 0
                ? "تسویه"
                : `مانده ${formatToman(s.balanceRial)}`}
              {s.draft ? " (پیش‌نویس)" : ""}
            </option>
          ))}
        </Select>
      </div>

      {!resident && chosenStandalone && (
        <div className="form-field col-span-full">
          <div className="flex items-center gap-1">
            <label htmlFor="receipt-kind">نوع ثبت</label>
            <FieldHint label="نوع ثبت هزینه مستقل">
              «واریز به مدیر» پول را وارد صندوق می‌کند. «پرداخت از جیب واحد»
              طلب واحد از ساختمان است و به موجودی صندوق اضافه نمی‌شود.
            </FieldHint>
          </div>
          <Select
            id="receipt-kind"
            value={kind}
            onValueChange={(v) => setKind(v as "receipt" | "advance")}
          >
            <option value="receipt">واریز به مدیر بابت این هزینه</option>
            <option value="advance">پرداخت مستقیم از جیب این واحد</option>
          </Select>
        </div>
      )}

      {chosen && (
        <div className="col-span-full flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-secondary/40 px-4 py-3 text-xs">
          <span className="font-medium">
            {chosen.title} · {chosen.periodTitle}
          </span>
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-muted-foreground">
            <span>سهم: {formatToman(chosen.amountRial)}</span>
            <span>پرداخت‌شده: {formatToman(chosen.paidRial)}</span>
            <strong className="text-foreground">
              مانده: {formatToman(chosen.balanceRial)}
            </strong>
          </div>
        </div>
      )}

      <div className={`form-field ${resident ? "col-span-full" : ""}`}>
        <div className="flex items-center justify-between gap-2">
          <label htmlFor="receipt-amount">
            {chosenStandalone && kind === "advance"
              ? "مبلغ پرداخت مستقیم (تومان)"
              : "مبلغ واریز (تومان)"}
          </label>
          {suggestedForCurrent > 0 &&
            amount !== suggestedForCurrent && (
              <button
                type="button"
                title={formatToman(suggestedForCurrent)}
                onClick={() =>
                  setAmountText(rialToInputText(suggestedForCurrent))
                }
                className="shrink-0 text-[11px] font-medium text-primary hover:underline"
              >
                مانده کامل
              </button>
            )}
        </div>
        <MoneyInput
          id="receipt-amount"
          name="amountToman"
          placeholder="مثلاً ۴۷۰٬۰۰۰"
          required
          value={amountText}
          onChange={(e) => setAmountText(e.target.value)}
        />
      </div>

      {!resident && (
        <>
          <div className="form-field">
            <label htmlFor="receipt-method">روش</label>
            <Select
              id="receipt-method"
              name="method"
              defaultValue={initial?.method ?? "bank_transfer"}
            >
              <option value="bank_transfer">بانکی</option>
              <option value="cash">نقدی</option>
              <option value="other">سایر</option>
            </Select>
          </div>
          <JalaliDateField
            name="paidAt"
            label="تاریخ"
            defaultValue={
              initial?.paidAt ? isoDate(new Date(initial.paidAt)) : today
            }
            required
          />
        </>
      )}

      <div className="form-field col-span-full">
        <label htmlFor="receipt-note">شماره پیگیری یا شرح</label>
        <Input
          id="receipt-note"
          name="note"
          maxLength={2000}
          defaultValue={initial?.note}
          placeholder={resident ? "مثلاً شماره پیگیری کارت‌به‌کارت" : "اختیاری"}
          required={resident}
        />
      </div>

      {chosen && amount > 0 && (
        <div
          role="status"
          className="col-span-full flex flex-wrap items-center gap-x-5 gap-y-1.5 rounded-xl bg-secondary px-4 py-3 text-xs"
        >
          <span>
            تسویه {chosen.title}: <strong>{formatToman(applied)}</strong>
          </span>
          <span>
            مانده جدید:{" "}
            <strong>
              {formatToman(Math.max(0, chosen.balanceRial - amount))}
            </strong>
          </span>
          {amount > applied && (
            <span className="text-primary">
              بستانکاری آزاد: <strong>{formatToman(amount - applied)}</strong>
            </span>
          )}
        </div>
      )}

      <div className="col-span-full flex items-center gap-3 pt-1">
        <Button type="submit" disabled={!units.length}>
          {resident
            ? "ارسال اعلام واریز"
            : initial
              ? "ذخیره اصلاح"
              : chosenStandalone && kind === "advance"
                ? "ثبت پرداخت مستقیم"
                : "ثبت واریز"}
        </Button>
        {initial && (
          <FieldHint label="نحوه اصلاح واریز">
            تخصیص قبلی همین واریز برگشت می‌خورد و با مبلغ یا موضوع جدید دوباره
            محاسبه می‌شود. سایر واریزها تغییر نمی‌کنند.
          </FieldHint>
        )}
      </div>
    </ActionForm>
  );
}
