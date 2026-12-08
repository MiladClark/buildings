"use client";

import { useState } from "react";
import { Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { FieldHint } from "@/components/ui/field-hint";
import { ActionForm } from "./forms";
import { MoneyInput } from "./money-input";
import { saveOpeningBalances } from "@/lib/actions/opening-balances";
import {
  tomanInputToRial,
  toToman,
  toPersianDigits as fa,
} from "@/lib/format/money";

type UnitRow = {
  id: string;
  label: string;
  name: string;
  /** Positive = opening debt, Negative = opening credit, 0 = none */
  initialBalanceRial: number;
};

type BalanceKind = "zero" | "debt" | "credit";

function toInputText(rial: number) {
  const abs = Math.abs(rial);
  if (!abs) return "";
  return toToman(abs).toLocaleString("en-US", { maximumFractionDigits: 0 });
}

export function OpeningBalancesForm({
  openingBalanceRial,
  units,
}: {
  openingBalanceRial: number;
  units: UnitRow[];
}) {
  const [fundSign, setFundSign] = useState<"positive" | "negative">(
    openingBalanceRial < 0 ? "negative" : "positive",
  );
  const [fundText, setFundText] = useState(() =>
    toInputText(openingBalanceRial),
  );
  const [unitStates, setUnitStates] = useState<
    Record<string, { kind: BalanceKind; text: string }>
  >(() =>
    Object.fromEntries(
      units.map((u) => [
        u.id,
        {
          kind:
            u.initialBalanceRial > 0
              ? "debt"
              : u.initialBalanceRial < 0
                ? "credit"
                : "zero",
          text: toInputText(u.initialBalanceRial),
        },
      ]),
    ),
  );

  const parseRial = (text: string) => {
    const clean = text.trim();
    if (!clean) return 0;
    return tomanInputToRial(clean);
  };

  return (
    <section className="panel p-6">
      <div className="mb-5 flex items-center gap-2">
        <Wallet size={18} className="text-primary" />
        <h2 className="panel-title">موجودی اولیه صندوق و مانده قبلی واحدها</h2>
        <FieldHint title="شروع حسابداری از وسط سال" label="توضیح مانده اولیه">
          اگر پیش از استفاده از برنامه، صندوق ساختمان موجودی داشته یا برخی
          واحدها بدهی یا بستانکاری قبلی دارند، یک‌بار اینجا ثبت کنید.
          بستانکاری‌های اولیه بدون دوگانه‌شماری در موجودی نقدی صندوق، به اعتبار
          آزاد واحدها اضافه می‌شوند.
        </FieldHint>
      </div>

      <ActionForm
        className="space-y-5"
        success="موجودی اولیه صندوق و مانده واحدها ذخیره شد."
        action={async () => {
          const fundAbs = parseRial(fundText);
          const signedFund = fundSign === "negative" ? -fundAbs : fundAbs;
          const payload = units.map((u) => {
            const st = unitStates[u.id] ?? { kind: "zero", text: "" };
            const amt = st.kind === "zero" ? 0 : parseRial(st.text);
            return {
              unitId: u.id,
              balanceRial:
                st.kind === "debt" ? amt : st.kind === "credit" ? -amt : 0,
            };
          });
          await saveOpeningBalances({
            openingBalanceRial: signedFund,
            units: payload,
          });
        }}
      >
        <div className="grid gap-4 rounded-xl border border-border bg-secondary/40 p-4 sm:grid-cols-[160px_minmax(0,1fr)]">
          <div className="form-field">
            <label htmlFor="opening-fund-sign">وضعیت صندوق اولیه</label>
            <Select
              id="opening-fund-sign"
              value={fundSign}
              onValueChange={(v) => setFundSign(v as "positive" | "negative")}
            >
              <option value="positive">موجودی مثبت</option>
              <option value="negative">کسری صندوق</option>
            </Select>
          </div>
          <div className="form-field">
            <label htmlFor="opening-fund-amount">
              مبلغ موجودی اولیه صندوق (تومان)
            </label>
            <MoneyInput
              id="opening-fund-amount"
              value={fundText}
              onChange={(e) => setFundText(e.target.value)}
              placeholder="مثلاً ۱۰٬۰۰۰٬۰۰۰"
            />
          </div>
        </div>

        {units.length > 0 && (
          <div className="space-y-2">
            <p className="text-xs font-medium text-muted-foreground">
              مانده قبلی هر واحد (اختیاری)
            </p>
            <div className="max-h-72 divide-y divide-border overflow-y-auto rounded-xl border border-border">
              {units.map((u) => {
                const st = unitStates[u.id] ?? { kind: "zero", text: "" };
                return (
                  <div
                    key={u.id}
                    className="grid grid-cols-1 items-center gap-3 px-4 py-3 sm:grid-cols-[minmax(0,1fr)_130px_160px]"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold">
                        واحد {fa(u.label)} · {u.name}
                      </p>
                    </div>
                    <Select
                      aria-label={`وضعیت اولیه واحد ${fa(u.label)}`}
                      value={st.kind}
                      onValueChange={(v) =>
                        setUnitStates((prev) => ({
                          ...prev,
                          [u.id]: {
                            kind: v as BalanceKind,
                            text: v === "zero" ? "" : prev[u.id]?.text ?? "",
                          },
                        }))
                      }
                    >
                      <option value="zero">بدون مانده</option>
                      <option value="debt">بدهکار</option>
                      <option value="credit">بستانکار</option>
                    </Select>
                    <MoneyInput
                      aria-label={`مبلغ اولیه واحد ${fa(u.label)}`}
                      disabled={st.kind === "zero"}
                      placeholder="مبلغ (تومان)"
                      value={st.text}
                      onChange={(e) =>
                        setUnitStates((prev) => ({
                          ...prev,
                          [u.id]: {
                            kind: prev[u.id]?.kind ?? "debt",
                            text: e.target.value,
                          },
                        }))
                      }
                      className="!h-9 !min-h-9 text-xs"
                    />
                  </div>
                );
              })}
            </div>
          </div>
        )}

        <Button type="submit" variant="outline">
          ذخیره موجودی و مانده‌های اولیه
        </Button>
      </ActionForm>
    </section>
  );
}
