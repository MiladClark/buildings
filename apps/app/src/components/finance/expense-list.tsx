"use client";
import { Select } from "@/components/ui/select";

import { useState } from "react";
import { DataGrid } from "@/components/finance/data-grid";
import { ExpenseActions } from "./expense-actions";

import { formatJalaliDate } from "@/lib/format/jalali";
import type { UtilityBill } from "@/lib/billing/utility-bill";

type ExpenseRow = {
  utilityBill?: UtilityBill | null;
  coverageMonths?: number | null;
  billingTreatment?: "auto" | "separate";
  includeEmptyUnits?: boolean | null;
  payerRole?: "resident" | "owner" | null;
  fund?: boolean;
  id: string;
  periodId: string;
  maintenanceTicketId: string | null;
  ticketTitle: string;
  category: string;
  categoryId: string;
  description: string;
  amount: number;
  date: string;
  method: string;
  period: string;
  draft: boolean;
  standaloneId?: string;
};

export function ExpenseList({
  rows,
  categoryOptions,
  tickets,
}: {
  rows: ExpenseRow[];
  categoryOptions: { id: string; name: string }[];
  tickets: { id: string; title: string }[];
}) {
  const [selectedCategory, setCategory] = useState("all");
  const [scope, setScope] = useState("all");
  const categories = [...new Set(rows.map((r) => r.category))];
  const category = categories.includes(selectedCategory)
    ? selectedCategory
    : "all";
  const filtered = rows
    .filter(
      (r) =>
        (category === "all" || r.category === category) &&
        (scope === "all" ||
          (scope === "independent" ? !r.periodId : Boolean(r.periodId))),
    )
    .map((r) => ({
      ...r,
      dateLabel: formatJalaliDate(new Date(r.date)),
      basis:
        r.method === "per_person"
          ? "بر اساس نفرات"
          : r.method === "per_area"
            ? "بر اساس متراژ"
            : r.method === "fixed_per_unit"
              ? "مبلغ ثابت"
              : "مساوی واحدها",
    }));

  return (
    <section className="panel">
      <div className="panel-head flex-wrap gap-3">
        <div>
          <h2 className="panel-title">همه هزینه‌ها</h2>
          <p className="panel-subtitle">هزینه‌های ثبت‌شده در دوره‌ها و مستقل</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Select
            aria-label="محل ثبت هزینه"
            value={scope}
            onValueChange={setScope}
          >
            <option value="all">همه هزینه‌ها</option>
            <option value="independent">مستقل (خارج از دوره)</option>
            <option value="period">داخل دوره</option>
          </Select>
          <Select
            aria-label="فیلتر دسته هزینه"
            value={category}
            onValueChange={(value) => setCategory(value)}
            className="text-xs"
          >
            <option value="all">تمام دسته‌ها</option>
            {categories.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </Select>
        </div>
      </div>
      <DataGrid
        data={filtered}
        getRowId={(r) => `${r.standaloneId ?? ""}-${r.id}`}
        filename="building-expenses"
        searchPlaceholder="جست‌وجوی هزینه یا دوره..."
        mobile={{
          title: "description",
          subtitle: "category",
          amount: "amount",
          details: ["period", "dateLabel", "basis"],
        }}
        columns={[
          { key: "description", label: "شرح" },
          { key: "category", label: "دسته" },
          { key: "period", label: "محل ثبت" },
          { key: "dateLabel", label: "تاریخ" },
          { key: "basis", label: "تقسیم" },
          { key: "amount", label: "مبلغ", type: "money" },
        ]}
        renderAction={(r) => (
          <ExpenseActions
            fund={r.fund}
            standaloneId={r.standaloneId}
            expense={{
              billingTreatment: r.billingTreatment,
              coverageMonths: r.coverageMonths,
              utilityBill: r.utilityBill,
              includeEmptyUnits: r.includeEmptyUnits,
              payerRole: r.payerRole,
              id: r.id,
              categoryId: r.categoryId,
              amount: r.amount,
              description: r.description,
              date: r.date,
              draft: r.draft,
              maintenanceTicketId: r.maintenanceTicketId,
            }}
            tickets={tickets}
            categories={categoryOptions}
            links={[
              ...(r.periodId
                ? [{ label: "مشاهده دوره", href: `/manager/periods/${r.periodId}` }]
                : []),
              ...(r.maintenanceTicketId
                ? [
                    {
                      label: "درخواست مرتبط",
                      href: `/manager/maintenance?ticket=${r.maintenanceTicketId}`,
                    },
                  ]
                : []),
            ]}
          />
        )}
      />
    </section>
  );
}
