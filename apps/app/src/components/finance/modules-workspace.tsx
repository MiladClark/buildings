"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  CalendarCheck,
  FileCheck2,
  Gauge,
  SlidersHorizontal,
  Vote,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { FieldHint } from "@/components/ui/field-hint";
import { MoneyInput } from "./money-input";
import { updateBuildingManagementSettings } from "@/lib/actions/buildings-workspace";
import {
  createBuildingAmenity,
  createBuildingPoll,
  issueLeaseClearance,
  recordMeterReading,
  togglePollStatus,
  updateBookingStatus,
} from "@/lib/actions/modules";
import {
  formatToman,
  tomanInputToRial,
  toPersianDigits as fa,
} from "@/lib/format/money";
import { formatJalaliDate } from "@/lib/format/jalali";
import type { BuildingFeatureFlags, ManagementPreset } from "@vahedban/db";

const PRESETS: { value: ManagementPreset; title: string; desc: string }[] = [
  {
    value: "fund_hybrid",
    title: "صندوقی و شارژ ثابت ماهانه",
    desc: "شارژ ثابت برای هزینه‌های مشترک، آب بر اساس نفرات و فوق‌العاده‌ها جدا",
  },
  {
    value: "direct",
    title: "تقسیم مستقیم هزینه‌ها",
    desc: "هر هزینه ثبت‌شده مستقیماً طبق قاعده دسته‌اش بین واحدها تقسیم می‌شود",
  },
  {
    value: "mixed_area_person",
    title: "ترکیبی (متراژ + نفرات)",
    desc: "تقسیم درصدی مشاعات بین متراژ و نفرات حاضر",
  },
  {
    value: "floor_weight",
    title: "ضریب طبقه و کاربری",
    desc: "ضریب وزنی اختصاصی برای طبقات، تجاری، اداری و آسانسور",
  },
  {
    value: "multi_block",
    title: "مجتمع چندبلوکه / برج",
    desc: "تفکیک بلوک‌ها، پارکینگ، پلاک و رزرو مشاعات",
  },
];

type Props = {
  preset: ManagementPreset;
  flags: BuildingFeatureFlags;
  units: {
    id: string;
    label: string;
    tenantName: string | null;
    ownerName: string | null;
    balanceRial: number;
  }[];
  meters: {
    id: string;
    unitLabel: string;
    meterType: string;
    previousValue: number;
    currentValue: number;
    totalRial: number;
    readingDate: string;
  }[];
  polls: {
    id: string;
    title: string;
    status: string;
    weightBy: string;
    options: { id: string; label: string; votes: number }[];
  }[];
  amenities: {
    id: string;
    name: string;
    hourlyFeeRial: number;
    rules: string | null;
  }[];
  bookings: {
    id: string;
    amenityName: string;
    unitLabel: string;
    bookingDate: string;
    startTime: string;
    endTime: string;
    status: string;
  }[];
  clearances: {
    id: string;
    unitLabel: string;
    tenantName: string;
    closingBalanceRial: number;
    createdAt: string;
  }[];
};

