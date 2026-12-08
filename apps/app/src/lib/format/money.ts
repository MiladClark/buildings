const faDigits = "۰۱۲۳۴۵۶۷۸۹";
const arDigits = "٠١٢٣٤٥٦٧٨٩";

export function normalizeDigits(value: string): string {
  return value
    .replace(/[۰-۹]/g, (d) => String(faDigits.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String(arDigits.indexOf(d)));
}

/** Round any minor-unit (Rial) value up to whole Tomans (multiples of 10 Rial). */
export function ceilRialToWholeToman(amountRial: number): number {
  if (amountRial === 0) return 0;
  return amountRial > 0
    ? Math.ceil(amountRial / 10) * 10
    : -Math.ceil(Math.abs(amountRial) / 10) * 10;
}

/** Convert ledger Rial to whole Tomans, always rounding fractions upward. */
export function toToman(amount: number): number {
  if (amount === 0) return 0;
  return amount > 0
    ? Math.ceil(amount / 10)
    : -Math.ceil(Math.abs(amount) / 10);
}

export function formatTomanNumber(amount: number): string {
  return toPersianDigits(
    toToman(amount).toLocaleString("en-US", { maximumFractionDigits: 0 }),
  );
}

export function formatToman(amount: number): string {
  return formatTomanNumber(amount) + " تومان";
}

/** Readable RTL variance string without floating minus signs. */
export function formatVariance(diffRial: number): string {
  const toman = toToman(diffRial);
  if (toman === 0) return "مطابق برآورد";
  if (toman > 0) return `${formatToman(diffRial)} بیشتر از برآورد`;
  return `${formatToman(Math.abs(diffRial))} کمتر از برآورد`;
}

export function toPersianDigits(value: string): string {
  return value.replace(/\d/g, (d) => faDigits[Number(d)]);
}

/** Convert a toman input at the form boundary into whole-toman Rial (ceil). */
export function tomanInputToRial(
  value: FormDataEntryValue | string | null,
): number {
  if (value === null || value === "") return 0;
  if (typeof value !== "string") throw new Error("مبلغ تومان معتبر نیست.");
  const latin = normalizeDigits(value.trim())
    .replace(/[,٬\s]/g, "")
    .replace("٫", ".");
  if (!/^\d+(?:\.\d+)?$/.test(latin))
    throw new Error("مبلغ را به عدد معتبر تومان وارد کنید.");
  const numeric = Number(latin);
  if (!Number.isFinite(numeric))
    throw new Error("مبلغ واردشده معتبر نیست.");
  const wholeTomans = Math.ceil(numeric);
  const stored = wholeTomans * 10;
  if (!Number.isSafeInteger(stored))
    throw new Error("مبلغ واردشده بیش از حد بزرگ است.");
  return stored;
}
