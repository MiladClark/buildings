"use client";
import { Download, Image as ImageIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { RowActions } from "@/components/ui/row-actions";
import { DataGrid } from "@/components/finance/data-grid";
import { formatJalaliDate } from "@/lib/format/jalali";

export function InvoiceHistory({
  rows,
}: {
  rows: {
    id: string;
    period: string;
    total: number;
    paid: number;
    balance: number;
    due: string | null;
    draft?: boolean;
    pdfHref?: string;
    pngHref?: string;
  }[];
}) {
  return (
    <section className="panel">
      <div className="panel-head">
        <h2 className="panel-title">تاریخچه فیش‌ها</h2>
        <p className="text-xs text-muted-foreground">تمام مبالغ به تومان</p>
      </div>
      <DataGrid
        data={rows.map((r) => ({
          ...r,
          dueLabel: r.due ? formatJalaliDate(new Date(r.due)) : "تعیین نشده",
          status: r.draft
            ? "پیش‌فاکتور"
            : r.balance > 0
              ? "بدهکار"
              : "تسویه‌شده",
          pdfUrl: r.pdfHref ?? `/api/export/invoice/${r.id}/pdf`,
          pngUrl: r.pngHref ?? `/api/export/invoice/${r.id}/png`,
        }))}
        getRowId={(r) => r.id}
        columns={[
          { key: "period", label: "دوره" },
          { key: "total", label: "شارژ دوره", type: "money" },
          { key: "paid", label: "پرداخت‌شده", type: "money" },
          { key: "balance", label: "مانده", type: "money" },
          { key: "dueLabel", label: "سررسید" },
          { key: "status", label: "وضعیت", type: "status" },
        ]}
        filename="my-invoices"
        mobile={{
          title: "period",
          status: "status",
          amount: "total",
          details: ["paid", "balance", "dueLabel"],
        }}
        renderMobileAction={(r) => (
          <div className="grid w-full grid-cols-2 gap-2">
            <Button asChild variant="outline" size="sm" className="w-full">
              <a href={r.pdfUrl} aria-label={`دریافت PDF ${r.period}`}>
                <Download size={14} aria-hidden="true" />
                دریافت PDF
              </a>
            </Button>
            <Button asChild variant="ghost" size="sm" className="w-full">
              <a href={r.pngUrl} aria-label={`دریافت تصویر ${r.period}`}>
                <ImageIcon size={14} aria-hidden="true" />
                تصویر فیش
              </a>
            </Button>
          </div>
        )}
        emptyTitle="هنوز فیشی ثبت نشده"
        emptyDescription="پس از ثبت هزینه‌های دوره توسط مدیر، فیش یا پیش‌فاکتور شما اینجا قرار می‌گیرد."
        renderAction={(r) => (
          <RowActions
            items={[
              {
                label: `دریافت PDF ${r.period}`,
                href: r.pdfUrl,
              },
              {
                label: `دریافت تصویر ${r.period}`,
                href: r.pngUrl,
              },
            ]}
          />
        )}
      />
    </section>
  );
}
