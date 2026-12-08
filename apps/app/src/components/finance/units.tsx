"use client";
import { RowActions } from "@/components/ui/row-actions";
import { Select } from "@/components/ui/select";
import { FieldHint } from "@/components/ui/field-hint";

import { useState } from "react";
import { Building2, Pencil, Users, House } from "lucide-react";
import { DataGrid } from "@/components/finance/data-grid";
import { ActionForm, FormModal } from "@/components/finance/forms";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { upsertUnit, deleteUnit } from "@/lib/actions/building";
import { toPersianDigits as fa } from "@/lib/format/money";
import type { unit } from "@/lib/db/schema";
import { effectiveOccupants } from "@/lib/billing/occupancy";

type Unit = typeof unit.$inferSelect;

function UnitForm({ value }: { value?: Unit }) {
  const [status, setStatus] = useState<Unit["status"]>(
    value?.status ?? "occupied",
  );
  const [absent, setAbsent] = useState(
    value?.status === "empty" ? false : (value?.temporarilyAbsent ?? false),
  );
  const [occupantCount, setOccupantCount] = useState<string>(
    String(value?.status === "empty" ? 0 : Math.max(1, value?.occupantCount ?? 1)),
  );
  const [usageType, setUsageType] = useState<
    "residential" | "commercial" | "office" | "penthouse"
  >((value?.usageType as "residential" | "commercial" | "office" | "penthouse") ?? "residential");
  const [showAdvanced, setShowAdvanced] = useState(
    Boolean(
      value?.blockName ||
        (value?.chargeWeight && value.chargeWeight !== 100) ||
        value?.parkingSpot ||
        value?.plateNumbers ||
        (value?.usageType && value.usageType !== "residential"),
    ),
  );
  const isEmpty = status === "empty";

  return (
    <ActionForm
      action={async (f) => {
        const areaRaw = String(f.get("areaSqm") || "").trim();
        const weightRaw = String(f.get("chargeWeight") || "").trim();
        await upsertUnit({
          id: value?.id,
          label: String(f.get("label")),
          floor: f.get("floor") ? Number(f.get("floor")) : undefined,
          status,
          occupantCount: isEmpty ? 0 : Number(occupantCount || 0),
          temporarilyAbsent: isEmpty ? false : absent,
          areaSqm: areaRaw ? Number(areaRaw) : null,
          ownerName: String(f.get("ownerName") || ""),
          tenantName: isEmpty ? "" : String(f.get("tenantName") || ""),
          blockName: String(f.get("blockName") || "").trim() || null,
          usageType,
          chargeWeight: weightRaw ? Math.round(Number(weightRaw) * 100) : 100,
          parkingSpot: String(f.get("parkingSpot") || "").trim() || null,
          plateNumbers: String(f.get("plateNumbers") || "").trim() || null,
        });
      }}
      className="form-grid"
    >
      <div className="form-field">
        <label htmlFor={`label-${value?.id}`}>شماره یا نام واحد</label>
        <Input
          id={`label-${value?.id}`}
          name="label"
          defaultValue={value?.label}
          placeholder="مثلاً ۴"
          required
          maxLength={50}
        />
      </div>
      <div className="form-field">
        <label htmlFor={`floor-${value?.id}`}>طبقه</label>
        <Input
          id={`floor-${value?.id}`}
          name="floor"
          type="number"
          defaultValue={value?.floor ?? 1}
          min={-10}
          max={200}
        />
      </div>
      <div className="form-field">
        <label htmlFor={`status-${value?.id}`}>وضعیت سکونت</label>
        <Select
          id={`status-${value?.id}`}
          name="status"
          value={status}
          onValueChange={(next) => {
            const nextStatus = next as Unit["status"];
            setStatus(nextStatus);
            if (nextStatus === "empty") setAbsent(false);
          }}
        >
          <option value="occupied">دارای مستأجر</option>
          <option value="owner_occupied">مالک‌نشین</option>
          <option value="empty">خالی</option>
        </Select>
      </div>
      <div className="form-field">
        <label htmlFor={`count-${value?.id}`}>تعداد نفرات</label>
        <Input
          id={`count-${value?.id}`}
          name="occupantCount"
          type="number"
          min={isEmpty ? 0 : 1}
          max={100}
          disabled={isEmpty}
          value={isEmpty ? "0" : occupantCount}
          onChange={(e) => setOccupantCount(e.target.value)}
          required={!isEmpty}
        />
      </div>
      <div className="form-field">
        <div className="flex items-center gap-1">
          <label htmlFor={`area-${value?.id}`}>متراژ (متر مربع)</label>
          <FieldHint label="متراژ واحد">
            اختیاری؛ فقط زمانی لازم است که دسته‌ای با روش «بر اساس متراژ» تعریف
            کنید.
          </FieldHint>
        </div>
        <Input
          id={`area-${value?.id}`}
          name="areaSqm"
          type="number"
          min={1}
          max={100000}
          defaultValue={value?.areaSqm ?? ""}
          placeholder="مثلاً ۱۱۰"
        />
      </div>
      <div className="form-field">
        <label htmlFor={`owner-${value?.id}`}>نام مالک</label>
        <Input
          id={`owner-${value?.id}`}
          name="ownerName"
          defaultValue={value?.ownerName ?? ""}
        />
      </div>
      {!isEmpty && (
        <div className="form-field col-span-full">
          <label htmlFor={`tenant-${value?.id}`}>نام مستأجر</label>
          <Input
            id={`tenant-${value?.id}`}
            name="tenantName"
            defaultValue={value?.tenantName ?? ""}
            placeholder={
              status === "owner_occupied" ? "اختیاری (مالک ساکن است)" : ""
            }
          />
        </div>
      )}
      {!isEmpty && (
        <div className="col-span-full rounded-xl border border-border bg-secondary/40 p-3.5">
          <div className="flex items-center justify-between gap-2">
            <label
              className="flex cursor-pointer items-center gap-2.5 text-xs font-medium"
              htmlFor={`absent-${value?.id}`}
            >
              <input
                id={`absent-${value?.id}`}
                name="temporarilyAbsent"
                type="checkbox"
                checked={absent}
                onChange={(e) => setAbsent(e.target.checked)}
                className="size-4 shrink-0 accent-[var(--primary)]"
              />
              غیبت موقت ساکنان
            </label>
            <FieldHint title="اثر غیبت موقت" label="توضیح غیبت موقت">
              در زمان غیبت موقت، نفرات حاضر صفر محسوب می‌شود (بدون سهم آب) ولی
              سهم برق مشترک، آسانسور، نظافت و شارژ پایه کامل محاسبه می‌شود.
              تعداد معمول نفرات حفظ می‌شود.
            </FieldHint>
          </div>
          {absent && (
            <p
              role="status"
              className="mt-2.5 border-t border-border pt-2.5 text-xs font-medium text-primary"
            >
              ۰ نفر حاضر · بدون سهم آب · با سهم کامل هزینه‌های مشترک
            </p>
          )}
        </div>
      )}
      {isEmpty && (
        <p className="col-span-full rounded-xl bg-muted/60 px-3.5 py-2.5 text-xs text-muted-foreground">
          واحد خالی ۰ نفر محسوب می‌شود، سهم آب ندارد و تابع تنظیم «سهم واحدهای
          خالی» در دسته‌ها و تنظیمات است.
        </p>
      )}
      <div className="col-span-full">
        <button
          type="button"
          onClick={() => setShowAdvanced((v) => !v)}
          className="text-xs font-semibold text-primary hover:underline"
        >
          {showAdvanced
            ? "بستن مشخصات پیشرفته (بلوک، کاربری، ضریب و پارکینگ)"
            : "+ مشخصات پیشرفته (بلوک، کاربری، ضریب شارژ و پارکینگ)"}
        </button>
        {showAdvanced && (
          <div className="mt-3 grid grid-cols-1 gap-3 rounded-xl border border-border bg-secondary/25 p-3.5 sm:grid-cols-2">
            <div className="form-field">
              <label htmlFor={`block-${value?.id}`}>نام بلوک (برای مجتمع‌ها)</label>
              <Input
                id={`block-${value?.id}`}
                name="blockName"
                defaultValue={value?.blockName ?? ""}
                placeholder="مثلاً A یا شمالی"
                maxLength={40}
              />
            </div>
            <div className="form-field">
              <label htmlFor={`usage-${value?.id}`}>نوع کاربری</label>
              <Select
                id={`usage-${value?.id}`}
                name="usageType"
                value={usageType}
                onValueChange={(v) =>
                  setUsageType(
                    v as "residential" | "commercial" | "office" | "penthouse",
                  )
                }
              >
                <option value="residential">مسکونی</option>
                <option value="commercial">تجاری / مغازه</option>
                <option value="office">اداری</option>
                <option value="penthouse">پنت‌هاوس</option>
              </Select>
            </div>
            <div className="form-field">
              <div className="flex items-center gap-1">
                <label htmlFor={`weight-${value?.id}`}>ضریب شارژ واحد</label>
                <FieldHint label="ضریب شارژ">
                  پیش‌فرض ۱ است. برای مغازه یا واحد خاص می‌توانید مثلاً ۱.۵ یا ۰.۸ وارد کنید تا در دسته‌های با روش «ضریب واحد» اعمال شود.
                </FieldHint>
              </div>
              <Input
                id={`weight-${value?.id}`}
                name="chargeWeight"
                type="number"
                step="0.1"
                min="0.1"
                max="10"
                defaultValue={((value?.chargeWeight ?? 100) / 100).toString()}
              />
            </div>
            <div className="form-field">
              <label htmlFor={`parking-${value?.id}`}>شماره پارکینگ</label>
              <Input
                id={`parking-${value?.id}`}
                name="parkingSpot"
                defaultValue={value?.parkingSpot ?? ""}
                placeholder="مثلاً P-4"
                maxLength={40}
              />
            </div>
            <div className="form-field col-span-full">
              <label htmlFor={`plate-${value?.id}`}>پلاک خودرو (اختیاری)</label>
              <Input
                id={`plate-${value?.id}`}
                name="plateNumbers"
                defaultValue={value?.plateNumbers ?? ""}
                placeholder="مثلاً ۱۲ ب ۳۴۵ ایران ۶۶"
                maxLength={120}
              />
            </div>
          </div>
        )}
      </div>
      <Button type="submit" className="col-span-full w-fit">
        {value ? "ذخیره تغییرات" : "افزودن واحد"}
      </Button>
    </ActionForm>
  );
}

