"use client";

import { useState } from "react";
import { Trash2 } from "lucide-react";
import { Select } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { FieldHint } from "@/components/ui/field-hint";
import { ActionButton, ActionForm, FormModal } from "./forms";
import { MoneyInput } from "./money-input";
import { tomanInputToRial } from "@/lib/format/money";
import {
  createCategory,
  updateCategoryAllocation,
} from "@/lib/actions/building";
import { setRecordDeleted } from "@/lib/actions/management";
import type { AllocationMethod, PayerRole } from "@/lib/billing/types";

const methodLabels: Record<AllocationMethod, string> = {
  per_person: "بر اساس نفرات",
  per_unit: "مساوی بین واحدها",
  per_area: "بر اساس متراژ",
  mixed_area_person: "ترکیبی (متراژ + نفرات)",
  weighted: "بر اساس ضریب طبقه / کاربری",
  fixed_per_unit: "مبلغ ثابت ماهانه هر واحد",
  excluded: "شخصی (خارج از شارژ)",
};

const roleLabels: Record<PayerRole, string> = {
  resident: "ساکن (هزینه جاری)",
  owner: "مالک (هزینه عمرانی / سرمایه‌ای)",
};

type CategoryItem = {
  id: string;
  name: string;
  allocationMethod: AllocationMethod;
  payerRole: PayerRole;
  includeEmptyUnits: boolean;
  fixedMonthlyAmount: number | null;
  inflationPercent: number | null;
};

function supportsEmptySetting(method: AllocationMethod) {
  return (
    method === "per_unit" ||
    method === "per_area" ||
    method === "mixed_area_person" ||
    method === "weighted" ||
    method === "fixed_per_unit"
  );
}

export function CreateCategoryModal() {
  const [method, setMethod] = useState<AllocationMethod>("per_unit");
  const [payerRole, setPayerRole] = useState<PayerRole>("resident");

  return (
    <FormModal
      title="دسته هزینه جدید"
      description="روش تقسیم و مسئول پرداخت هزینه را تعیین کنید."
    >
      <ActionForm
        className="form-grid"
        success="دسته هزینه جدید ساخته شد."
        action={async (f) => {
          await createCategory({
            name: String(f.get("name")),
            allocationMethod: method,
            payerRole,
            includeEmptyUnits: supportsEmptySetting(method)
              ? f.get("empty") === "on"
              : false,
            fixedMonthlyAmount:
              method === "fixed_per_unit"
                ? tomanInputToRial(f.get("fixedToman")) || undefined
                : undefined,
          });
        }}
      >
        <div className="form-field col-span-full">
          <label htmlFor="cat-name">نام دسته</label>
          <Input
            id="cat-name"
            name="name"
            placeholder="مثلاً تعمیر موتورخانه"
            required
          />
        </div>
        <div className="form-field">
          <label htmlFor="cat-method">روش تقسیم</label>
          <Select
            id="cat-method"
            name="method"
            value={method}
            onValueChange={(v) => setMethod(v as AllocationMethod)}
          >
            {(Object.entries(methodLabels) as [AllocationMethod, string][]).map(
              ([value, label]) => (
                <option value={value} key={value}>
                  {label}
                </option>
              ),
            )}
          </Select>
        </div>
        <div className="form-field">
          <label htmlFor="cat-role">مسئول پرداخت</label>
          <Select
            id="cat-role"
            name="payerRole"
            value={payerRole}
            onValueChange={(v) => setPayerRole(v as PayerRole)}
          >
            {(Object.entries(roleLabels) as [PayerRole, string][]).map(
              ([value, label]) => (
                <option value={value} key={value}>
                  {label}
                </option>
              ),
            )}
          </Select>
        </div>
        {method === "fixed_per_unit" && (
          <div className="form-field col-span-full">
            <label htmlFor="cat-fixed">مبلغ ثابت ماهانه هر واحد (تومان)</label>
            <MoneyInput id="cat-fixed" name="fixedToman" required />
          </div>
        )}
        {supportsEmptySetting(method) && (
          <label className="col-span-full flex items-center gap-2 text-xs">
            <input type="checkbox" name="empty" defaultChecked />
            واحدهای خالی هم سهم داشته باشند
          </label>
        )}
        <Button type="submit" className="w-fit">
          افزودن دسته
        </Button>
      </ActionForm>
    </FormModal>
  );
}

