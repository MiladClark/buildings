"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { resetBuildingData } from "@/lib/actions/reset-building";
import {
  requiredResetOptions,
  resetKeys,
  resetOptions,
  resetPhrase,
  type ResetOption,
} from "@/lib/building-reset";
import { toPersianDigits as fa } from "@/lib/format/money";
import { FormModal } from "./forms";

export function BuildingResetPanel({
  buildingId,
  name,
}: {
  buildingId: string;
  name: string;
}) {
  const [selected, setSelected] = useState<ResetOption[]>([]);
  const [open, setOpen] = useState(false);
  const [confirmation, setConfirmation] = useState("");
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  const [result, setResult] = useState("");
  const required = requiredResetOptions(selected);
  const options = resetKeys.filter(
    (key) => selected.includes(key) || required.has(key),
  );
  const all = options.length === resetKeys.length;
  const phrase = resetPhrase(name);

  function changeSelection(next: ResetOption[]) {
    setSelected(next);
    setResult("");
  }

  function changeOpen(value: boolean) {
    if (pending) return;
    setOpen(value);
    setConfirmation("");
    setError("");
  }

  function submit() {
    if (pending || !options.length || confirmation.trim() !== phrase) return;
    setError("");
    start(async () => {
      try {
        const response = await resetBuildingData({
          buildingId,
          options,
          confirmation,
        });
        if (!response.ok) {
          setError(response.message);
          return;
        }
        setOpen(false);
        setSelected([]);
        setConfirmation("");
        setResult(response.message);
      } catch {
        setError(
          "نتیجهٔ پاک‌سازی مشخص نیست. پیش از تلاش دوباره صفحه را تازه کنید.",
        );
      }
    });
  }

  return (
    <section className="panel p-4 sm:p-6" aria-labelledby="reset-title">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="reset-title" className="panel-title">
          پاک‌سازی اطلاعات ساختمان
        </h2>
        <Button
          type="button"
          variant="ghost"
          className="min-h-12 sm:min-h-10"
          onClick={() => changeSelection(all ? [] : resetKeys)}
        >
          {all ? "لغو انتخاب همه" : "انتخاب همه"}
        </Button>
      </div>
      <p className="mt-2 text-sm leading-7 text-muted-foreground">
        فقط اطلاعات انتخاب‌شده در «<bdi className="wrap-anywhere">{name}</bdi>»
        پاک می‌شود. نام ساختمان، حساب مدیران، اشتراک و اعتبار پیامک حفظ می‌شوند.
      </p>
      <fieldset className="my-4 grid min-w-0 gap-x-6 border-y border-border py-2 lg:grid-cols-2">
        <legend className="sr-only">
          مواردی که می‌خواهید برای همیشه حذف کنید
        </legend>
        {resetKeys.map((key) => {
          const { label, detail } = resetOptions[key];
          const locked = required.has(key);
          return (
            <label
              key={key}
              className="flex min-h-12 cursor-pointer items-start gap-3 rounded-lg px-2 py-3 hover:bg-muted/60 has-disabled:cursor-default has-focus-visible:ring-2 has-focus-visible:ring-primary"
            >
              <input
                type="checkbox"
                className="mt-1 size-4 shrink-0 accent-primary"
                checked={options.includes(key)}
                disabled={locked}
                onChange={(event) =>
                  changeSelection(
                    event.target.checked
                      ? [...selected, key]
                      : selected.filter((item) => item !== key),
                  )
                }
              />
              <span className="grid min-w-0 gap-1 text-sm leading-6">
                <strong className="font-semibold">{label}</strong>
                <span className="text-muted-foreground">{detail}</span>
                {locked && (
                  <span className="text-destructive">
                    {key === "finance" && selected.includes("categories")
                      ? "برای بازنشانی دسته‌ها، حذف اطلاعات مالی هم لازم است."
                      : "برای حذف واحدها این گزینه هم لازم است."}
                  </span>
                )}
              </span>
            </label>
          );
        })}
      </fieldset>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm leading-6" role="status">
          {result ||
            (options.length
              ? `${fa(String(options.length))} مورد برای حذف دائمی انتخاب شده است.`
              : "برای شروع، مواردی را که می‌خواهید حذف کنید انتخاب کنید.")}
        </p>
        <FormModal
          open={open}
          onOpenChange={changeOpen}
          trigger={
            <Button
              type="button"
              variant="outline"
              disabled={!options.length}
              className="min-h-12 border-destructive/40 text-destructive sm:min-h-10"
            >
              بررسی و پاک‌سازی
            </Button>
          }
          title="تأیید پاک‌سازی دائمی"
          description="این موارد از بخش «سابقه و بازیابی» قابل بازگردانی نیستند."
        >
          <p className="wrap-anywhere text-sm leading-7">
            موارد زیر در ساختمان «<bdi>{name}</bdi>» پاک یا بازنشانی می‌شوند.
          </p>
          <ul className="my-3 grid list-inside list-disc gap-x-3 text-sm leading-7 sm:grid-cols-2">
            {options.map((key) => (
              <li key={key}>{resetOptions[key].label}</li>
            ))}
          </ul>
          {required.has("finance") && (
            <p className="mb-4 text-sm font-semibold leading-6 text-destructive">
              با این انتخاب، همهٔ فیش‌ها، پرداخت‌ها، هزینه‌ها و مانده‌های ساختمان
              هم حذف می‌شوند.
            </p>
          )}
          {!options.includes("history") && (
            <p className="mb-4 text-sm leading-6 text-muted-foreground">
              سابقهٔ تغییرات حفظ می‌شود و ممکن است شامل نسخه‌های قبلی این اطلاعات
              باشد.
            </p>
          )}
          <form
            onSubmit={(event) => {
              event.preventDefault();
              submit();
            }}
          >
            <label htmlFor="reset-confirm" className="text-sm leading-7">
              برای تأیید، عبارت «
              <bdi className="wrap-anywhere font-bold">{phrase}</bdi>» را وارد
              کنید.
            </label>
            <Input
              id="reset-confirm"
              className="mt-2"
              autoComplete="off"
              required
              disabled={pending}
              value={confirmation}
              onChange={(event) => setConfirmation(event.target.value)}
            />
            {error && (
              <p role="alert" className="mt-3 text-sm text-destructive">
                {error}
              </p>
            )}
            <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button
                type="button"
                variant="outline"
                className="min-h-12 sm:min-h-10"
                disabled={pending}
                onClick={() => changeOpen(false)}
              >
                انصراف
              </Button>
              <Button
                type="submit"
                variant="destructive"
                className="h-auto min-h-12 whitespace-normal sm:min-h-10"
                disabled={pending || confirmation.trim() !== phrase}
              >
                {pending ? "در حال پاک‌سازی…" : "حذف دائمی موارد انتخاب‌شده"}
              </Button>
            </div>
          </form>
        </FormModal>
      </div>
    </section>
  );
}
