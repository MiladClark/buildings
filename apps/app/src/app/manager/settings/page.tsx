import { ActionForm } from "@/components/finance/forms";
import { BuildingResetPanel } from "@/components/finance/building-reset-panel";
import { OpeningBalancesForm } from "@/components/finance/opening-balances-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FieldHint } from "@/components/ui/field-hint";
import { updateBuildingSettings } from "@/lib/actions/building";
import { getBuildingForUser } from "@/lib/queries/dashboard";
import { getFinanceData } from "@/lib/queries/finance";
import { invoiceRecipient } from "@/lib/export/invoice-recipient";
import { requireManager } from "@/lib/session";
import {
  Bell,
  ChevronLeft,
  SlidersHorizontal,
  Undo2,
  Users,
} from "lucide-react";
import Link from "next/link";

const sections = [
  {
    href: "/manager/categories",
    title: "قواعد تقسیم هزینه",
    text: "نفرات، مساوی، متراژ و تفکیک مالک/ساکن",
    icon: SlidersHorizontal,
  },
  {
    href: "/manager/residents",
    title: "حساب‌ها و دسترسی‌ها",
    text: "ساخت حساب ساکنان و مدیریت دسترسی",
    icon: Users,
  },
  {
    href: "/manager/notifications",
    title: "اعلان‌ها و یادآوری",
    text: "تنظیم یادآوری سررسید و پیامک",
    icon: Bell,
  },
  {
    href: "/manager/history",
    title: "سابقه و بازیابی",
    text: "دفتر تغییرات و بازگردانی موارد حذف‌شده",
    icon: Undo2,
  },
  {
    href: "/manager/account",
    title: "حساب کاربری من",
    text: "شماره تماس، ایمیل و تغییر رمز",
    icon: Users,
  },
];

