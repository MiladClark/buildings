"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import * as Dialog from "@radix-ui/react-dialog";
import {
  Building2,
  Check,
  ChevronsUpDown,
  Plus,
  Sparkles,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  createBuildingWorkspace,
  switchActiveBuilding,
} from "@/lib/actions/buildings-workspace";
import { toPersianDigits as fa } from "@/lib/format/money";
import type { ManagementPreset } from "@vahedban/db";

const PRESET_OPTIONS: {
  value: ManagementPreset;
  title: string;
  desc: string;
}[] = [
  {
    value: "fund_hybrid",
    title: "شارژ ثابت ماهانه + آب نفری",
    desc: "شارژ پایه برای هزینه‌های مشترک، آب بر اساس نفرات و هزینه‌های فوق‌العاده جداگانه",
  },
  {
    value: "direct",
    title: "تقسیم مستقیم هزینه‌های واقعی",
    desc: "هر هزینه ثبت‌شده مستقیماً طبق قاعده دسته‌اش بین واحدها تقسیم می‌شود",
  },
  {
    value: "mixed_area_person",
    title: "ترکیبی (متراژ + نفرات)",
    desc: "سهم مشاعات به صورت درصدی مثلاً ۷۰٪ متراژ و ۳۰٪ نفرات محاسبه می‌شود",
  },
  {
    value: "floor_weight",
    title: "ضریب طبقه و کاربری",
    desc: "امکان تعیین ضریب متفاوت برای طبقات، همکف، تجاری یا اداری",
  },
  {
    value: "multi_block",
    title: "مجتمع چندبلوکه / برج",
    desc: "تفکیک هزینه‌های هر بلوک و مدیریت پارکینگ و مشاعات مجتمع",
  },
];

const wizardSchema = z.object({
  name: z.string().trim().min(2, "نام ساختمان حداقل ۲ حرف باشد.").max(120),
  city: z.string().trim().max(80).optional(),
  unitCount: z.number().int().min(1, "حداقل ۱ واحد").max(200, "حداکثر ۲۰۰ واحد"),
  managementPreset: z.enum([
    "fund_hybrid",
    "direct",
    "mixed_area_person",
    "floor_weight",
    "multi_block",
  ]),
});

type WizardValues = z.infer<typeof wizardSchema>;

export type SwitcherBuilding = {
  id: string;
  name: string;
  role: "manager" | "resident" | "accountant";
};

