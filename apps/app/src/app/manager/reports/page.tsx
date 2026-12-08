import Link from "next/link";
import { CalendarDays, Download } from "lucide-react";
import { DeferredMoneyTrend } from "@/components/finance/lazy-section";
import { PeriodChargePlanningCards } from "@/components/finance/period-charge-planning";
import { Button } from "@/components/ui/button";
import { dashboardData, getFinanceData } from "@/lib/queries/finance";
import { getPeriodChargePlan } from "@/lib/queries/charge-plan";
import { requireManager } from "@/lib/session";
import { TreasurySummary } from "@/components/finance/treasury";

export default async function ReportsPage() {
  const { member } = await requireManager();
  const data = await getFinanceData(member.buildingId);
  const period = data.periods.find((p) => !p.deletedAt && !p.isOpening);
  const plan = period
    ? await getPeriodChargePlan(member.buildingId, period.id, data)
    : null;

  return (
    <div className="space-y-6">
      <div className="page-heading">
        <div>
          <h1>گزارش و تقویم مالی</h1>
          <p>تحلیل جریان نقدی، برآورد شارژ پایه و سررسیدهای ساختمان</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button asChild variant="outline" size="sm">
            <Link href="/manager/calendar">
              <CalendarDays size={15} />
              تقویم سررسیدها
            </Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <a href="/api/export/finance">
              <Download size={15} />
              خروجی Excel
            </a>
          </Button>
        </div>
      </div>

      <TreasurySummary treasury={data.treasury} />

      {period && plan ? (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-sm font-semibold">{period.title}</h2>
            <Link
              href={`/manager/periods/${period.id}`}
              className="text-xs font-medium text-primary hover:underline"
            >
              مشاهده دوره و ریز هزینه‌ها
            </Link>
          </div>
          <PeriodChargePlanningCards
            periodId={period.id}
            plan={plan}
            finalized={period.status !== "draft"}
          />
        </>
      ) : (
        <section className="panel p-6">
          <p className="text-sm">
            برای برنامه‌ریزی شارژ، ابتدا یک دوره مالی بسازید.
          </p>
          <Button asChild variant="outline" size="sm" className="mt-4">
            <Link href="/manager/periods">دوره‌های مالی</Link>
          </Button>
        </section>
      )}

      <DeferredMoneyTrend data={dashboardData(data).cashTimeline} />
    </div>
  );
}
