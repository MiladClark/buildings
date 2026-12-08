"use client";
import { RowActions } from "@/components/ui/row-actions";
import Link from "next/link";
import { Undo2 } from "lucide-react";
import { DataGrid } from "./data-grid";
import { FormModal } from "./forms";
import { Button } from "@/components/ui/button";
import { FieldHint } from "@/components/ui/field-hint";
import { setRecordDeleted } from "@/lib/actions/management";
import type { RecoverableEntity } from "@/lib/billing/corrections";
import { formatJalaliDate } from "@/lib/format/jalali";
import { formatToman } from "@/lib/format/money";

const names: Record<string, string> = {
  payment: "واریز",
  period: "دوره مالی",
  expense: "هزینه",
  unit: "واحد",
  category: "دسته هزینه",
  maintenance: "تعمیر و درخواست",
  membership: "حساب ساکن",
  profile: "حساب کاربری",
  request: "اعلام واریز",
  settings: "تنظیمات",
  charge_plan: "برنامه‌ریزی شارژ",
  standalone_expense: "هزینه مستقل",
  disbursement: "پرداخت از صندوق",
  refund: "بازپرداخت بستانکاری",
};
const actions: Record<string, string> = {
  role: "تغییر نقش",
  password: "تغییر رمز",
  merge: "یکپارچه‌سازی",
  release: "برگشت به بستانکاری",
  settle: "تخصیص اعتبار",
  edit: "ویرایش",
  delete: "حذف / ابطال",
  restore: "بازیابی",
  reopen: "بازکردن دوره",
  archive: "بایگانی",
  unarchive: "خروج از بایگانی",
  status: "تغییر وضعیت",
  unlink: "قطع اتصال",
  create: "ثبت",
  include: "انتقال به دوره",
  detach: "خروج از دوره",
  cancel: "لغو",
};
const labels: Record<string, string> = {
  title: "عنوان",
  label: "واحد",
  name: "نام",
  phone: "شماره تلفن",
  role: "نقش حساب",
  payerRole: "مسئول پرداخت",
  amountRial: "مبلغ",
  openingBalanceRial: "موجودی اولیه صندوق",
  payee: "گیرنده وجه",
  finalPayment: "تسویه نهایی",
  reference: "شماره پیگیری",
  cancellationReason: "دلیل لغو",
  note: "شرح",
  description: "شرح",
  status: "وضعیت",
  priority: "اولویت",
  scheduledAt: "تاریخ رسیدگی",
  paidAt: "تاریخ واریز",
  startDate: "شروع دوره",
  endDate: "پایان دوره",
  dueDate: "سررسید",
  occupantCount: "نفرات",
  areaSqm: "متراژ",
  temporarilyAbsent: "غیبت موقت",
  ownerName: "مالک",
  tenantName: "مستأجر",
  floor: "طبقه",
  method: "روش پرداخت",
  allocationMethod: "روش تقسیم",
  fixedMonthlyAmount: "مبلغ ثابت",
  manualMonthlyRial: "شارژ ثابت ماهانه",
  monthlyReserveRial: "ذخیره ماهانه",
  bufferPercent: "حاشیه نوسان (٪)",
  roundToRial: "گام گرد کردن",
  inflationPercent: "تعدیل (٪)",
  includeEmptyUnits: "سهم واحد خالی",
  fundIncludeEmpty: "شارژ پایه واحد خالی",
  active: "فعال",
  deletedAt: "حذف‌شده",
};
const values: Record<string, string> = {
  manager: "مدیر ساختمان",
  resident: "ساکن",
  owner: "مالک",
  open: "در انتظار رسیدگی",
  in_progress: "در حال رسیدگی",
  resolved: "انجام‌شده",
  draft: "پیش‌نویس",
  finalized: "نهایی‌شده",
  archived: "بایگانی",
  urgent: "فوری",
  normal: "عادی",
  occupied: "دارای مستأجر",
  owner_occupied: "مالک‌نشین",
  empty: "خالی",
  per_person: "بر اساس نفرات",
  per_unit: "مساوی بین واحدها",
  per_area: "بر اساس متراژ",
  fixed_per_unit: "ثابت هر واحد",
  excluded: "خارج از شارژ",
  cash: "نقدی",
  bank_transfer: "بانکی",
  other: "سایر",
};
function snapshot(json: string | null) {
  if (!json) return null;
  try {
    return JSON.parse(json) as Record<string, unknown>;
  } catch {
    return null;
  }
}
function readable(key: string, value: unknown): string {
  if (value === null || value === undefined || value === "") return "—";
  if (
    [
      "amountRial",
      "openingBalanceRial",
      "fixedMonthlyAmount",
      "manualMonthlyRial",
      "monthlyReserveRial",
      "roundToRial",
    ].includes(key) &&
    typeof value === "number"
  )
    return formatToman(value);
  if (typeof value === "boolean") return value ? "بله" : "خیر";
  if (key.endsWith("At") || key.endsWith("Date"))
    return formatJalaliDate(new Date(String(value)));
  return values[String(value)] ?? String(value);
}