export function BuildingSwitcher({
  currentId,
  currentName,
  roleLabel,
  buildings,
  planBadge,
  canCreate = true,
}: {
  currentId?: string;
  currentName: string;
  roleLabel: string;
  buildings: SwitcherBuilding[];
  planBadge?: string;
  canCreate?: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [createOpen, setCreateOpen] = useState(false);

  const form = useForm<WizardValues>({
    resolver: zodResolver(wizardSchema),
    defaultValues: {
      name: "",
      city: "تهران",
      unitCount: 8,
      managementPreset: "fund_hybrid",
    },
  });

  const selectedPreset = form.watch("managementPreset");

  function handleSelect(id: string) {
    if (id === currentId) return;
    startTransition(async () => {
      try {
        const res = await switchActiveBuilding(id);
        toast.success("ساختمان فعال تغییر کرد.");
        router.push(res.role === "manager" ? "/manager" : "/resident");
        router.refresh();
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "تغییر ساختمان ناموفق بود.");
      }
    });
  }

  async function onCreate(values: WizardValues) {
    const res = await createBuildingWorkspace(values);
    if (!res.ok) {
      toast.error(res.message);
      return;
    }
    toast.success("ساختمان جدید با ۱۵ روز تست رایگان ساخته شد.");
    setCreateOpen(false);
    form.reset();
    router.push("/manager");
    router.refresh();
  }

  return (
    <>
      <DropdownMenu.Root dir="rtl">
        <DropdownMenu.Trigger asChild>
          <button
            type="button"
            disabled={pending}
            className="mt-5 flex w-full items-center gap-3 rounded-xl border border-border bg-background/70 p-3 text-right transition-colors hover:border-primary/50 hover:bg-secondary/40"
          >
            <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-secondary text-primary">
              <Building2 size={18} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold">{currentName}</p>
              <div className="mt-0.5 flex items-center gap-1.5 text-[10px] text-muted-foreground">
                <span>{roleLabel}</span>
                {planBadge && (
                  <span className="shrink-0 whitespace-nowrap rounded-md bg-primary/10 px-1.5 py-0.5 font-medium text-primary">
                    {planBadge}
                  </span>
                )}
              </div>
            </div>
            {(buildings.length > 1 || canCreate) && (
              <ChevronsUpDown
                size={15}
                className="shrink-0 text-muted-foreground"
              />
            )}
          </button>
        </DropdownMenu.Trigger>

        <DropdownMenu.Portal>
          <DropdownMenu.Content
            sideOffset={6}
            align="start"
            className="z-[90] min-w-[240px] rounded-xl border border-border bg-card p-1.5 shadow-lg"
          >
            <p className="px-2.5 py-1.5 text-[10px] font-semibold text-muted-foreground">
              ساختمان‌های شما ({fa(String(buildings.length || 1))})
            </p>
            {buildings.map((b) => (
              <DropdownMenu.Item
                key={b.id}
                onSelect={() => handleSelect(b.id)}
                className="flex cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-xs outline-none hover:bg-secondary focus:bg-secondary"
              >
                <div className="min-w-0">
                  <p className="truncate font-medium">{b.name}</p>
                  <p className="text-[10px] text-muted-foreground">
                    {b.role === "manager" ? "مدیر ساختمان" : "ساکن / مالک"}
                  </p>
                </div>
                {b.id === currentId && (
                  <Check size={14} className="shrink-0 text-primary" />
                )}
              </DropdownMenu.Item>
            ))}
            {canCreate && (
              <>
                <DropdownMenu.Separator className="my-1.5 h-px bg-border" />
                <DropdownMenu.Item
                  onSelect={() => setCreateOpen(true)}
                  className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-semibold text-primary outline-none hover:bg-primary/10 focus:bg-primary/10"
                >
                  <Plus size={14} />
                  افزودن ساختمان جدید
                </DropdownMenu.Item>
              </>
            )}
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>

      <Dialog.Root open={createOpen} onOpenChange={setCreateOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-[80] bg-foreground/45 backdrop-blur-[2px]" />
          <Dialog.Content className="fixed left-1/2 top-1/2 z-[85] max-h-[90svh] w-[calc(100%-24px)] max-w-lg -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl border border-border bg-card p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <Dialog.Title className="flex items-center gap-2 text-base font-bold">
                  <Sparkles size={17} className="text-primary" />
                  ساخت پنل ساختمان جدید
                </Dialog.Title>
                <Dialog.Description className="mt-1 text-xs text-muted-foreground">
                  ساختمان جدید با ۱۵ روز آزمایشی کامل و رایگان فعال می‌شود.
                </Dialog.Description>
              </div>
              <Dialog.Close asChild>
                <button
                  type="button"
                  aria-label="بستن"
                  className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted"
                >
                  <X size={16} />
                </button>
              </Dialog.Close>
            </div>

            <form
              onSubmit={form.handleSubmit(onCreate)}
              className="mt-5 space-y-4"
            >
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="form-field">
                  <label htmlFor="new-b-name">نام ساختمان</label>
                  <Input
                    id="new-b-name"
                    placeholder="مثلاً مجتمع سرو"
                    {...form.register("name")}
                  />
                  {form.formState.errors.name && (
                    <p className="text-xs text-destructive">
                      {form.formState.errors.name.message}
                    </p>
                  )}
                </div>
                <div className="form-field">
                  <label htmlFor="new-b-city">شهر</label>
                  <Input
                    id="new-b-city"
                    placeholder="تهران"
                    {...form.register("city")}
                  />
                </div>
              </div>

              <div className="form-field">
                <label htmlFor="new-b-units">تعداد واحدهای اولیه</label>
                <Input
                  id="new-b-units"
                  type="number"
                  min={1}
                  max={200}
                  {...form.register("unitCount", { valueAsNumber: true })}
                />
              </div>

              <div className="space-y-2">
                <p className="text-xs font-medium">مدل مدیریت و تقسیم شارژ</p>
                <div className="space-y-2">
                  {PRESET_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => form.setValue("managementPreset", opt.value)}
                      className={`w-full rounded-xl border p-3 text-right transition-colors ${
                        selectedPreset === opt.value
                          ? "border-primary bg-primary/8"
                          : "border-border hover:bg-muted/40"
                      }`}
                    >
                      <p className="text-xs font-semibold">{opt.title}</p>
                      <p className="mt-1 text-[11px] text-muted-foreground">
                        {opt.desc}
                      </p>
                    </button>
                  ))}
                </div>
              </div>

              <Button
                type="submit"
                className="w-full"
                disabled={form.formState.isSubmitting}
              >
                {form.formState.isSubmitting
                  ? "در حال ساخت ساختمان..."
                  : "ساخت ساختمان و ورود به پنل"}
              </Button>
            </form>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
}
