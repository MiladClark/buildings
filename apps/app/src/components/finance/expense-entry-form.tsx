"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { ActionForm } from "./forms";
import { Select } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { FieldHint } from "@/components/ui/field-hint";
import { MoneyInput } from "./money-input";
import { JalaliDateField } from "./calendar";
import { tomanInputToRial } from "@/lib/format/money";
import { addExpenseLine } from "@/lib/actions/building";
import { saveStandaloneExpense } from "@/lib/actions/standalone-expenses";
import { BillCoverageField } from "./bill-coverage-field";
import { UtilityBillFields } from "./utility-bill-fields";
import {
  utilityBillFromForm,
  type UtilityBill,
} from "@/lib/billing/utility-bill";

export function ExpenseEntryForm({
  categories,
  periods,
  today,
  ticket,
  independent = false,
  initial,
}: {
  categories: { id: string; name: string }[];
  periods: { id: string; title: string; fund?: boolean }[];
  today: string;
  independent?: boolean;
  ticket?: { id: string; title: string };
  initial?: {
    id: string;
    categoryId: string;
    amountRial: number;
    description: string;
    expenseDate: string;
    payerRole?: "resident" | "owner" | null;
    maintenanceTicketId?: string | null;
    utilityBill?: UtilityBill | null;
  };
}) {
  const [mode, setMode] = useState(
    initial || independent || !periods.length ? "independent" : "period",
  );
  const [selectedPeriodId, setSelectedPeriodId] = useState(
    periods[0]?.id ?? "",
  );
  const selectedPeriod = periods.find((p) => p.id === selectedPeriodId);
  const router = useRouter();

  return (
    <ActionForm
      className="form-grid"
      closeOnSuccess={mode !== "independent" || !!initial}
      action={async (f) => {
        const roleVal = String(f.get("payerRole") || "");
        const emptyVal = String(f.get("includeEmptyUnits") || "");
        const common = {
          categoryId: String(f.get("categoryId")),
          amountRial: tomanInputToRial(f.get("amountToman")),
          description: String(f.get("description") || ""),
          expenseDate: String(f.get("expenseDate")),
          payerRole:
            roleVal === "" ? null : (roleVal as "resident" | "owner"),
          utilityBill: utilityBillFromForm(f),
          maintenanceTicketId:
            ticket?.id ?? initial?.maintenanceTicketId ?? undefined,
        };
        if (mode === "independent") {
          const id = await saveStandaloneExpense(common, initial?.id);
          router.push(`/manager/expenses/independent/${id}`);
        } else {
          await addExpenseLine({
            ...common,
            coverageMonths: f.get("coverageMonths")
              ? Number(f.get("coverageMonths"))
              : null,
            includeEmptyUnits: emptyVal === "" ? null : emptyVal === "true",
            billingTreatment: String(f.get("billingTreatment") || "auto") as
              | "auto"
              | "separate",
            periodId: selectedPeriodId || String(f.get("periodId")),
          });
        }
      }}
    >
      {!initial && (
        <div className="form-field col-span-full">
          <div className="flex items-center gap-1">
            <label htmlFor="expense-mode">محل ثبت هزینه</label>
            <FieldHint title="مستقل یا داخل دوره؟" label="محل ثبت هزینه">
              در حالت «مستقل»، هزینه فقط ثبت می‌شود و هنوز به شارژ واحدها اضافه
              نمی‌شود. در حالت «داخل دوره»، مستقیماً در محاسبه سهم واحدها می‌آید.
            </FieldHint>
          </div>
          <Select id="expense-mode" value={mode} onValueChange={setMode}>
            <option value="independent">مستقل (خارج از دوره)</option>
            {periods.length > 0 && (
              <option value="period">داخل یک دوره شارژ</option>
            )}
          </Select>
        </div>
      )}

      {mode === "period" && (
        <div className="form-field col-span-full">
          <label htmlFor="expense-period">دوره مالی</label>
          <Select
            id="expense-period"
            name="periodId"
            value={selectedPeriodId}
            onValueChange={setSelectedPeriodId}
            required
          >
            {periods.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title}
              </option>
            ))}
          </Select>
        </div>
      )}

      {ticket && (
        <p className="col-span-full text-xs text-muted-foreground">
          مرتبط با درخواست «{ticket.title}»
        </p>
      )}

      <div className="form-field">
        <label htmlFor="expense-cat">دسته هزینه</label>
        <Select
          id="expense-cat"
          name="categoryId"
          defaultValue={initial?.categoryId}
          required
        >
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </Select>
      </div>

      <div className="form-field">
        <div className="flex items-center gap-1">
          <label htmlFor="expense-amount">مبلغ هزینه (تومان)</label>
          <FieldHint label="تفاوت ثبت هزینه و پرداخت">
            ثبت هزینه، موجودی صندوق را کم نمی‌کند. پس از پرداخت واقعی به فروشنده
            یا پیمانکار، آن را از بخش «پرداخت از حساب» ثبت کنید.
          </FieldHint>
        </div>
        <MoneyInput
          id="expense-amount"
          name="amountToman"
          required
          defaultRial={initial?.amountRial}
          placeholder="مثلاً ۴٬۵۰۰٬۰۰۰"
        />
      </div>

      <JalaliDateField
        name="expenseDate"
        label="تاریخ هزینه"
        required
        defaultValue={initial?.expenseDate ?? today}
      />

      <div className="form-field">
        <label htmlFor="expense-desc">شرح هزینه</label>
        <Input
          id="expense-desc"
          name="description"
          defaultValue={initial?.description ?? ticket?.title}
          required={mode === "independent"}
          maxLength={2000}
          placeholder="مثلاً نظافت راه‌پله"
        />
      </div>

      <div className="form-field">
        <label htmlFor="expense-role">مسئول پرداخت</label>
        <Select
          id="expense-role"
          name="payerRole"
          defaultValue={initial?.payerRole ?? ""}
        >
          <option value="">مطابق تنظیم دسته</option>
          <option value="resident">ساکن (جاری)</option>
          <option value="owner">مالک (عمرانی)</option>
        </Select>
      </div>

      {mode === "period" && (
        <div className="form-field">
          <label htmlFor="expense-empty">سهم واحد خالی</label>
          <Select id="expense-empty" name="includeEmptyUnits" defaultValue="">
            <option value="">مطابق تنظیم دسته</option>
            <option value="true">شامل واحد خالی</option>
            <option value="false">بدون واحد خالی</option>
          </Select>
        </div>
      )}

      {mode === "period" && <BillCoverageField />}
      <UtilityBillFields initial={initial?.utilityBill} />

      {mode === "period" && selectedPeriod?.fund && (
        <div className="form-field col-span-full">
          <div className="flex items-center gap-1">
            <label htmlFor="expense-payment-source">روش تأمین هزینه</label>
            <FieldHint label="تأمین از شارژ یا جداگانه">
              در دوره‌های دارای شارژ ثابت، هزینه‌های معمول از محل صندوق پرداخت
              می‌شوند و دوباره به فیش اضافه نمی‌شوند. فقط اگر هزینه فوق‌العاده
              است، «دریافت جداگانه» را انتخاب کنید.
            </FieldHint>
          </div>
          <Select
            id="expense-payment-source"
            name="billingTreatment"
            defaultValue="auto"
          >
            <option value="auto">از محل شارژ پایه (آب جداگانه)</option>
            <option value="separate">
              دریافت جداگانه از واحدها (فوق‌العاده)
            </option>
          </Select>
        </div>
      )}

      <Button type="submit" className="w-fit">
        {initial
          ? "ذخیره اصلاح"
          : mode === "independent"
            ? "ثبت هزینه مستقل"
            : "ثبت هزینه در دوره"}
      </Button>
    </ActionForm>
  );
}
