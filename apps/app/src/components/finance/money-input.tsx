"use client";

import type { ComponentProps } from "react";
import { Input } from "@/components/ui/input";
import { toPersianDigits, toToman } from "@/lib/format/money";

function formatPersianMoneyInput(raw: string) {
  const ascii = raw
    .replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
    .replace(/[^\d]/g, "");
  if (!ascii) return "";
  const formatted = Number(ascii).toLocaleString("en-US", {
    maximumFractionDigits: 0,
  });
  return toPersianDigits(formatted);
}

/** Form fields accept whole tomans in Persian digits; defaults arrive in the ledger's Rial unit. */
export function MoneyInput({
  defaultRial,
  value,
  onChange,
  ...props
}: Omit<ComponentProps<typeof Input>, "type" | "inputMode" | "defaultValue"> & {
  defaultRial?: number | null;
}) {
  const displayValue =
    value !== undefined ? toPersianDigits(String(value)) : undefined;

  return (
    <Input
      {...props}
      type="text"
      inputMode="numeric"
      dir="ltr"
      maxLength={30}
      value={displayValue}
      defaultValue={
        value !== undefined
          ? undefined
          : defaultRial == null
            ? ""
            : toPersianDigits(
                toToman(defaultRial).toLocaleString("en-US", {
                  maximumFractionDigits: 0,
                }),
              )
      }
      onChange={(e) => {
        const formatted = formatPersianMoneyInput(e.target.value);
        e.target.value = formatted;
        onChange?.(e);
      }}
    />
  );
}
