"use client";

import type { ComponentProps } from "react";
import { BuildingCalendar } from "@/components/finance/calendar";
import { ExpenseDonut, MoneyTrend } from "@/components/finance/charts";
import { DataGrid } from "@/components/finance/data-grid";

/**
 * Render dashboard visuals directly so charts and tables never stall behind
 * empty IntersectionObserver placeholders.
 */
export function DeferredDashboardCharts({
  timeline,
  categories,
}: {
  timeline: ComponentProps<typeof MoneyTrend>["data"];
  categories: ComponentProps<typeof ExpenseDonut>["data"];
}) {
  return (
    <div className="grid items-stretch gap-5 xl:grid-cols-[1.85fr_1fr]">
      <MoneyTrend data={timeline} />
      <ExpenseDonut data={categories} />
    </div>
  );
}

export function DeferredDataGrid<T extends Record<string, unknown>>(
  props: ComponentProps<typeof DataGrid<T>>,
) {
  return <DataGrid {...props} />;
}

export function DeferredCalendar(
  props: ComponentProps<typeof BuildingCalendar>,
) {
  return <BuildingCalendar {...props} />;
}

export function DeferredMoneyTrend(props: ComponentProps<typeof MoneyTrend>) {
  return <MoneyTrend {...props} />;
}
