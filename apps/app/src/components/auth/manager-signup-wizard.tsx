"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { ArrowLeft, ArrowRight, CheckCircle2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { registerManagerWithBuilding } from "@/lib/actions/buildings-workspace";
import { toPersianDigits as fa } from "@/lib/format/money";
import type { ManagementPreset } from "@vahedban/db";

const PRESETS: { value: ManagementPreset; title: string; subtitle: string }[] = [
  {
    value: "fund_hybrid",
    title: "شارژ پایه ماهانه + آب نفری",
    subtitle: "محبوب‌ترین مدل: شارژ ثابت برای مشاعات، آب بر اساس نفرات، فوق‌العاده‌ها جدا",
  },
  {
    value: "direct",
    title: "تقسیم مستقیم هزینه‌ها",
    subtitle: "هر هزینه واقعی مستقیماً بین واحدها تقسیم می‌شود",
  },
  {
    value: "mixed_area_person",
    title: "ترکیبی متراژ + نفرات",
    subtitle: "سهم مشاعات درصدی بین متراژ (مثلاً ۷۰٪) و نفرات (۳۰٪)",
  },
  {
    value: "floor_weight",
    title: "ضریب طبقه و کاربری",
    subtitle: "مناسب ساختمان‌های مسکونی-تجاری یا با ضریب آسانسور طبقات",
  },
  {
    value: "multi_block",
    title: "مجتمع چندبلوکه",
    subtitle: "تفکیک هزینه بلوک‌ها، پارکینگ و رزرو مشاعات",
  },
];

const schema = z.object({
  name: z.string().trim().min(2, "نام و نام خانوادگی را وارد کنید."),
  phone: z
    .string()
    .trim()
    .min(10, "شماره موبایل معتبر وارد کنید."),
  password: z
    .string()
    .min(8, "رمز عبور باید حداقل ۸ کاراکتر انگلیسی باشد.")
    .regex(/^[\x21-\x7E]+$/, "رمز عبور فقط با حروف و اعداد انگلیسی باشد."),
  buildingName: z.string().trim().min(2, "نام ساختمان را وارد کنید."),
  city: z.string().trim().optional(),
  unitCount: z.number().int().min(1, "حداقل ۱ واحد").max(200, "حداکثر ۲۰۰ واحد"),
  managementPreset: z.enum([
    "fund_hybrid",
    "direct",
    "mixed_area_person",
    "floor_weight",
    "multi_block",
  ]),
});

type FormValues = z.infer<typeof schema>;

