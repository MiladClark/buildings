"use client";
import { RowActions } from "@/components/ui/row-actions";
import { Eye, FileText, Image as ImageIcon } from "lucide-react";
import { DataGrid } from "@/components/finance/data-grid";
import { FormModal } from "@/components/finance/forms";
import { Button } from "@/components/ui/button";
import { FieldHint } from "@/components/ui/field-hint";
import { formatToman, toPersianDigits as fa } from "@/lib/format/money";

export function PeriodUnits({
  periodId,
  rows,
  finalized,
}: {
  periodId: string;
  rows: {
    id: string;
    label: string;
    name: string;
    total: number;
    ownerTotal?: number;
    residentTotal?: number;
    balance: number;
    invoiceId: string | null;
    lines: {
      name: string;
      basis: string;
      amount: number;
      payerRole?: "resident" | "owner";
    }[];
  }[];
  finalized: boolean;
}) {
  const data = rows.map((r) => ({ ...r, unit: `واحد ${fa(r.label)}` }));
  const hasOwnerSplit = rows.some((r) => (r.ownerTotal ?? 0) > 0);

  return (
    <section className="panel">
      <div className="panel-head">
        <div>
          <div className="flex items-center gap-1.5">
            <h2 className="panel-title">
              {finalized ? "فیش‌های صادرشده" : "پیش‌فاکتور واحدها"}
            </h2>
            <FieldHint label="صدور فاکتور پیش‌نویس">
              {finalized
                ? "مبالغ در لحظه نهایی‌سازی ثابت شده‌اند و برای هر واحد PDF و تصویر آماده است."
                : "حتی پیش از نهایی‌سازی، می‌توانید فاکتور PDF یا تصویر هر واحد را تولید و ارسال کنید."}
            </FieldHint>
          </div>
          <p className="panel-subtitle">
            {finalized
              ? "دانلود PDF و تصویر رسمی هر واحد"
              : "آماده دانلود PDF و تصویر بدون نیاز به نهایی‌سازی"}
          </p>
        </div>
      </div>
      <DataGrid
        data={data}
        getRowId={(r) => r.id}
        filename="period-invoices"
        searchPlaceholder="جست‌وجوی واحد..."
        columns={[
          { key: "unit", label: "واحد" },
          { key: "name", label: "طرف حساب" },
          { key: "total", label: "جمع سهم دوره", type: "money" },
          ...(hasOwnerSplit
            ? [
                {
                  key: "ownerTotal" as const,
                  label: "سهم مالک",
                  type: "money" as const,
                },
              ]
            : []),
          { key: "balance", label: "مانده دوره", type: "money" },
        ]}
        renderAction={(r) => {
          const pdfHref = r.invoiceId
            ? `/api/export/invoice/${r.invoiceId}/pdf`
            : `/api/export/period/${periodId}/unit/${r.id}/pdf`;
          const pngHref = r.invoiceId
            ? `/api/export/invoice/${r.invoiceId}/png`
            : `/api/export/period/${periodId}/unit/${r.id}/png`;
          return (
            <div className="flex items-center gap-1">
              <Button asChild size="icon" variant="ghost">
                <a
                  href={pdfHref}
                  title={`دانلود PDF واحد ${fa(r.label)}`}
                  aria-label={`دریافت PDF واحد ${fa(r.label)}`}
                >
                  <FileText size={15} />
                </a>
              </Button>
              <Button asChild size="icon" variant="ghost">
                <a
                  href={pngHref}
                  title={`دانلود تصویر واحد ${fa(r.label)}`}
                  aria-label={`دریافت تصویر واحد ${fa(r.label)}`}
                >
                  <ImageIcon size={15} />
                </a>
              </Button>
              <RowActions
                label={`عملیات واحد ${fa(r.label)}`}
                items={[
                  {
                    label: `ریز محاسبه واحد ${fa(r.label)}`,
                    dialog: (
                      <FormModal
                        title={`ریز محاسبه واحد ${fa(r.label)}`}
                        description={
                          finalized
                            ? "جزئیات ثبت‌شده در فیش رسمی این دوره."
                            : "جزئیات پیش‌فاکتور فعلی این دوره (قابل ارسال پیش از نهایی‌سازی)."
                        }
                        trigger={
                          <Button
                            size="icon"
                            variant="ghost"
                            aria-label={`جزئیات محاسبه واحد ${fa(r.label)}`}
                          >
                            <Eye size={16} />
                          </Button>
                        }
                      >
                        <div>
                          {r.lines.map((l, i) => (
                            <div
                              key={i}
                              className="flex items-center justify-between gap-3 border-b border-border py-3.5"
                            >
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-2">
                                  <p className="text-sm font-medium">{l.name}</p>
                                  {l.payerRole === "owner" && (
                                    <span className="status status-warning">
                                      سهم مالک
                                    </span>
                                  )}
                                </div>
                                {l.basis && (
                                  <p className="mt-1 text-xs text-muted-foreground">
                                    {l.basis}
                                  </p>
                                )}
                              </div>
                              <span className="shrink-0 text-xs font-medium">
                                {formatToman(l.amount)}
                              </span>
                            </div>
                          ))}
                          {(r.ownerTotal ?? 0) > 0 && (
                            <div className="mt-4 space-y-1.5 rounded-xl bg-muted/60 p-3.5 text-xs">
                              <p className="flex justify-between">
                                <span className="text-muted-foreground">
                                  سهم ساکن (جاری)
                                </span>
                                <strong>
                                  {formatToman(
                                    r.residentTotal ??
                                      r.total - (r.ownerTotal ?? 0),
                                  )}
                                </strong>
                              </p>
                              <p className="flex justify-between">
                                <span className="text-muted-foreground">
                                  سهم مالک (عمرانی)
                                </span>
                                <strong>
                                  {formatToman(r.ownerTotal ?? 0)}
                                </strong>
                              </p>
                            </div>
                          )}
                          <p className="mt-5 flex justify-between text-sm font-bold">
                            <span>جمع سهم دوره</span>
                            <span>{formatToman(r.total)}</span>
                          </p>
                          <div className="mt-4 flex flex-wrap gap-2 border-t border-border pt-4">
                            <Button asChild size="sm" variant="outline">
                              <a href={pdfHref}>
                                <FileText size={14} />
                                دانلود PDF
                              </a>
                            </Button>
                            <Button asChild size="sm" variant="outline">
                              <a href={pngHref}>
                                <ImageIcon size={14} />
                                دانلود تصویر
                              </a>
                            </Button>
                          </div>
                        </div>
                      </FormModal>
                    ),
                  },
                  {
                    label: `دریافت PDF واحد ${fa(r.label)}`,
                    href: pdfHref,
                  },
                  {
                    label: `دریافت تصویر واحد ${fa(r.label)}`,
                    href: pngHref,
                  },
                ]}
              />
            </div>
          );
        }}
      />
    </section>
  );
}
