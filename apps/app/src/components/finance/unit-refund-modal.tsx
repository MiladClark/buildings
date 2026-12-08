"use client";

import { useId, useState } from "react";
import { RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { ActionForm, FormModal } from "./forms";
import { MoneyInput } from "./money-input";
import { JalaliDateField } from "./calendar";
import { issueUnitRefund } from "@/lib/actions/refunds";
import {
  formatToman,
  tomanInputToRial,
  toToman,
  toPersianDigits as fa,
} from "@/lib/format/money";

export function UnitRefundModal({
  unitId,
  unitLabel,
  creditRial,
  treasuryBalanceRial,
  today,
}: {
  unitId: string;
  unitLabel: string;
  creditRial: number;
  treasuryBalanceRial: number;
  today: string;
}) {
  const formId = useId();
  const [refundId] = useState(() => crypto.randomUUID());
  const [amountText, setAmountText] = useState(() =>
    toToman(creditRial).toLocaleString("en-US", { maximumFractionDigits: 0 }),
  );
  const amount = (() => {
    try {
      return tomanInputToRial(amountText);
    } catch {
      return 0;
    }
  })();

  if (creditRial <= 0) return null;

  return (
    <FormModal
      title={`بازپرداخت به واحد ${fa(unitLabel)}`}
      description="بستانکاری واحد را از صندوق ساختمان بازپرداخت کنید."
      trigger={
        <Button size="sm" variant="outline">
          <RotateCcw size={14} />
          بازپرداخت از صندوق
        </Button>
      }
    >
      <ActionForm
        className="space-y-4"
        success="بازپرداخت ثبت شد و از موجودی صندوق کسر گردید."
        action={async (f) => {
          const rial = tomanInputToRial(f.get("amountToman"));
          if (rial <= 0 || rial > creditRial)
            throw new Error(
              "مبلغ باید بیشتر از صفر و حداکثر برابر بستانکاری آزاد باشد.",
            );
          await issueUnitRefund({
            id: refundId,
            unitId,
            amountRial: rial,
            paidAt: String(f.get("paidAt")),
            method: String(f.get("method")) as
              | "bank_transfer"
              | "cash"
              | "other",
            reference: String(f.get("reference") || ""),
            note: String(f.get("note") || ""),
          });
        }}
      >
        <div className="form-field">
          <label htmlFor={`${formId}-amt`}>مبلغ بازپرداخت (تومان)</label>
          <MoneyInput
            id={`${formId}-amt`}
            name="amountToman"
            required
            value={amountText}
            onChange={(e) => setAmountText(e.target.value)}
          />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <JalaliDateField
            name="paidAt"
            label="تاریخ"
            defaultValue={today}
            required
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
        <div className="form-field">
          <label htmlFor={`${formId}-ref`}>شماره پیگیری (اختیاری)</label>
          <Input id={`${formId}-ref`} name="reference" maxLength={200} />
        </div>
        <div className="form-field">
          <label htmlFor={`${formId}-note`}>توضیح (اختیاری)</label>
          <Input
            id={`${formId}-note`}
            name="note"
            maxLength={2000}
            placeholder="مثلاً بازپرداخت طلب خرید موتورخانه"
          />
        </div>
        <div className="space-y-1 rounded-xl bg-secondary px-4 py-3 text-xs">
          <p>
            بستانکاری پس از بازپرداخت:{" "}
            <strong>{formatToman(Math.max(0, creditRial - amount))}</strong>
          </p>
          <p>
            موجودی صندوق پس از کسر:{" "}
            <strong>{formatToman(treasuryBalanceRial - amount)}</strong>
          </p>
          {treasuryBalanceRial - amount < 0 && (
            <p className="text-destructive">
              موجودی صندوق پس از این بازپرداخت منفی خواهد شد.
            </p>
          )}
        </div>
        <Button type="submit" className="w-full">
          تأیید بازپرداخت و کسر از صندوق
        </Button>
      </ActionForm>
    </FormModal>
  );
}