function unitPartyLabel(u: Unit) {
  if (u.tenantName && u.ownerName && u.tenantName !== u.ownerName)
    return `${u.tenantName} (مالک: ${u.ownerName})`;
  return u.tenantName || u.ownerName || "نام ثبت نشده";
}

export function UnitsView({ units }: { units: Unit[] }) {
  const hasArea = units.some((u) => u.areaSqm != null);
  const rows = units.map((u) => ({
    ...u,
    unit: `واحد ${fa(u.label)}`,
    resident: unitPartyLabel(u),
    areaLabel: u.areaSqm ? `${fa(String(u.areaSqm))} متر` : "—",
    presentCount: effectiveOccupants(u),
    statusLabel:
      u.status === "empty"
        ? "خالی"
        : u.temporarilyAbsent
          ? "غایب موقت"
          : u.status === "owner_occupied"
            ? "مالک‌نشین"
            : "دارای مستأجر",
    waterLabel: effectiveOccupants(u) === 0 ? "بدون سهم آب" : "به نسبت نفرات",
  }));

  return (
    <div className="space-y-6">
      <div className="page-heading">
        <div>
          <div className="flex items-center gap-1.5">
            <h1>واحدها و ساکنان</h1>
            <FieldHint label="مبنای محاسبه واحدها">
              اطلاعات نفرات، وضعیت سکونت و متراژ هر واحد مبنای محاسبه پیش‌فاکتور
              و دوره‌های بعدی است؛ فیش‌های نهایی‌شده قبلی تغییر نمی‌کنند.
            </FieldHint>
          </div>
          <p>مدیریت واحدها، نفرات حاضر و متراژ ساختمان</p>
        </div>
        <FormModal
          title="افزودن واحد"
          description="مشخصات واحد، وضعیت سکونت و تعداد نفرات را وارد کنید."
        >
          <UnitForm />
        </FormModal>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: "تعداد واحدها", value: units.length, icon: Building2 },
          {
            label: "نفرات حاضر (مبنای آب)",
            value: units.reduce((s, u) => s + effectiveOccupants(u), 0),
            icon: Users,
          },
          {
            label: "واحدهای خالی",
            value: units.filter((u) => u.status === "empty").length,
            icon: House,
          },
          {
            label: "واحدهای غایب موقت",
            value: units.filter(
              (u) => u.status !== "empty" && u.temporarilyAbsent,
            ).length,
            icon: House,
          },
        ].map((s) => (
          <div key={s.label} className="panel flex items-center gap-4 p-5">
            <s.icon size={24} strokeWidth={1.75} className="text-primary" />
            <div>
              <p className="text-xs text-muted-foreground">{s.label}</p>
              <p className="mt-1 text-2xl font-bold">{fa(String(s.value))}</p>
            </div>
          </div>
        ))}
      </div>

      <section className="panel">
        <div className="panel-head">
          <h2 className="panel-title">فهرست واحدها</h2>
          <span className="text-xs text-muted-foreground">
            {fa(String(units.length))} واحد فعال
          </span>
        </div>
        <DataGrid
          data={rows}
          getRowId={(r) => r.id}
          columns={[
            { key: "unit", label: "واحد" },
            { key: "floor", label: "طبقه", type: "number" },
            { key: "resident", label: "مالک / مستأجر" },
            ...(hasArea ? [{ key: "areaLabel" as const, label: "متراژ" }] : []),
            { key: "presentCount", label: "نفرات", type: "number" },
            { key: "statusLabel", label: "وضعیت", type: "status" },
            { key: "waterLabel", label: "سهم آب" },
          ]}
          filename="building-units"
          searchPlaceholder="جست‌وجوی واحد یا نام..."
          renderAction={(u) => (
            <RowActions
              label={`عملیات واحد ${fa(u.label)}`}
              items={[
                {
                  label: `ویرایش واحد ${fa(u.label)}`,
                  dialog: (
                    <FormModal
                      title={`ویرایش واحد ${fa(u.label)}`}
                      description="تغییرات روی پیش‌نویس‌ها و دوره‌های آینده اعمال می‌شود."
                      trigger={
                        <Button
                          size="icon"
                          variant="ghost"
                          aria-label={`ویرایش واحد ${fa(u.label)}`}
                        >
                          <Pencil size={16} />
                        </Button>
                      }
                    >
                      <UnitForm value={u} />
                    </FormModal>
                  ),
                },
                {
                  label: `حذف واحد ${fa(u.label)}`,
                  action: () => deleteUnit(u.id),
                  confirm: `واحد ${fa(u.label)} حذف شود؟ فقط واحدهای بدون بدهی و بستانکاری قابل حذف هستند و از سابقه قابل بازیابی‌اند.`,
                  danger: true,
                },
              ]}
            />
          )}
        />
      </section>
    </div>
  );
}