export default async function SettingsPage() {
  const { session } = await requireManager();
  const ctx = await getBuildingForUser(session.user.id);
  if (!ctx) return null;
  const b = ctx.building;
  const finance = await getFinanceData(b.id);
  const openingPeriod = finance.periods.find(
    (p) => p.isOpening && !p.deletedAt,
  );
  const openingUnits = finance.units
    .filter((u) => !u.deletedAt)
    .map((u) => {
      const debt = openingPeriod
        ? (finance.invoices.find(
            (i) =>
              i.invoice.periodId === openingPeriod.id &&
              i.invoice.unitId === u.id,
          )?.invoice.subtotalRial ?? 0)
        : 0;
      const credit = finance.payments
        .filter(
          (p) =>
            p.payment.unitId === u.id && p.payment.kind === "opening_credit",
        )
        .reduce((s, p) => s + p.payment.amountRial, 0);
      return {
        id: u.id,
        label: u.label,
        name: invoiceRecipient(u).name || "نام ثبت نشده",
        initialBalanceRial: debt > 0 ? debt : credit > 0 ? -credit : 0,
      };
    });

  async function save(f: FormData) {
    "use server";
    await updateBuildingSettings({
      name: String(f.get("name")),
      address: String(f.get("address") || ""),
      bankAccount: String(f.get("bankAccount") || ""),
      bankSheba: String(f.get("bankSheba") || ""),
      paymentDueDay: Number(f.get("paymentDueDay")),
      perUnitIncludeEmpty: f.get("perUnitIncludeEmpty") === "on",
      fundIncludeEmpty: f.get("fundIncludeEmpty") === "on",
      googleSignInEnabled: f.get("googleSignInEnabled") === "on",
    });
  }

  return (
    <div className="space-y-6">
      <div className="page-heading">
        <div>
          <h1>تنظیمات ساختمان</h1>
          <p>مشخصات ساختمان، حساب دریافت، قواعد پایه و موجودی اولیه</p>
        </div>
      </div>

      <section
        aria-label="بخش‌های تنظیمات"
        className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5"
      >
        {sections.map((section) => (
          <Link
            key={section.href}
            href={section.href}
            className="panel group flex items-start gap-3 p-4 transition-colors hover:border-primary"
          >
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-secondary text-primary">
              <section.icon size={17} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex items-center justify-between gap-2 text-xs font-semibold">
                {section.title}
                <ChevronLeft
                  size={15}
                  className="shrink-0 text-muted-foreground transition-transform group-hover:-translate-x-0.5"
                />
              </span>
              <span className="mt-1 block text-[11px] leading-5 text-muted-foreground">
                {section.text}
              </span>
            </span>
          </Link>
        ))}
      </section>

      <ActionForm
        key={JSON.stringify([
          b.id,
          b.address,
          b.bankAccount,
          b.bankSheba,
          b.paymentDueDay,
          b.fundIncludeEmpty,
          b.perUnitIncludeEmpty,
        ])}
        action={save}
        className="grid items-start gap-6 xl:grid-cols-[1.4fr_1fr]"
      >
        <div className="space-y-6">
          <section className="panel p-6">
            <h2 className="mb-5 panel-title">مشخصات ساختمان</h2>
            <div className="form-grid">
              <div className="form-field col-span-full">
                <label htmlFor="b-name">نام ساختمان</label>
                <Input id="b-name" name="name" defaultValue={b.name} required />
              </div>
              <div className="form-field col-span-full">
                <label htmlFor="b-address">آدرس</label>
                <Input
                  id="b-address"
                  name="address"
                  defaultValue={b.address ?? ""}
                />
              </div>
            </div>
          </section>

          <section className="panel p-6">
            <div className="mb-5 flex items-center gap-1.5">
              <h2 className="panel-title">حساب دریافت شارژ</h2>
              <FieldHint label="حساب بانکی ساختمان">
                این شماره کارت و شبا روی فیش PDF و پنل ساکنان نمایش داده می‌شود.
              </FieldHint>
            </div>
            <div className="form-grid">
              <div className="form-field col-span-full">
                <label htmlFor="b-account">شماره حساب یا کارت</label>
                <Input
                  id="b-account"
                  name="bankAccount"
                  dir="ltr"
                  defaultValue={b.bankAccount ?? ""}
                />
              </div>
              <div className="form-field col-span-full">
                <label htmlFor="b-sheba">شماره شبا</label>
                <Input
                  id="b-sheba"
                  name="bankSheba"
                  dir="ltr"
                  defaultValue={b.bankSheba ?? ""}
                  placeholder="IR"
                />
              </div>
            </div>
          </section>
        </div>

        <section className="panel p-6">
          <h2 className="mb-5 panel-title">قواعد عمومی</h2>
          <div className="form-field">
            <div className="flex items-center gap-1">
              <label htmlFor="b-due">روز سررسید (ماه بعد)</label>
              <FieldHint label="روز سررسید">
                مثلاً عدد ۱۰ یعنی سررسید دوره مهر، دهم آبان است. دوره‌های قبلی
                تغییر نمی‌کنند.
              </FieldHint>
            </div>
            <Input
              id="b-due"
              name="paymentDueDay"
              type="number"
              min={1}
              max={28}
              defaultValue={b.paymentDueDay}
              required
            />
          </div>

          <div className="my-5 space-y-4 border-t border-border pt-5 text-xs">
            <div className="flex items-start justify-between gap-2">
              <label className="flex cursor-pointer items-center gap-2.5">
                <input
                  type="checkbox"
                  name="fundIncludeEmpty"
                  defaultChecked={b.fundIncludeEmpty ?? true}
                />
                <span>واحد خالی در شارژ پایه ماهانه سهم داشته باشد</span>
              </label>
              <FieldHint label="شارژ پایه واحد خالی">
                در دوره‌های دارای شارژ ثابت، اگر این گزینه خاموش باشد واحدهای
                خالی شارژ پایه ماهانه پرداخت نمی‌کنند.
              </FieldHint>
            </div>

            <div className="flex items-start justify-between gap-2">
              <label className="flex cursor-pointer items-center gap-2.5">
                <input
                  type="checkbox"
                  name="perUnitIncludeEmpty"
                  defaultChecked={b.perUnitIncludeEmpty}
                />
                <span>واحد خالی در تمام هزینه‌های واحدمحور سهم داشته باشد</span>
              </label>
              <FieldHint label="هزینه واحدمحور واحد خالی">
                با خاموش‌بودن این گزینه، تنظیم اختصاصی هر دسته تعیین‌کننده است.
                آب همیشه فقط بر اساس نفرات حاضر است.
              </FieldHint>
            </div>

            <div className="flex items-start justify-between gap-2">
              <label className="flex cursor-pointer items-center gap-2.5">
                <input
                  type="checkbox"
                  name="googleSignInEnabled"
                  defaultChecked={b.googleSignInEnabled}
                />
                <span>ورود با حساب گوگل فعال باشد</span>
              </label>
              <FieldHint label="ورود گوگل">
                با غیرفعال‌کردن آن، فقط ورود با شماره موبایل و رمز عبور در دسترس
                خواهد بود.
              </FieldHint>
            </div>
          </div>

          <Button type="submit" className="w-full">
            ذخیره تنظیمات
          </Button>
        </section>
      </ActionForm>

      <OpeningBalancesForm
        key={JSON.stringify([b.id, b.openingBalanceRial, openingUnits])}
        openingBalanceRial={b.openingBalanceRial ?? 0}
        units={openingUnits}
      />
      <BuildingResetPanel key={b.id} buildingId={b.id} name={b.name} />
    </div>
  );
}
