"use client";
import { useId } from "react";
import { Calculator, Pencil, Trash2 } from "lucide-react";
import { ActionButton, ActionForm, FormModal } from "./forms";
import { MoneyInput } from "./money-input";
import { Select } from "@/components/ui/select";
import { FieldHint } from "@/components/ui/field-hint";
import { Button } from "@/components/ui/button";
import {
  formatToman,
  tomanInputToRial,
  toPersianDigits as fa,
} from "@/lib/format/money";
import {
  saveManualMonthlyCharge,
  saveSmartChargeSettings,
} from "@/lib/actions/charge-plan";
import type { PeriodChargePlanning } from "@/lib/queries/charge-plan";

export function PeriodChargePlanningCards({
  periodId,
  plan,
  finalized = false,
}: {
  periodId: string;
  plan: PeriodChargePlanning;
  finalized?: boolean;
}) {
  const prefix = useId();
  return (
    <div className="space-y-4">
      <div className="grid items-stretch gap-4 lg:grid-cols-2">
        <section
          className="panel flex flex-col p-5 sm:p-6"
          aria-label="پیشنهاد شارژ پایه"
        >
          <div className="flex items-center gap-1.5">
            <Calculator size={18} className="text-primary" />
            <h2 className="text-sm font-semibold">پیشنهاد شارژ پایه</h2>
            <FieldHint title="نحوه محاسبه پیشنهاد" label="پیشنهاد شارژ">
              برآورد بودجه ماهانه بر اساس سوابق هزینه‌های مشترک با ۱۰٪ حاشیه
              نوسان است. آب و هزینه‌های فوق‌العاده جدا محاسبه می‌شوند. پیشنهاد
              به‌خودی‌خود بدهی ایجاد نمی‌کند.
            </FieldHint>
          </div>
          <p className="mt-4 text-2xl font-bold text-primary">
            {plan.complete
              ? formatToman(plan.suggestedMonthlyRial)
              : "داده کافی نیست"}
          </p>
          <p className="mt-1.5 text-xs text-muted-foreground">
            ماهانه هر واحد · {fa(String(plan.unitCount))} واحد
          </p>
          <div className="my-4 divide-y divide-border border-y border-border">
            {plan.breakdown.map((row) => (
              <div
                key={row.key}
                className="flex items-center justify-between gap-3 py-2.5 text-xs"
              >
                <span className="flex items-center gap-1.5">
                  {row.name}
                  <FieldHint label={row.name}>{fa(row.explanation)}</FieldHint>
                </span>
                <strong className="shrink-0 font-medium">
                  {formatToman(row.monthlyRial)}
                </strong>
              </div>
            ))}
            <div className="flex items-center justify-between gap-3 py-2.5 text-xs text-muted-foreground">
              <span>حاشیه نوسان ۱۰٪</span>
              <span>
                {formatToman(plan.withBufferRial - plan.monthlyBuildingRial)}
              </span>
            </div>
          </div>
          <div className="mt-auto flex flex-wrap gap-2">
            {plan.complete && (
              <ActionButton
                variant="outline"
                size="sm"
                action={() =>
                  saveManualMonthlyCharge(periodId, plan.suggestedMonthlyRial)
                }
                confirm={
                  finalized
                    ? "این دوره نهایی شده است. با تغییر مبلغ شارژ، دوره برای اصلاح باز و فیش‌ها دوباره محاسبه می‌شوند. ادامه می‌دهید؟"
                    : "مبلغ پیشنهادی به‌عنوان شارژ ماهانه این دوره ذخیره شود؟"
                }
                success="مبلغ پیشنهادی ذخیره شد."
              >
                استفاده از پیشنهاد
              </ActionButton>
            )}
            <FormModal
              title="برنامه نظافت"
              description="نرخ هر نوبت و فاصله معمول نظافت را برای برآورد بودجه تنظیم کنید."
              trigger={
                <Button variant="ghost" size="sm">
                  تنظیم نظافت
                </Button>
              }
            >
              <ActionForm
                className="space-y-4"
                success="برآورد نظافت به‌روز شد."
                action={async (f) =>
                  saveSmartChargeSettings(periodId, {
                    cleaningVisitRial: tomanInputToRial(f.get("visit")),
                    cleaningEveryDays: Number(f.get("days")),
                  })
                }
              >
                <div className="form-field">
                  <label htmlFor={`${prefix}-visit`}>
                    دستمزد هر نوبت (تومان)
                  </label>
                  <MoneyInput
                    id={`${prefix}-visit`}
                    name="visit"
                    defaultRial={plan.cleaningVisitRial ?? undefined}
                    required
                  />
                </div>
                <div className="form-field">
                  <label htmlFor={`${prefix}-days`}>فاصله بین نوبت‌ها</label>
                  <Select
                    id={`${prefix}-days`}
                    name="days"
                    defaultValue={String(plan.cleaningEveryDays)}
                  >
                    {[7, 14, 21, 30, 45, 60, 90].map((n) => (
                      <option key={n} value={n}>
                        هر {fa(String(n))} روز
                      </option>
                    ))}
                  </Select>
                </div>
                <Button type="submit">ذخیره</Button>
              </ActionForm>
            </FormModal>
          </div>
        </section>

        <section
          className="panel flex flex-col p-5 sm:p-6"
          aria-label="شارژ این دوره"
        >
          <div className="flex items-center gap-1.5">
            <h2 className="text-sm font-semibold">شارژ ثابت این دوره</h2>
            <FieldHint title="مدل شارژ ثابت یا تقسیم مستقیم" label="شارژ پایه">
              با تعیین شارژ ثابت، هزینه‌های مشترک (برق، نظافت، آسانسور) از محل
              صندوق تأمین می‌شوند و دوباره روی فیش نمی‌آیند؛ فقط آب و هزینه‌های
              «دریافت جداگانه» اضافه می‌شوند. اگر شارژ ثابت حذف شود، هر هزینه
              مستقیماً بین واحدها تقسیم می‌شود.
            </FieldHint>
          </div>
          <p className="mt-4 text-2xl font-bold">
            {plan.manualMonthlyRial == null
              ? "تقسیم مستقیم هزینه‌ها"
              : formatToman(plan.manualMonthlyRial)}
          </p>
          <p className="mt-1.5 text-xs text-muted-foreground">
            {plan.manualMonthlyRial == null
              ? "هر هزینه ثبت‌شده مستقیماً بین واحدها سرشکن می‌شود"
              : "ماهانه برای هر واحد · مبلغ انتخابی مدیر"}
          </p>
          {plan.periodMonths > 1 && plan.manualMonthlyRial != null && (
            <div className="my-4 rounded-xl bg-muted/50 px-4 py-3 text-xs">
              شارژ هر واحد در دوره {fa(String(plan.periodMonths))}ماهه:{" "}
              <strong>
                {formatToman(plan.manualMonthlyRial * plan.periodMonths)}
              </strong>
            </div>
          )}
          <div className="mt-auto flex flex-wrap gap-2 pt-4">
            <FormModal
              title="تعیین شارژ ماهانه"
              description={
                finalized
                  ? "هشدار: این دوره نهایی شده است. تغییر شارژ دوره را به پیش‌نویس برمی‌گرداند."
                  : "با تعیین شارژ ماهانه، هزینه‌های مشترک از صندوق تأمین می‌شوند."
              }
              trigger={
                <Button variant="outline" size="sm">
                  <Pencil size={15} />
                  {plan.manualMonthlyRial == null
                    ? "تعیین شارژ ثابت"
                    : "ویرایش مبلغ"}
                </Button>
              }
            >
              <ActionForm
                className="space-y-4"
                action={async (f) =>
                  saveManualMonthlyCharge(
                    periodId,
                    tomanInputToRial(f.get("manualToman")),
                  )
                }
                success="شارژ دوره ذخیره شد."
              >
                <div className="form-field">
                  <label htmlFor={`${prefix}-manual`}>
                    شارژ ماهانه هر واحد (تومان)
                  </label>
                  <MoneyInput
                    id={`${prefix}-manual`}
                    name="manualToman"
                    defaultRial={plan.manualMonthlyRial ?? undefined}
                    required
                  />
                </div>
                {finalized && (
                  <label className="flex items-start gap-2 text-xs leading-6 text-amber-800">
                    <input className="mt-1.5" type="checkbox" required />
                    بازشدن دوره نهایی‌شده و محاسبه دوباره فیش‌ها را تأیید می‌کنم.
                  </label>
                )}
                <Button type="submit">ذخیره مبلغ</Button>
              </ActionForm>
            </FormModal>
            {plan.manualMonthlyRial != null && (
              <ActionButton
                variant="ghost"
                size="sm"
                className="text-destructive hover:text-destructive"
                action={() => saveManualMonthlyCharge(periodId, null)}
                confirm={
                  finalized
                    ? "با حذف شارژ ثابت، دوره به پیش‌نویس برمی‌گردد و هزینه‌ها مستقیم بین واحدها تقسیم می‌شوند. ادامه می‌دهید؟"
                    : "شارژ ثابت حذف شود و دوره به حالت تقسیم مستقیم هزینه‌ها برگردد؟"
                }
                success="شارژ ثابت حذف شد."
              >
                <Trash2 size={14} />
                حذف شارژ ثابت
              </ActionButton>
            )}
          </div>
        </section>
      </div>

      {plan.fund && (
        <section className="panel p-5 sm:p-6" aria-label="بودجه دوره">
          <div className="mb-4 flex items-center gap-1.5">
            <h2 className="text-sm font-semibold">تراز بودجه دوره</h2>
            <FieldHint title="تفاوت بودجه و صندوق" label="بودجه دوره">
              این اعداد مقایسه شارژ تعیین‌شده با هزینه‌های مشترک همین دوره است و
              با موجودی نقدی بانک فرق دارد. مانده بودجه متعلق به صندوق ساختمان
              است.
            </FieldHint>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <p className="text-xs text-muted-foreground">جمع شارژ پایه</p>
              <p className="mt-2 font-semibold">
                {formatToman(plan.chargeTotalRial)}
              </p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">
                هزینه‌های از محل شارژ
              </p>
              <p className="mt-2 font-semibold">
                {formatToman(plan.coveredRial)}
              </p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">
                {plan.budgetRemainingRial < 0 ? "کسری بودجه" : "مانده بودجه"}
              </p>
              <p
                className={`mt-2 font-semibold ${plan.budgetRemainingRial < 0 ? "text-destructive" : "text-primary"}`}
              >
                {formatToman(Math.abs(plan.budgetRemainingRial))}
              </p>
            </div>
          </div>
          <p className="mt-4 border-t border-border pt-3 text-xs text-muted-foreground">
            جمع قابل مطالبه (شارژ + آب و هزینه‌های جداگانه):{" "}
            <strong className="text-foreground">
              {formatToman(plan.payableRial)}
            </strong>
          </p>
        </section>
      )}
    </div>
  );
}
