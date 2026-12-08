"use client";

import * as React from "react";
import { toPersianDigits, formatPersianMoneyLive } from "./persian";

export const PersianInput = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement> & { persianDigits?: boolean }
>(function PersianInput(
  { persianDigits = true, onChange, value, defaultValue, ...props },
  ref,
) {
  const displayValue =
    value !== undefined && persianDigits
      ? toPersianDigits(String(value))
      : value;
  const displayDefault =
    value === undefined && defaultValue !== undefined && persianDigits
      ? toPersianDigits(String(defaultValue))
      : defaultValue;

  return (
    <input
      ref={ref}
      {...props}
      value={displayValue}
      defaultValue={displayDefault}
      onChange={(e) => {
        if (persianDigits) {
          const next = toPersianDigits(e.target.value);
          if (next !== e.target.value) e.target.value = next;
        }
        onChange?.(e);
      }}
    />
  );
});

export const PersianMoneyInput = React.forwardRef<
  HTMLInputElement,
  Omit<React.InputHTMLAttributes<HTMLInputElement>, "type" | "inputMode">
>(function PersianMoneyInput({ onChange, value, defaultValue, ...props }, ref) {
  const displayValue =
    value !== undefined ? toPersianDigits(String(value)) : undefined;
  const displayDefault =
    value === undefined && defaultValue !== undefined
      ? formatPersianMoneyLive(String(defaultValue))
      : undefined;

  return (
    <input
      ref={ref}
      {...props}
      type="text"
      inputMode="numeric"
      dir="ltr"
      value={displayValue}
      defaultValue={displayDefault}
      onChange={(e) => {
        const formatted = formatPersianMoneyLive(e.target.value);
        e.target.value = formatted;
        onChange?.(e);
      }}
    />
  );
});

export function FieldErrorMessage({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p role="alert" className="mt-1.5 text-xs font-medium text-destructive">
      {message}
    </p>
  );
}
