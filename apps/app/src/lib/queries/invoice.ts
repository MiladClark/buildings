import { getSession, getMembershipForUser } from "@/lib/session";
import { getFinanceData } from "./finance";
import { invoiceExportSummary } from "@/lib/export/invoice-summary";
import { invoiceRecipient } from "@/lib/export/invoice-recipient";
import {
  explainDraftInvoice,
  explainInvoice,
} from "@/lib/export/invoice-explanation";
import { allocatePeriodCharges } from "@/lib/billing/engine";
import { receivableExpenses, usesChargeFund } from "@/lib/billing/charge-model";
import { periodChargeCategories } from "@/lib/billing/monthly-charge";
import { jalaliMonthSpan } from "@/lib/format/jalali";
import { db } from "@/lib/db";
import { periodChargePlan, periodSnapshot } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

export async function getInvoiceExportData(invoiceId: string) {
  const session = await getSession();
  if (!session) return null;
  const member = await getMembershipForUser(session.user.id);
  if (!member) return null;
  const data = await getFinanceData(member.buildingId);
  const found = data.invoices.find(
    (r) =>
      r.invoice.id === invoiceId &&
      r.period.status !== "draft" &&
      (member.role === "manager" || r.invoice.unitId === member.unitId),
  );
  if (!found || !data.settings) return null;
  const ownUnit = data.units.find((u) => u.id === found.invoice.unitId);
  if (!ownUnit) return null;
  const lines = data.invoiceLines
    .filter((l) => l.invoiceId === invoiceId)
    .sort((a, b) => a.sortOrder - b.sortOrder || a.id.localeCompare(b.id));
  const snapshots = await db
    .select()
    .from(periodSnapshot)
    .where(eq(periodSnapshot.periodId, found.period.id));
  return {
    isDraft: false,
    fund: found.period.chargeModel === "fund",
    building: data.settings,
    invoice: found.invoice,
    period: found.period,
    unit: ownUnit,
    recipient: invoiceRecipient(ownUnit),
    explanation: explainInvoice(data, invoiceId, snapshots),
    ...invoiceExportSummary(lines, found.invoice.totalRial),
  };
}

/** Generate printable PDF/PNG invoice data for ANY period (draft OR finalized). */
export async function getPeriodUnitInvoiceExportData(
  periodId: string,
  unitId: string,
) {
  const session = await getSession();
  if (!session) return null;
  const member = await getMembershipForUser(session.user.id);
  if (!member) return null;
  if (member.role !== "manager" && member.unitId !== unitId) return null;
  const data = await getFinanceData(member.buildingId);
  const period = data.periods.find((p) => p.id === periodId && !p.deletedAt);
  if (!period || !data.settings) return null;

  // If finalized, use the immutable finalized invoice snapshot.
  if (period.status !== "draft") {
    const found = data.invoices.find(
      (r) => r.invoice.periodId === periodId && r.invoice.unitId === unitId,
    );
    if (!found) return null;
    return getInvoiceExportData(found.invoice.id);
  }

  const ownUnit = data.units.find((u) => u.id === unitId && !u.deletedAt);
  if (!ownUnit) return null;
  const plan = await db.query.periodChargePlan.findFirst({
    where: eq(periodChargePlan.periodId, periodId),
  });
  const fund = usesChargeFund(period, plan?.manualMonthlyRial);
  const periodExpenses = data.expenses
    .filter((r) => r.expense.periodId === periodId)
    .map((r) => r.expense);
  const expenses = receivableExpenses(data.categories, periodExpenses, fund);
  const categories = periodChargeCategories(
    data.categories,
    plan?.manualMonthlyRial,
    data.settings.fundIncludeEmpty ?? true,
  ).filter((c) => c.active || expenses.some((e) => e.categoryId === c.id));
  const activeUnits = data.units.filter((u) => !u.deletedAt);
  const flags = (data.settings.featureFlags ?? {}) as {
    mixedAreaPercent?: number;
    mixedPersonPercent?: number;
  };
  const preview = allocatePeriodCharges(
    activeUnits.map((u) => ({ ...u, unitId: u.id })),
    categories,
    expenses,
    {
      perUnitIncludeEmpty: data.settings.perUnitIncludeEmpty,
      fundIncludeEmpty: data.settings.fundIncludeEmpty,
      periodMonths: jalaliMonthSpan(period.startDate, period.endDate),
      mixedAreaPercent: flags.mixedAreaPercent,
      mixedPersonPercent: flags.mixedPersonPercent,
    },
  );
  const unitPreview = preview.byUnit[unitId] ?? {
    totalRial: 0,
    residentTotalRial: 0,
    ownerTotalRial: 0,
    lines: [],
  };
  const draftShares = data.settlement.shares.filter(
    (s) => s.unitId === unitId && s.periodId === periodId,
  );
  const paidRial = draftShares.reduce((s, r) => s + r.paidRial, 0);
  const totalRial = unitPreview.totalRial;
  const balanceRial = Math.max(0, totalRial - paidRial);
  const syntheticLines = unitPreview.lines.map((l, index) => ({
    id: `draft-${index}`,
    invoiceId: `draft-${periodId}-${unitId}`,
    categoryId: l.categoryId,
    title: l.categoryName,
    basis: l.basis,
    payerRole: l.payerRole,
    amountRial: l.amountRial,
    sortOrder: index,
  }));

  return {
    isDraft: true,
    fund,
    building: data.settings,
    invoice: {
      id: `draft-${periodId}-${unitId}`,
      periodId,
      unitId,
      subtotalRial: totalRial,
      previousBalanceRial: 0,
      totalRial,
      paidRial,
      legacyPaidRial: 0,
      balanceRial,
      createdAt: new Date(),
    },
    period: {
      ...period,
      title: `${period.title} (پیش‌فاکتور)`,
    },
    unit: ownUnit,
    recipient: invoiceRecipient(ownUnit),
    explanation: explainDraftInvoice(data, period, unitId, preview, fund),
    ...invoiceExportSummary(syntheticLines, totalRial),
  };
}