export function CategoryCard({ category: c }: { category: CategoryItem }) {
  const [method, setMethod] = useState<AllocationMethod>(c.allocationMethod);
  const [payerRole, setPayerRole] = useState<PayerRole>(
    c.payerRole ?? "resident",
  );

  return (
    <section className="panel p-5 sm:p-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-bold">{c.name}</h2>
        <div className="flex flex-wrap items-center gap-1.5">
          {payerRole === "owner" && (
            <span className="status status-warning">سهم مالک</span>
          )}
          <span
            className={`status ${method === "excluded" ? "status-neutral" : "status-success"}`}
          >
            {method === "excluded" ? "خارج از شارژ" : methodLabels[method]}
          </span>
        </div>
      </div>

      <ActionForm
        className="form-grid"
        success="قاعده دسته ذخیره شد."
        action={async (f) => {
          await updateCategoryAllocation(c.id, {
            name: String(f.get("name")),
            allocationMethod: method,
            payerRole,
            includeEmptyUnits: supportsEmptySetting(method)
              ? f.get("empty") === "on"
              : false,
            fixedMonthlyAmount:
              method === "fixed_per_unit"
                ? tomanInputToRial(f.get("fixedToman")) || null
                : null,
            inflationPercent: Number(f.get("inflation") || 0),
          });
        }}
      >
        <div className="form-field col-span-full">
          <label htmlFor={`name-${c.id}`}>نام دسته</label>
          <Input
            id={`name-${c.id}`}
            name="name"
            defaultValue={c.name}
            required
            maxLength={150}
          />
        </div>
        <div className="form-field">
          <label htmlFor={`method-${c.id}`}>روش تقسیم</label>
          <Select
            id={`method-${c.id}`}
            name="method"
            value={method}
            onValueChange={(v) => setMethod(v as AllocationMethod)}
          >
            {(Object.entries(methodLabels) as [AllocationMethod, string][]).map(
              ([value, label]) => (
                <option value={value} key={value}>
                  {label}
                </option>
              ),
            )}
          </Select>
        </div>
        <div className="form-field">
          <label htmlFor={`role-${c.id}`}>مسئول پرداخت</label>
          <Select
            id={`role-${c.id}`}
            name="payerRole"
            value={payerRole}
            onValueChange={(v) => setPayerRole(v as PayerRole)}
          >
            {(Object.entries(roleLabels) as [PayerRole, string][]).map(
              ([value, label]) => (
                <option value={value} key={value}>
                  {label}
                </option>
              ),
            )}
          </Select>
        </div>
        {method === "fixed_per_unit" && (
          <div className="form-field">
            <label htmlFor={`fixed-${c.id}`}>مبلغ ثابت هر واحد (تومان)</label>
            <MoneyInput
              id={`fixed-${c.id}`}
              name="fixedToman"
              defaultRial={c.fixedMonthlyAmount}
              required
            />
          </div>
        )}
        {method !== "excluded" && (
          <div className="form-field">
            <div className="flex items-center gap-1">
              <label htmlFor={`inflation-${c.id}`}>تعدیل پیشنهاد (٪)</label>
              <FieldHint label="درصد تعدیل">
                فقط روی برآورد هوشمند شارژ آینده اثر می‌گذارد و مبلغ قبوض واقعی
                را تغییر نمی‌دهد.
              </FieldHint>
            </div>
            <Input
              id={`inflation-${c.id}`}
              name="inflation"
              type="number"
              min={-100}
              max={1000}
              defaultValue={c.inflationPercent ?? 0}
            />
          </div>
        )}
        {supportsEmptySetting(method) && (
          <label className="col-span-full flex items-center gap-2 text-xs">
            <input
              type="checkbox"
              name="empty"
              defaultChecked={c.includeEmptyUnits}
            />
            واحدهای خالی در این دسته سهم دارند
          </label>
        )}
        <div className="col-span-full flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4">
          <Button variant="outline" type="submit" size="sm">
            ذخیره قاعده
          </Button>
          <ActionButton
            variant="ghost"
            size="sm"
            className="text-destructive hover:bg-destructive/10 hover:text-destructive"
            action={() => setRecordDeleted("category", c.id, true)}
            confirm="این دسته حذف شود؟ هزینه‌های قبلی حفظ می‌شوند و دسته از بخش سابقه قابل بازیابی است."
          >
            <Trash2 size={14} />
            حذف دسته
          </ActionButton>
        </div>
      </ActionForm>
    </section>
  );
}
