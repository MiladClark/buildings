import { eq } from "drizzle-orm";
import ExcelJS from "exceljs";
import { NextResponse } from "next/server";

import { db } from "@/lib/db";
import {
  billingPeriod,
  periodChargePlan,
  unit,
  unitInvoice,
} from "@/lib/db/schema";
import { getSession, getMembershipForUser } from "@/lib/session";
import { getFinanceData } from "@/lib/queries/finance";
import { allocatePeriodCharges } from "@/lib/billing/engine";
import { receivableExpenses, usesChargeFund } from "@/lib/billing/charge-model";
import { periodChargeCategories } from "@/lib/billing/monthly-charge";
import { jalaliMonthSpan } from "@/lib/format/jalali";
import { toToman } from "@/lib/format/money";
import {
  attachmentDisposition,
  datedExportFilename,
} from "@/lib/export/filenames";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const session = await getSession();
  if (!session)
    return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  const member = await getMembershipForUser(session.user.id);
  const period = await db.query.billingPeriod.findFirst({
    where: eq(billingPeriod.id, id),
  });
  if (
    !period ||
    period.deletedAt ||
    !member ||
    member.role !== "manager" ||
    member.buildingId !== period.buildingId
  )
    return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });

  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet("شارژ", {
    views: [{ rightToLeft: true }],
  });
  sheet.columns = [
    { header: "واحد", key: "unit", width: 14 },
    { header: "سهم دوره (تومان)", key: "total", width: 20 },
    { header: "پرداخت (تومان)", key: "paid", width: 20 },
    { header: "مانده (تومان)", key: "balance", width: 20 },
  ];

  if (period.status === "draft") {
    const data = await getFinanceData(member.buildingId);
    const plan = await db.query.periodChargePlan.findFirst({
      where: eq(periodChargePlan.periodId, id),
    });
    const fund = usesChargeFund(period, plan?.manualMonthlyRial);
    const periodExpenses = data.expenses
      .filter((r) => r.expense.periodId === id)
      .map((r) => r.expense);
    const expenses = receivableExpenses(data.categories, periodExpenses, fund);
    const categories = periodChargeCategories(
      data.categories,
      plan?.manualMonthlyRial,
      data.settings?.fundIncludeEmpty ?? true,
    ).filter((c) => c.active || expenses.some((e) => e.categoryId === c.id));
    const activeUnits = data.units.filter((u) => !u.deletedAt);
    const flags = (data.settings?.featureFlags ?? {}) as {
      mixedAreaPercent?: number;
      mixedPersonPercent?: number;
    };
    const preview = allocatePeriodCharges(
      activeUnits.map((u) => ({ ...u, unitId: u.id })),
      categories,
      expenses,
      {
        perUnitIncludeEmpty: data.settings?.perUnitIncludeEmpty ?? false,
        fundIncludeEmpty: data.settings?.fundIncludeEmpty ?? true,
        periodMonths: jalaliMonthSpan(period.startDate, period.endDate),
        mixedAreaPercent: flags.mixedAreaPercent,
        mixedPersonPercent: flags.mixedPersonPercent,
      },
    );
    for (const u of activeUnits) {
      const total = preview.byUnit[u.id]?.totalRial ?? 0;
      const paid = data.settlement.shares
        .filter((s) => s.unitId === u.id && s.periodId === id)
        .reduce((sum, s) => sum + s.paidRial, 0);
      sheet.addRow({
        unit: u.label,
        total: toToman(total),
        paid: toToman(paid),
        balance: toToman(Math.max(0, total - paid)),
      });
    }
  } else {
    const rows = await db
      .select({
        invoice: unitInvoice,
        unit,
      })
      .from(unitInvoice)
      .innerJoin(unit, eq(unitInvoice.unitId, unit.id))
      .where(eq(unitInvoice.periodId, id));
    for (const row of rows) {
      sheet.addRow({
        unit: row.unit.label,
        total: toToman(row.invoice.totalRial),
        paid: toToman(row.invoice.paidRial),
        balance: toToman(row.invoice.balanceRial),
      });
    }
  }

  sheet.getRow(1).font = { bold: true };
  const buffer = await workbook.xlsx.writeBuffer();

  return new NextResponse(new Uint8Array(buffer), {
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": attachmentDisposition(
        datedExportFilename(
          period.status === "draft" ? "پیش‌فاکتورهای-دوره" : "فیش‌های-دوره",
          "xlsx",
        ),
      ),
      "Cache-Control": "private, no-store",
    },
  });
}