export function ModulesWorkspace(props: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [tab, setTab] = useState<
    "presets" | "meters" | "polls" | "amenities" | "clearance"
  >("presets");

  const [preset, setPreset] = useState<ManagementPreset>(props.preset);
  const [flags, setFlags] = useState<BuildingFeatureFlags>(props.flags);

  // Meter form state
  const [meterUnit, setMeterUnit] = useState(props.units[0]?.id ?? "");
  const [meterType, setMeterType] = useState<"water" | "electricity" | "gas">(
    "water",
  );
  const [prevVal, setPrevVal] = useState("0");
  const [currVal, setCurrVal] = useState("0");
  const [rateText, setRateText] = useState("1000");

  // Poll form state
  const [pollTitle, setPollTitle] = useState("");
  const [pollWeight, setPollWeight] = useState<"unit" | "area">("unit");
  const [pollOptions, setPollOptions] = useState("موافقم\nمخالفم");

  // Amenity form state
  const [amenityName, setAmenityName] = useState("");
  const [amenityFee, setAmenityFee] = useState("");
  const [amenityRules, setAmenityRules] = useState("");

  // Clearance form state
  const [clearUnitId, setClearUnitId] = useState(props.units[0]?.id ?? "");
  const selectedClearUnit = props.units.find((u) => u.id === clearUnitId);
  const [clearTenant, setClearTenant] = useState(
    props.units[0]?.tenantName ?? "",
  );
  const [clearNote, setClearNote] = useState("");

  function savePreset() {
    startTransition(async () => {
      try {
        await updateBuildingManagementSettings({
          managementPreset: preset,
          featureFlags: flags,
        });
        toast.success("مدل مدیریت و امکانات ساختمان ذخیره شد.");
        router.refresh();
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "خطا در ذخیره تنظیمات.");
      }
    });
  }

  function submitMeter(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      try {
        await recordMeterReading({
          unitId: meterUnit,
          meterType,
          previousValue: Number(prevVal),
          currentValue: Number(currVal),
          unitRateRial: tomanInputToRial(rateText),
        });
        toast.success("قرائت کنتور ثبت شد.");
        router.refresh();
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "خطا در ثبت کنتور.");
      }
    });
  }

  function submitPoll(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      try {
        await createBuildingPoll({
          title: pollTitle,
          options: pollOptions.split("\n"),
          weightBy: pollWeight,
        });
        toast.success("نظرسنجی جدید منتشر شد.");
        setPollTitle("");
        router.refresh();
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "خطا در ثبت نظرسنجی.");
      }
    });
  }

  function submitAmenity(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      try {
        await createBuildingAmenity({
          name: amenityName,
          hourlyFeeRial: amenityFee ? tomanInputToRial(amenityFee) : 0,
          rules: amenityRules,
        });
        toast.success("مشاع قابل رزرو اضافه شد.");
        setAmenityName("");
        setAmenityFee("");
        setAmenityRules("");
        router.refresh();
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "خطا در افزودن مشاع.");
      }
    });
  }

  function submitClearance(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedClearUnit) return;
    startTransition(async () => {
      try {
        await issueLeaseClearance({
          unitId: selectedClearUnit.id,
          tenantName: clearTenant || selectedClearUnit.tenantName || "ساکن",
          ownerName: selectedClearUnit.ownerName ?? undefined,
          closingBalanceRial: selectedClearUnit.balanceRial,
          note: clearNote,
        });
        toast.success("سند مفاصاحساب و تحویل واحد ثبت شد.");
        setClearNote("");
        router.refresh();
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "خطا در صدور مفاصاحساب.");
      }
    });
  }

  return (
    <div className="space-y-6">
      <nav className="workspace-tabs" aria-label="ماژول‌های پیشرفته">
        {[
          { id: "presets" as const, label: "مدل مدیریت و قوانین", icon: SlidersHorizontal },
          { id: "meters" as const, label: "کنتور فرعی", icon: Gauge },
          { id: "polls" as const, label: "نظرسنجی مجمع", icon: Vote },
          { id: "amenities" as const, label: "رزرو مشاعات", icon: CalendarCheck },
          { id: "clearance" as const, label: "مفاصاحساب مستأجر", icon: FileCheck2 },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            aria-current={tab === item.id ? "page" : undefined}
            className="inline-flex items-center gap-1.5"
          >
            <item.icon size={14} />
            {item.label}
          </button>
        ))}
      </nav>

      {tab === "presets" && (
        <div className="grid items-start gap-6 lg:grid-cols-[1.2fr_1fr]">
          <section className="panel space-y-4 p-6">
            <div className="flex items-center gap-1.5">
              <h2 className="panel-title">پریست سبک مدیریت ساختمان</h2>
              <FieldHint label="سبک مدیریت">
                با انتخاب سبک دلخواه، قواعد پیشنهادی متناسب با ساختمان شما فعال
                می‌شود و در هر زمان قابل تغییر است.
              </FieldHint>
            </div>
            <div className="space-y-2.5">
              {PRESETS.map((p) => (
                <button
                  key={p.value}
                  type="button"
                  onClick={() => setPreset(p.value)}
                  className={`w-full rounded-xl border p-4 text-right transition-colors ${
                    preset === p.value
                      ? "border-primary bg-primary/8"
                      : "border-border hover:bg-muted/40"
                  }`}
                >
                  <p className="text-sm font-semibold">{p.title}</p>
                  <p className="mt-1 text-xs text-muted-foreground">{p.desc}</p>
                </button>
              ))}
            </div>
          </section>

          <section className="panel space-y-5 p-6">
            <h2 className="panel-title">تنظیمات و ماژول‌های اختیاری</h2>

            <div className="grid grid-cols-2 gap-3 rounded-xl bg-secondary/40 p-4">
              <div className="form-field">
                <label htmlFor="mix-area">سهم متراژ در روش ترکیبی (٪)</label>
                <Input
                  id="mix-area"
                  type="number"
                  min={0}
                  max={100}
                  value={flags.mixedAreaPercent}
                  onChange={(e) => {
                    const area = Math.min(100, Math.max(0, Number(e.target.value) || 0));
                    setFlags((prev) => ({
                      ...prev,
                      mixedAreaPercent: area,
                      mixedPersonPercent: 100 - area,
                    }));
                  }}
                />
              </div>
              <div className="form-field">
                <label htmlFor="mix-person">سهم نفرات در روش ترکیبی (٪)</label>
                <Input
                  id="mix-person"
                  type="number"
                  disabled
                  value={flags.mixedPersonPercent}
                />
              </div>
            </div>

            <div className="space-y-3 border-t border-border pt-4 text-xs">
              <label className="flex cursor-pointer items-center gap-2.5 font-medium">
                <input
                  type="checkbox"
                  checked={flags.latePenaltyEnabled}
                  onChange={(e) =>
                    setFlags((p) => ({ ...p, latePenaltyEnabled: e.target.checked }))
                  }
                />
                جریمه دیرکرد پس از سررسید
              </label>
              {flags.latePenaltyEnabled && (
                <div className="grid grid-cols-2 gap-2 ps-6">
                  <Select
                    value={flags.latePenaltyType}
                    onValueChange={(v) =>
                      setFlags((p) => ({
                        ...p,
                        latePenaltyType: v as "percent" | "fixed",
                      }))
                    }
                  >
                    <option value="percent">درصدی (ماهانه)</option>
                    <option value="fixed">مبلغ ثابت (تومان)</option>
                  </Select>
                  <Input
                    type="number"
                    min={0}
                    value={flags.latePenaltyValue}
                    onChange={(e) =>
                      setFlags((p) => ({
                        ...p,
                        latePenaltyValue: Number(e.target.value) || 0,
                      }))
                    }
                  />
                </div>
              )}

              <label className="flex cursor-pointer items-center gap-2.5 font-medium">
                <input
                  type="checkbox"
                  checked={flags.earlyDiscountEnabled}
                  onChange={(e) =>
                    setFlags((p) => ({
                      ...p,
                      earlyDiscountEnabled: e.target.checked,
                    }))
                  }
                />
                تخفیف خوش‌حسابی (پرداخت پیش از موعد)
              </label>

              {[
                { key: "subMetersEnabled" as const, label: "قرائت کنتور فرعی واحدها" },
                { key: "pollsEnabled" as const, label: "نظرسنجی و رأی‌گیری آنلاین مجمع" },
                { key: "amenitiesEnabled" as const, label: "رزرو مشاعات (سالن اجتماعات / استخر)" },
                { key: "parkingEnabled" as const, label: "ثبت پارکینگ، انباری و پلاک خودرو" },
                { key: "multiBlockEnabled" as const, label: "حالت مجتمع چندبلوکه" },
              ].map((m) => (
                <label
                  key={m.key}
                  className="flex cursor-pointer items-center gap-2.5"
                >
                  <input
                    type="checkbox"
                    checked={flags[m.key]}
                    onChange={(e) =>
                      setFlags((p) => ({ ...p, [m.key]: e.target.checked }))
                    }
                  />
                  <span>{m.label}</span>
                </label>
              ))}
            </div>

            <Button
              type="button"
              className="w-full"
              disabled={pending}
              onClick={savePreset}
            >
              ذخیره تنظیمات و ماژول‌ها
            </Button>
          </section>
        </div>
      )}

      {tab === "meters" && (
        <div className="grid items-start gap-6 lg:grid-cols-[1fr_1.3fr]">
          <form onSubmit={submitMeter} className="panel space-y-4 p-6">
            <h2 className="panel-title">ثبت قرائت کنتور فرعی</h2>
            <div className="grid grid-cols-2 gap-3">
              <div className="form-field">
                <label>واحد</label>
                <Select value={meterUnit} onValueChange={setMeterUnit}>
                  {props.units.map((u) => (
                    <option key={u.id} value={u.id}>
                      واحد {fa(u.label)}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="form-field">
                <label>نوع کنتور</label>
                <Select
                  value={meterType}
                  onValueChange={(v) =>
                    setMeterType(v as "water" | "electricity" | "gas")
                  }
                >
                  <option value="water">آب</option>
                  <option value="electricity">برق</option>
                  <option value="gas">گاز</option>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div className="form-field">
                <label>قرائت قبلی</label>
                <Input
                  type="number"
                  value={prevVal}
                  onChange={(e) => setPrevVal(e.target.value)}
                />
              </div>
              <div className="form-field">
                <label>قرائت فعلی</label>
                <Input
                  type="number"
                  value={currVal}
                  onChange={(e) => setCurrVal(e.target.value)}
                />
              </div>
              <div className="form-field">
                <label>نرخ هر واحد (تومان)</label>
                <MoneyInput
                  value={rateText}
                  onChange={(e) => setRateText(e.target.value)}
                />
              </div>
            </div>
            <Button type="submit" disabled={pending}>
              ثبت قرائت
            </Button>
          </form>

          <section className="panel p-6">
            <h2 className="mb-4 panel-title">سوابق قرائت کنتور</h2>
            {props.meters.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                هنوز قرائتی ثبت نشده است.
              </p>
            ) : (
              <div className="divide-y divide-border text-xs">
                {props.meters.map((m) => (
                  <div
                    key={m.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-3"
                  >
                    <div>
                      <p className="font-semibold">
                        واحد {fa(m.unitLabel)} ·{" "}
                        {m.meterType === "water"
                          ? "آب"
                          : m.meterType === "electricity"
                            ? "برق"
                            : "گاز"}
                      </p>
                      <p className="mt-1 text-muted-foreground">
                        مصرف: {fa(String(m.currentValue - m.previousValue))} واحد ·{" "}
                        {formatJalaliDate(new Date(m.readingDate))}
                      </p>
                    </div>
                    <strong>{formatToman(m.totalRial)}</strong>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {tab === "polls" && (
        <div className="grid items-start gap-6 lg:grid-cols-[1fr_1.3fr]">
          <form onSubmit={submitPoll} className="panel space-y-4 p-6">
            <h2 className="panel-title">ایجاد نظرسنجی جدید مجمع</h2>
            <div className="form-field">
              <label>عنوان نظرسنجی</label>
              <Input
                required
                placeholder="مثلاً نصب دوربین مداربسته در پارکینگ"
                value={pollTitle}
                onChange={(e) => setPollTitle(e.target.value)}
              />
            </div>
            <div className="form-field">
              <label>وزن هر رأی</label>
              <Select
                value={pollWeight}
                onValueChange={(v) => setPollWeight(v as "unit" | "area")}
              >
                <option value="unit">هر واحد ۱ رأی برابر</option>
                <option value="area">بر اساس متراژ واحد (قانون تملک)</option>
              </Select>
            </div>
            <div className="form-field">
              <label>گزینه‌ها (هر خط یک گزینه)</label>
              <textarea
                rows={4}
                className="form-control !h-auto"
                value={pollOptions}
                onChange={(e) => setPollOptions(e.target.value)}
              />
            </div>
            <Button type="submit" disabled={pending}>
              انتشار نظرسنجی
            </Button>
          </form>

          <section className="space-y-4">
            {props.polls.length === 0 ? (
              <div className="panel p-6 text-xs text-muted-foreground">
                هنوز نظرسنجی‌ای ثبت نشده است.
              </div>
            ) : (
              props.polls.map((poll) => (
                <div key={poll.id} className="panel space-y-3 p-5">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-bold">{poll.title}</h3>
                      <p className="mt-0.5 text-[11px] text-muted-foreground">
                        وزن رأی: {poll.weightBy === "area" ? "متراژی" : "واحدی"}
                      </p>
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={pending}
                      onClick={() =>
                        startTransition(async () => {
                          await togglePollStatus(
                            poll.id,
                            poll.status === "open" ? "closed" : "open",
                          );
                          router.refresh();
                        })
                      }
                    >
                      {poll.status === "open" ? "بستن رأی‌گیری" : "بازگشایی"}
                    </Button>
                  </div>
                  <div className="space-y-2 border-t border-border pt-3 text-xs">
                    {poll.options.map((o) => (
                      <div
                        key={o.id}
                        className="flex items-center justify-between rounded-lg bg-muted/50 px-3 py-2"
                      >
                        <span>{o.label}</span>
                        <strong>{fa(String(o.votes))} امتیاز</strong>
                      </div>
                    ))}
                  </div>
                </div>
              ))
            )}
          </section>
        </div>
      )}

      {tab === "amenities" && (
        <div className="grid items-start gap-6 lg:grid-cols-[1fr_1.3fr]">
          <form onSubmit={submitAmenity} className="panel space-y-4 p-6">
            <h2 className="panel-title">تعریف فضای مشاع قابل رزرو</h2>
            <div className="form-field">
              <label>نام فضا</label>
              <Input
                required
                placeholder="مثلاً سالن اجتماعات یا روف‌گاردن"
                value={amenityName}
                onChange={(e) => setAmenityName(e.target.value)}
              />
            </div>
            <div className="form-field">
              <label>هزینه ساعتی (تومان — اختیاری)</label>
              <MoneyInput
                value={amenityFee}
                onChange={(e) => setAmenityFee(e.target.value)}
                placeholder="۰"
              />
            </div>
            <div className="form-field">
              <label>قوانین استفاده</label>
              <Input
                value={amenityRules}
                onChange={(e) => setAmenityRules(e.target.value)}
                placeholder="مثلاً حداکثر تا ساعت ۲۳"
              />
            </div>
            <Button type="submit" disabled={pending}>
              افزودن مشاع
            </Button>
          </form>

          <section className="space-y-4">
            <div className="panel p-5">
              <h3 className="mb-3 text-sm font-bold">فضاهای فعال</h3>
              {props.amenities.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  هنوز فضایی تعریف نشده است.
                </p>
              ) : (
                <div className="divide-y divide-border text-xs">
                  {props.amenities.map((a) => (
                    <div
                      key={a.id}
                      className="flex items-center justify-between py-2.5"
                    >
                      <div>
                        <p className="font-semibold">{a.name}</p>
                        {a.rules && (
                          <p className="text-muted-foreground">{a.rules}</p>
                        )}
                      </div>
                      <span>
                        {a.hourlyFeeRial > 0
                          ? `${formatToman(a.hourlyFeeRial)} / ساعت`
                          : "رایگان"}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {props.bookings.length > 0 && (
              <div className="panel p-5">
                <h3 className="mb-3 text-sm font-bold">درخواست‌های رزرو</h3>
                <div className="divide-y divide-border text-xs">
                  {props.bookings.map((bk) => (
                    <div
                      key={bk.id}
                      className="flex flex-wrap items-center justify-between gap-2 py-3"
                    >
                      <div>
                        <p className="font-semibold">
                          {bk.amenityName} · واحد {fa(bk.unitLabel)}
                        </p>
                        <p className="text-muted-foreground">
                          {fa(bk.bookingDate)} · {fa(bk.startTime)} تا{" "}
                          {fa(bk.endTime)}
                        </p>
                      </div>
                      {bk.status === "pending" ? (
                        <div className="flex gap-1.5">
                          <Button
                            size="sm"
                            onClick={() =>
                              startTransition(async () => {
                                await updateBookingStatus(bk.id, "approved");
                                router.refresh();
                              })
                            }
                          >
                            تأیید
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              startTransition(async () => {
                                await updateBookingStatus(bk.id, "rejected");
                                router.refresh();
                              })
                            }
                          >
                            رد
                          </Button>
                        </div>
                      ) : (
                        <span className="status status-neutral">
                          {bk.status === "approved" ? "تأییدشده" : "ردشده"}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>
        </div>
      )}

      {tab === "clearance" && (
        <div className="grid items-start gap-6 lg:grid-cols-[1fr_1.3fr]">
          <form onSubmit={submitClearance} className="panel space-y-4 p-6">
            <h2 className="panel-title">ثبت مفاصاحساب و تحویل واحد</h2>
            <div className="form-field">
              <label>انتخاب واحد</label>
              <Select
                value={clearUnitId}
                onValueChange={(id) => {
                  setClearUnitId(id);
                  const u = props.units.find((x) => x.id === id);
                  setClearTenant(u?.tenantName ?? "");
                }}
              >
                {props.units.map((u) => (
                  <option key={u.id} value={u.id}>
                    واحد {fa(u.label)} ({u.tenantName || u.ownerName || "بدون نام"})
                  </option>
                ))}
              </Select>
            </div>
            {selectedClearUnit && (
              <div className="rounded-xl bg-secondary/60 px-4 py-3 text-xs">
                مانده لحظه‌ای واحد:{" "}
                <strong
                  className={
                    selectedClearUnit.balanceRial > 0
                      ? "text-destructive"
                      : "text-primary"
                  }
                >
                  {selectedClearUnit.balanceRial === 0
                    ? "تسویه کامل (۰ تومان)"
                    : selectedClearUnit.balanceRial > 0
                      ? `${formatToman(selectedClearUnit.balanceRial)} بدهکار`
                      : `${formatToman(Math.abs(selectedClearUnit.balanceRial))} بستانکار`}
                </strong>
              </div>
            )}
            <div className="form-field">
              <label>نام ساکن / مستأجر تحویل‌دهنده</label>
              <Input
                required
                value={clearTenant}
                onChange={(e) => setClearTenant(e.target.value)}
              />
            </div>
            <div className="form-field">
              <label>توضیحات تحویل (اختیاری)</label>
              <Input
                value={clearNote}
                onChange={(e) => setClearNote(e.target.value)}
                placeholder="مثلاً تحویل کلید و تسویه کامل تا پایان اسفند"
              />
            </div>
            <Button type="submit" disabled={pending}>
              صدور و ثبت سند مفاصاحساب
            </Button>
          </form>

          <section className="panel p-6">
            <h2 className="mb-4 panel-title">سوابق مفاصاحساب واحدها</h2>
            {props.clearances.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                هنوز سند مفاصاحسابی صادر نشده است.
              </p>
            ) : (
              <div className="divide-y divide-border text-xs">
                {props.clearances.map((c) => (
                  <div
                    key={c.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-3"
                  >
                    <div>
                      <p className="font-semibold">
                        واحد {fa(c.unitLabel)} · {c.tenantName}
                      </p>
                      <p className="mt-1 text-muted-foreground">
                        {formatJalaliDate(new Date(c.createdAt))}
                      </p>
                    </div>
                    <span
                      className={`status ${c.closingBalanceRial <= 0 ? "status-success" : "status-warning"}`}
                    >
                      {c.closingBalanceRial === 0
                        ? "تسویه کامل"
                        : formatToman(c.closingBalanceRial)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
