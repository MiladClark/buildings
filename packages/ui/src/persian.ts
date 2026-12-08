const persianDigits = ["۰", "۱", "۲", "۳", "۴", "۵", "۶", "۷", "۸", "۹"];

export function toPersianDigits(value: string | number): string {
  return String(value).replace(/\d/g, (d) => persianDigits[Number(d)] ?? d);
}

export function toLatinDigits(value: string): string {
  return value
    .replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));
}

/** Round any Rial amount UP (away from zero) to whole Tomans (multiples of 10 Rial). */
export function ceilRialToWholeToman(rial: number): number {
  if (!Number.isFinite(rial) || rial === 0) return 0;
  const sign = rial < 0 ? -1 : 1;
  return sign * Math.ceil(Math.abs(rial) / 10) * 10;
}

/** Convert Rial to whole Toman integer rounded UP — never returns decimals. */
export function toToman(rial: number): number {
  if (!Number.isFinite(rial) || rial === 0) return 0;
  const sign = rial < 0 ? -1 : 1;
  return sign * Math.ceil(Math.abs(rial) / 10);
}

export function formatTomanNumber(rial: number): string {
  const toman = toToman(rial);
  const abs = Math.abs(toman);
  const formatted = abs.toLocaleString("en-US", { maximumFractionDigits: 0 });
  return `${toman < 0 ? "-" : ""}${toPersianDigits(formatted)}`;
}

export function formatToman(rial: number): string {
  return `${formatTomanNumber(rial)} تومان`;
}

export function formatPersianInt(value: number): string {
  return toPersianDigits(
    Math.ceil(value).toLocaleString("en-US", { maximumFractionDigits: 0 }),
  );
}

export function formatPersianMoneyLive(raw: string): string {
  const ascii = toLatinDigits(raw).replace(/[^\d]/g, "");
  if (!ascii) return "";
  const formatted = Number(ascii).toLocaleString("en-US", {
    maximumFractionDigits: 0,
  });
  return toPersianDigits(formatted);
}

export function tomanInputToRial(raw: FormDataEntryValue | string | null): number {
  const text = toLatinDigits(String(raw ?? ""))
    .replace(/[,٬\s_]/g, "")
    .replace(/[٫/]/g, ".")
    .trim();
  if (!text) return 0;
  if (!/^\d+(?:\.\d+)?$/.test(text)) {
    throw new Error("مبلغ معتبر نیست.");
  }
  const num = Number(text);
  if (!Number.isFinite(num) || num < 0) {
    throw new Error("مبلغ معتبر نیست.");
  }
  const rial = Math.ceil(num) * 10;
  if (!Number.isSafeInteger(rial)) {
    throw new Error("مبلغ بیش از حد مجاز است.");
  }
  return rial;
}