export function ManagerSignupWizard({
  defaultPreset = "fund_hybrid",
  defaultUnits = 8,
}: {
  defaultPreset?: ManagementPreset;
  defaultUnits?: number;
}) {
  const router = useRouter();
  const [step, setStep] = useState<1 | 2 | 3>(1);

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: "",
      phone: "",
      password: "",
      buildingName: "",
      city: "تهران",
      unitCount: defaultUnits,
      managementPreset: defaultPreset,
    },
  });

  const preset = form.watch("managementPreset");

  async function nextStep() {
    if (step === 1) {
      const ok = await form.trigger(["name", "phone", "password"]);
      if (ok) setStep(2);
    } else if (step === 2) {
      const ok = await form.trigger(["buildingName", "city", "unitCount"]);
      if (ok) setStep(3);
    }
  }

  async function onSubmit(values: FormValues) {
    const res = await registerManagerWithBuilding(values);
    if (!res.ok) {
      toast.error(res.message);
      return;
    }
    toast.success("پنل ساختمان شما با ۱۵ روز تست رایگان آماده شد.");
    router.push("/manager");
    router.refresh();
  }

  return (
    <form
      onSubmit={form.handleSubmit(onSubmit)}
      className="flex w-full flex-col gap-5 text-right"
    >
      <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-muted/60 p-1 text-[11px]">
        {[
          { id: 1 as const, label: "۱. مدیر" },
          { id: 2 as const, label: "۲. ساختمان" },
          { id: 3 as const, label: "۳. روش مدیریت" },
        ].map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => s.id < step && setStep(s.id)}
            className={`flex items-center justify-center gap-1 rounded-lg py-2 font-medium transition-colors ${
              step === s.id
                ? "bg-card text-primary shadow-xs"
                : s.id < step
                  ? "text-foreground"
                  : "text-muted-foreground"
            }`}
          >
            {s.id < step && <CheckCircle2 size={12} className="text-primary" />}
            {s.label}
          </button>
        ))}
      </div>

      {step === 1 && (
        <div className="space-y-4">
          <div className="form-field">
            <label htmlFor="mgr-name">نام و نام خانوادگی مدیر</label>
            <Input
              id="mgr-name"
              placeholder="مثلاً علی رضایی"
              {...form.register("name")}
            />
            {form.formState.errors.name && (
              <p className="text-xs text-destructive">
                {form.formState.errors.name.message}
              </p>
            )}
          </div>
          <div className="form-field">
            <label htmlFor="mgr-phone">شماره موبایل</label>
            <Input
              id="mgr-phone"
              dir="ltr"
              inputMode="tel"
              placeholder="۰۹۱۲۳۴۵۶۷۸۹"
              {...form.register("phone")}
            />
            {form.formState.errors.phone && (
              <p className="text-xs text-destructive">
                {form.formState.errors.phone.message}
              </p>
            )}
          </div>
          <div className="form-field">
            <label htmlFor="mgr-pass">رمز عبور (حداقل ۸ کاراکتر انگلیسی)</label>
            <Input
              id="mgr-pass"
              type="password"
              dir="ltr"
              autoComplete="new-password"
              {...form.register("password")}
            />
            {form.formState.errors.password && (
              <p className="text-xs text-destructive">
                {form.formState.errors.password.message}
              </p>
            )}
          </div>
          <Button type="button" className="w-full" onClick={nextStep}>
            ادامه
            <ArrowLeft size={15} />
          </Button>
        </div>
      )}

      {step === 2 && (
        <div className="space-y-4">
          <div className="form-field">
            <label htmlFor="mgr-bname">نام ساختمان یا مجتمع</label>
            <Input
              id="mgr-bname"
              placeholder="مثلاً ساختمان ارکیده"
              {...form.register("buildingName")}
            />
            {form.formState.errors.buildingName && (
              <p className="text-xs text-destructive">
                {form.formState.errors.buildingName.message}
              </p>
            )}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="form-field">
              <label htmlFor="mgr-city">شهر</label>
              <Input id="mgr-city" {...form.register("city")} />
            </div>
            <div className="form-field">
              <label htmlFor="mgr-units">تعداد واحدها</label>
              <Input
                id="mgr-units"
                type="number"
                min={1}
                max={200}
                {...form.register("unitCount", { valueAsNumber: true })}
              />
            </div>
          </div>
          <p className="rounded-xl bg-secondary/60 px-3.5 py-2.5 text-[11px] text-muted-foreground">
            واحدهای ۱ تا {fa(String(Math.min(form.watch("unitCount") || 1, 50)))} به‌صورت خودکار ساخته می‌شوند و بعداً قابل ویرایش‌اند.
          </p>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setStep(1)}
              className="flex-1"
            >
              <ArrowRight size={15} />
              قبلی
            </Button>
            <Button type="button" onClick={nextStep} className="flex-1">
              ادامه
              <ArrowLeft size={15} />
            </Button>
          </div>
        </div>
      )}

      {step === 3 && (
        <div className="space-y-3">
          <p className="text-xs text-muted-foreground">
            سبک مدیریت ساختمان را انتخاب کنید (بعداً از تنظیمات قابل تغییر است):
          </p>
          <div className="max-h-64 space-y-2 overflow-y-auto pe-1">
            {PRESETS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => form.setValue("managementPreset", opt.value)}
                className={`w-full rounded-xl border p-3 text-right transition-colors ${
                  preset === opt.value
                    ? "border-primary bg-primary/8"
                    : "border-border hover:bg-muted/40"
                }`}
              >
                <p className="text-xs font-semibold">{opt.title}</p>
                <p className="mt-1 text-[11px] leading-5 text-muted-foreground">
                  {opt.subtitle}
                </p>
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setStep(2)}
            >
              <ArrowRight size={15} />
              قبلی
            </Button>
            <Button
              type="submit"
              className="flex-1"
              disabled={form.formState.isSubmitting}
            >
              {form.formState.isSubmitting
                ? "در حال راه‌اندازی..."
                : "ساخت پنل (۱۵ روز رایگان)"}
            </Button>
          </div>
        </div>
      )}
    </form>
  );
}
