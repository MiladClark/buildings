import { and, eq, isNull } from "drizzle-orm";
import { allocatePeriodCharges } from "@/lib/billing/engine";
import { receivableExpenses, usesChargeFund } from "./charge-model";
import {
  applyAvailableCredit,
  loadSettlementData,
  reconcileDraftPayments,
  syncInvoicePayments,
} from "./settlement-store";
import { buildSettlementState } from "./settlement-state";
import { jalaliMonthSpan } from "@/lib/format/jalali";
import { db } from "@/lib/db";
import { notifyUnitAccounts } from "./notifications";
import {
  billingPeriod,
  expenseCategory,
  expenseLine,
  invoiceLineItem,
  periodSnapshot,
  unit,
  unitInvoice,
  periodChargePlan,
} from "@/lib/db/schema";
import {
  ensureMonthlyChargeCategory,
  periodChargeCategories,
} from "./monthly-charge";

export async function finalizeBillingPeriod(periodId: string) {
  return db.transaction(async (tx) => {
    const period = await tx.query.billingPeriod.findFirst({
      where: eq(billingPeriod.id, periodId),
    });
    if (!period || period.deletedAt || period.status !== "draft")
      throw new Error("این دوره قبلاً نهایی شده است.");
    const building = await tx.query.building.findFirst({
      where: (b, { eq }) => eq(b.id, period.buildingId),
    });
    if (!building) throw new Error("ساختمان پیدا نشد.");
    const units = await tx.query.unit.findMany({
      where: and(
        eq(unit.buildingId, period.buildingId),
        isNull(unit.deletedAt),
      ),
      orderBy: (u, { asc }) => [asc(u.sortOrder), asc(u.label)],
    });
    if (!units.length) throw new Error("ابتدا واحدهای ساختمان را ثبت کنید.");
    const plan = await tx.query.periodChargePlan.findFirst({
      where: eq(periodChargePlan.periodId, periodId),
    });
    if ((plan?.manualMonthlyRial ?? 0) > 0)
      await ensureMonthlyChargeCategory(tx, period.buildingId);
    const allCategories = periodChargeCategories(
      await tx.query.expenseCategory.findMany({
        where: eq(expenseCategory.buildingId, period.buildingId),
      }),
      plan?.manualMonthlyRial,
      building.fundIncludeEmpty,
    );
    const recordedExpenses = await tx.query.expenseLine.findMany({
      where: and(
        eq(expenseLine.periodId, periodId),
        isNull(expenseLine.deletedAt),
      ),
    });
    const fund = usesChargeFund(period, plan?.manualMonthlyRial);
    const expenses = receivableExpenses(allCategories, recordedExpenses, fund);
    const categories = allCategories.filter(
      (c) => c.active || expenses.some((e) => e.categoryId === c.id),
    );
    if (
      !expenses.length &&
      !(fund && recordedExpenses.length) &&
      !categories.some(
        (c) =>
          c.allocationMethod === "fixed_per_unit" &&
          (c.fixedMonthlyAmount ?? 0) > 0,
      )
    )
      throw new Error("ابتدا هزینه‌های دوره را ثبت کنید.");
    const snapshots = units.map((u) => ({
      unitId: u.id,
      label: u.label,
      occupantCount: u.occupantCount,
      temporarilyAbsent: u.temporarilyAbsent,
      areaSqm: u.areaSqm,
      status: u.status,
      blockName: u.blockName,
      chargeWeight: u.chargeWeight,
      usageType: u.usageType,
    }));
    const flags = (building.featureFlags ?? {}) as {
      mixedAreaPercent?: number;
      mixedPersonPercent?: number;
    };
    const preview = allocatePeriodCharges(snapshots, categories, expenses, {
      perUnitIncludeEmpty: building.perUnitIncludeEmpty,
      fundIncludeEmpty: building.fundIncludeEmpty,
      periodMonths: jalaliMonthSpan(period.startDate, period.endDate),
      mixedAreaPercent: flags.mixedAreaPercent,
      mixedPersonPercent: flags.mixedPersonPercent,
    });
    await reconcileDraftPayments(tx, period.buildingId);
    const beforeData = await loadSettlementData(tx, period.buildingId);
    // Compute historical previous balance only from chronologically earlier periods.
    const priorPeriodIds = new Set(
      beforeData.periods
        .filter(
          (p) =>
            p.id !== periodId &&
            p.status !== "draft" &&
            (p.isOpening || p.startDate.getTime() < period.startDate.getTime()),
        )
        .map((p) => p.id),
    );
    const priorState = buildSettlementState({
      ...beforeData,
      periods: beforeData.periods.filter((p) => priorPeriodIds.has(p.id)),
      invoices: beforeData.invoices.filter((i) => priorPeriodIds.has(i.periodId)),
    });
    const accountsBeforeIssue = priorState.accounts;

    // Verify every non-excluded shared expense category was allocated to at least one unit.
    const sharedByCat = new Map<string, number>();
    for (const e of expenses) {
      const c = categories.find((cat) => cat.id === e.categoryId);
      if (
        !c ||
        c.allocationMethod === "excluded" ||
        c.allocationMethod === "fixed_per_unit"
      )
        continue;
      sharedByCat.set(c.id, (sharedByCat.get(c.id) ?? 0) + e.amountRial);
    }
    for (const [catId, expected] of sharedByCat) {
      const allocated = preview.lines
        .filter((l) => l.categoryId === catId)
        .reduce((s, l) => s + l.amountRial, 0);
      if (allocated < expected) {
        const cat = categories.find((c) => c.id === catId);
        if (cat?.allocationMethod === "per_area")
          throw new Error(
            `برای تقسیم «${cat.name}» بر اساس متراژ، متراژ واحدهای مشمول را وارد کنید.`,
          );
        throw new Error(
          "هزینه‌ای بدون سهم مانده است؛ تعداد نفرات و وضعیت واحدها را بررسی کنید.",
        );
      }
    }

    const claimed = await tx
      .update(billingPeriod)
      .set({
        status: "finalized",
        finalizedAt: new Date(),
        chargeModel: fund ? "fund" : "direct",
      })
      .where(
        and(eq(billingPeriod.id, periodId), eq(billingPeriod.status, "draft")),
      )
      .returning({ id: billingPeriod.id });
    if (!claimed.length) throw new Error("این دوره قبلاً نهایی شده است.");
    for (const u of units) {
      await tx.insert(periodSnapshot).values({
        id: crypto.randomUUID(),
        periodId,
        unitId: u.id,
        occupantCount: u.occupantCount,
        temporarilyAbsent: u.temporarilyAbsent,
        areaSqm: u.areaSqm ?? null,
        status: u.status,
      });
      const previousBalance =
        accountsBeforeIssue.find((a) => a.unitId === u.id)?.balanceRial ?? 0;
      const subtotal = preview.byUnit[u.id]?.totalRial ?? 0;
      const id = crypto.randomUUID();
      await tx.insert(unitInvoice).values({
        id,
        periodId,
        unitId: u.id,
        subtotalRial: subtotal,
        previousBalanceRial: previousBalance,
        totalRial: subtotal,
        paidRial: 0,
        balanceRial: subtotal,
      });
      for (const [index, line] of (preview.byUnit[u.id]?.lines ?? []).entries())
        await tx.insert(invoiceLineItem).values({
          id: crypto.randomUUID(),
          invoiceId: id,
          categoryId: line.categoryId,
          title: line.categoryName,
          basis: line.basis,
          payerRole: line.payerRole,
          amountRial: line.amountRial,
          sortOrder: index,
        });
    }
    for (const u of units) {
      const state = buildSettlementState(
        await loadSettlementData(tx, period.buildingId),
      );
      await applyAvailableCredit(
        tx,
        period.buildingId,
        u.id,
        state.shares.filter(
          (s) => s.unitId === u.id && s.periodId === periodId,
        ),
      );
    }
    await syncInvoicePayments(tx, period.buildingId);
    await notifyUnitAccounts(
      tx,
      period.buildingId,
      units.map((u) => u.id),
      "فیش شارژ جدید",
      `فیش «${period.title}» صادر شد. مانده و جزئیات آن در فیش‌های من به‌روز است.`,
      "invoice",
    );
    return preview;
  });
}