export function ManagementHistory({
  trash,
  events,
}: {
  trash: {
    id: string;
    type: RecoverableEntity;
    label: string;
    date: string;
    detail: string;
  }[];
  events: {
    id: string;
    entityType: string;
    entityId: string;
    action: string;
    label: string;
    beforeJson: string | null;
    afterJson: string | null;
    date: string;
  }[];
}) {
  return (
    <div className="space-y-6">
      <div className="page-heading">
        <div>
          <div className="flex items-center gap-1.5">
            <h1>سابقه و بازیابی</h1>
            <FieldHint label="بازیابی اطلاعات">
              حذف‌ها دائمی نیستند. بازیابی واریز، آن را دوباره فعال می‌کند و
              دوره حذف‌شده به‌صورت پیش‌نویس بازمی‌گردد.
            </FieldHint>
          </div>
          <p>موارد حذف‌شده قابل بازیابی و تاریخچه تغییرات مدیر</p>
        </div>
      </div>

      <section className="panel">
        <div className="panel-head">
          <div>
            <h2 className="panel-title">موارد قابل بازیابی</h2>
            <p className="panel-subtitle">بازگردانی رکوردهای حذف‌شده</p>
          </div>
          <Undo2 size={20} className="text-primary" />
        </div>
        <DataGrid
          data={trash.map((r) => ({
            ...r,
            kind: names[r.type] ?? r.type,
            dateLabel: r.date ? formatJalaliDate(new Date(r.date)) : "—",
          }))}
          getRowId={(r) => `${r.type}-${r.id}`}
          filename="management-trash"
          searchPlaceholder="جست‌وجوی موارد حذف‌شده..."
          columns={[
            { key: "label", label: "عنوان" },
            { key: "kind", label: "بخش" },
            { key: "dateLabel", label: "تاریخ حذف" },
          ]}
          emptyTitle="مورد حذف‌شده‌ای نیست"
          emptyDescription="رکوردهای حذف‌شده برای بازیابی اینجا قرار می‌گیرند."
          renderAction={(r) => (
            <RowActions
              items={[
                {
                  label: "بازیابی",
                  action: () => setRecordDeleted(r.type, r.id, false),
                  confirm: `«${r.label}» بازیابی شود؟ ${r.detail}`,
                  success: "مورد بازیابی و محاسبات به‌روز شد.",
                },
              ]}
            />
          )}
        />
      </section>

      <section className="panel">
        <div className="panel-head">
          <div>
            <h2 className="panel-title">دفتر تغییرات مدیر</h2>
            <p className="panel-subtitle">سابقه ویرایش‌ها و عملیات مالی</p>
          </div>
        </div>
        <DataGrid
          data={events.map((r) => ({
            ...r,
            kind: names[r.entityType] ?? r.entityType,
            operation: actions[r.action] ?? r.action,
            dateLabel: `${formatJalaliDate(new Date(r.date))} · ${new Date(r.date).toLocaleTimeString("fa-IR", { hour: "2-digit", minute: "2-digit" })}`,
          }))}
          getRowId={(r) => r.id}
          filename="management-events"
          searchPlaceholder="جست‌وجوی تغییرات..."
          columns={[
            { key: "label", label: "عنوان" },
            { key: "kind", label: "بخش" },
            { key: "operation", label: "عملیات" },
            { key: "dateLabel", label: "زمان" },
          ]}
          emptyTitle="هنوز تغییری ثبت نشده"
          emptyDescription="عملیات ویرایش، ثبت و بازیابی اینجا ثبت می‌شوند."
          renderAction={(r) => {
            const before = snapshot(r.beforeJson),
              after = snapshot(r.afterJson);
            const keys = Object.keys(labels).filter(
              (key) => (before && key in before) || (after && key in after),
            );
            const revokedInvoices = Array.isArray(before?.invoices)
              ? before.invoices
              : [];
            return (
              <RowActions
                items={[
                  {
                    label: "جزئیات",
                    dialog: (
                      <FormModal
                        title={r.label}
                        description={`${r.kind} · ${r.operation} · ${r.dateLabel}`}
                        trigger={
                          <Button variant="ghost" size="sm">
                            جزئیات
                          </Button>
                        }
                      >
                        {keys.length > 0 && (
                          <div className="overflow-x-auto">
                            <table className="w-full text-right text-xs">
                              <thead>
                                <tr className="border-b border-border text-muted-foreground">
                                  <th className="p-2.5">فیلد</th>
                                  <th className="p-2.5">قبل</th>
                                  <th className="p-2.5">بعد</th>
                                </tr>
                              </thead>
                              <tbody>
                                {keys.map((key) => (
                                  <tr
                                    className="border-b border-border"
                                    key={key}
                                  >
                                    <td className="p-2.5">{labels[key]}</td>
                                    <td className="p-2.5 break-words">
                                      {readable(key, before?.[key])}
                                    </td>
                                    <td className="p-2.5 break-words">
                                      {after && key in after
                                        ? readable(key, after[key])
                                        : "—"}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}
                        {revokedInvoices.length > 0 && (
                          <p className="rounded-xl bg-muted p-3.5 text-xs leading-6">
                            نسخه قبلی{" "}
                            {revokedInvoices.length.toLocaleString("fa-IR")} فیش
                            در سابقه محفوظ است.
                          </p>
                        )}
                        {r.entityType === "period" && (
                          <Link
                            className="mt-4 inline-block text-xs font-medium text-primary hover:underline"
                            href="/manager/periods"
                          >
                            مدیریت دوره‌های مالی
                          </Link>
                        )}
                      </FormModal>
                    ),
                  },
                ]}
              />
            );
          }}
        />
      </section>
    </div>
  );
}
