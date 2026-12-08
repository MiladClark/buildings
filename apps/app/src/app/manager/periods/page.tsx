import Link from "next/link";
import { PeriodActions } from "@/components/finance/period-actions";
import { Receipt } from "lucide-react";
import { FormModal, EmptyState } from "@/components/finance/forms";
import { PeriodCreateForm } from "@/components/finance/period-create-form";
import { FieldHint } from "@/components/ui/field-hint";

import { getBuildingForUser, listPeriods } from "@/lib/queries/dashboard";
import { requireManager } from "@/lib/session";
import { formatJalaliDate } from "@/lib/format/jalali";

export default async function PeriodsPage({
  searchParams,
}: {
  searchParams: Promise<{ new?: string }>;
}) {
  const { member, session } = await requireManager();
  const periods = await listPeriods(member.buildingId);
  const context = await getBuildingForUser(session.user.id);
  const query = await searchParams;

  return (
    <div className="space-y-6">
      <div className="page-heading">
        <div>
          <div className="flex items-center gap-1.5">
            <h1>شارژ و دوره‌های مالی</h1>
            <FieldHint title="صدور فاکتور پیش از نهایی‌سازی" label="راهنمای دوره‌ها">
              در حالت پیش‌نویس هم می‌توانید فاکتور PDF، تصویر و اکسل هر واحد را
              تولید و ارسال کنید. نهایی‌سازی فقط مبالغ دوره را برای بایگانی رسمی
              قفل می‌کند.
            </FieldHint>
          </div>
          <p>ایجاد دوره، ثبت هزینه‌ها، پیش‌فاکتور فوری و صدور فیش رسمی</p>
        </div>
        <FormModal
          title="ایجاد دوره شارژ"
          initialOpen={query.new === "1"}
          description="بازه زمانی و سررسید پرداخت دوره را مشخص کنید."
        >
          <PeriodCreateForm defaultDueDay={context?.building.paymentDueDay} />
        </FormModal>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        {[
          { step: "مرحله ۱", title: "ایجاد دوره و ثبت هزینه‌ها" },
          { step: "مرحله ۲", title: "دانلود پیش‌فاکتور PDF و تصویر" },
          { step: "مرحله ۳", title: "نهایی‌سازی و ثبت رسمی دوره" },
        ].map((item) => (
          <div key={item.step} className="panel p-4 sm:p-5">
            <p className="text-[11px] font-medium text-primary">{item.step}</p>
            <p className="mt-1.5 text-sm font-semibold">{item.title}</p>
          </div>
        ))}
      </div>

      <section className="panel">
        <div className="panel-head">
          <h2 className="panel-title">دوره‌های مالی ساختمان</h2>
          <Receipt size={19} className="text-muted-foreground" />
        </div>
        {!periods.length ? (
          <EmptyState
            title="اولین دوره را ایجاد کنید"
            description="بعد از ساخت دوره، هزینه‌ها یا شارژ ثابت را وارد کنید تا فاکتور واحدها آماده شود."
          />
        ) : (
          <div className="divide-y divide-border">
            {periods.map((p) => (
              <div
                key={p.id}
                className="flex flex-wrap items-center gap-4 px-5 py-4 transition-colors hover:bg-muted/40 sm:px-6"
              >
                <Link
                  href={`/manager/periods/${p.id}`}
                  aria-label={`مشاهده ${p.title}`}
                  className="flex size-10 items-center justify-center rounded-xl bg-secondary text-primary"
                >
                  <Receipt size={20} strokeWidth={1.75} />
                </Link>
                <Link
                  href={`/manager/periods/${p.id}`}
                  className="min-w-0 flex-1"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-semibold">{p.title}</p>
                    {p.isOpening && (
                      <span className="status status-neutral">مانده اولیه</span>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {formatJalaliDate(p.startDate)} تا{" "}
                    {formatJalaliDate(p.endDate)}
                  </p>
                </Link>
                <div className="hidden text-xs text-muted-foreground sm:block">
                  سررسید{" "}
                  {p.dueDate ? formatJalaliDate(p.dueDate) : "تعیین نشده"}
                </div>
                <span
                  className={`status ${p.status === "draft" ? "status-warning" : "status-success"}`}
                >
                  {p.status === "draft"
                    ? "پیش‌نویس"
                    : p.status === "finalized"
                      ? "نهایی‌شده"
                      : "بایگانی"}
                </span>
                <PeriodActions
                  period={{
                    ...p,
                    startDate: p.startDate.toISOString(),
                    endDate: p.endDate.toISOString(),
                    dueDate: p.dueDate?.toISOString() ?? null,
                  }}
                />
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
