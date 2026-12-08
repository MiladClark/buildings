import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";

vi.mock("@/lib/db", async () => {
  const { PGlite } = await import("@electric-sql/pglite");
  const { drizzle } = await import("drizzle-orm/pglite");
  const schema = await import("@/lib/db/schema");
  const client = new PGlite();
  return { db: drizzle(client, { schema }), client };
});

import { db } from "@/lib/db";
import * as schema from "@/lib/db/schema";
import { allocatePeriodCharges } from "./engine";
import { finalizeBillingPeriod } from "./finalize";
import { recordUnitRefund, cancelUnitRefund } from "./refunds";
import { saveOpeningBalancesTx } from "./opening-balances";
import { correctExpense } from "./corrections";
import { insertUnitPayment } from "./settlement-store";
import {
  ensureMonthlyChargeCategory,
  periodChargeCategories,
} from "./monthly-charge";
import { receivableExpenses } from "./charge-model";
import { getFinanceData } from "@/lib/queries/finance";
import { explainDraftInvoice } from "@/lib/export/invoice-explanation";
import { fromJalali, jalaliMonthSpan } from "@/lib/format/jalali";

beforeAll(async () => {
  const { client } = (await import("@/lib/db")) as unknown as {
    client: import("@electric-sql/pglite").PGlite;
  };
  const { drizzle } = await import("drizzle-orm/pglite");
  const { migrate } = await import("drizzle-orm/pglite/migrator");
  await migrate(drizzle(client), { migrationsFolder: "../../packages/db/drizzle/postgresql" });
});

afterAll(async () => {
  const { client } = (await import("@/lib/db")) as unknown as {
    client: import("@electric-sql/pglite").PGlite;
  };
  await client.close();
});

async function setupBuilding() {
  const buildingId = crypto.randomUUID();
  const u1 = crypto.randomUUID();
  const u2 = crypto.randomUUID();
  const uEmpty = crypto.randomUUID();
  const catArea = crypto.randomUUID();
  const catCommon = crypto.randomUUID();
  const catOwner = crypto.randomUUID();

  await db.insert(schema.building).values({
    id: buildingId,
    name: "برج تست",
    fundIncludeEmpty: false,
  });
  await db.insert(schema.unit).values([
    {
      id: u1,
      buildingId,
      label: "۱",
      occupantCount: 2,
      areaSqm: 100,
      status: "occupied",
      ownerName: "مالک یک",
      tenantName: "ساکن یک",
      sortOrder: 1,
    },
    {
      id: u2,
      buildingId,
      label: "۲",
      occupantCount: 3,
      areaSqm: 200,
      status: "owner_occupied",
      ownerName: "مالک دو",
      sortOrder: 2,
    },
    {
      id: uEmpty,
      buildingId,
      label: "۳",
      occupantCount: 0,
      areaSqm: 100,
      status: "empty",
      temporarilyAbsent: true,
      ownerName: "مالک سه",
      sortOrder: 3,
    },
  ]);
  await db.insert(schema.expenseCategory).values([
    {
      id: catArea,
      buildingId,
      name: "عمرانی متراژی",
      slug: "area-capex",
      allocationMethod: "per_area",
      payerRole: "owner",
      includeEmptyUnits: true,
    },
    {
      id: catCommon,
      buildingId,
      name: "برق مشاع",
      slug: "common-electricity",
      allocationMethod: "per_unit",
      payerRole: "resident",
      includeEmptyUnits: false,
    },
    {
      id: catOwner,
      buildingId,
      name: "تعمیر اساسی",
      slug: "major-repair",
      allocationMethod: "per_unit",
      payerRole: "owner",
      includeEmptyUnits: true,
    },
  ]);
  return { buildingId, u1, u2, uEmpty, catArea, catCommon, catOwner };
}

describe("Phase 1 & Phase 3 financial upgrades", () => {
  it("splits per_area proportionally rounded up to whole Tomans and separates owner vs resident shares", () => {
    const preview = allocatePeriodCharges(
      [
        { unitId: "a", label: "۱", occupantCount: 2, areaSqm: 100, status: "occupied" },
        { unitId: "b", label: "۲", occupantCount: 1, areaSqm: 200, status: "occupied" },
        { unitId: "c", label: "۳", occupantCount: 0, areaSqm: 100, status: "empty", temporarilyAbsent: true },
      ],
      [
        {
          id: "capex",
          name: "نمای ساختمان",
          allocationMethod: "per_area",
          payerRole: "owner",
          includeEmptyUnits: true,
        },
        {
          id: "elec",
          name: "برق مشاع",
          allocationMethod: "per_unit",
          payerRole: "resident",
          includeEmptyUnits: false,
        },
      ],
      [
        { categoryId: "capex", amountRial: 10_000_000 },
        { categoryId: "elec", amountRial: 1_000_010 },
      ],
      { perUnitIncludeEmpty: false },
    );

    expect(preview.byUnit.a.ownerTotalRial).toBe(2_500_000);
    expect(preview.byUnit.b.ownerTotalRial).toBe(5_000_000);
    expect(preview.byUnit.c.ownerTotalRial).toBe(2_500_000);
    expect(preview.byUnit.a.residentTotalRial).toBe(500_010);
    expect(preview.byUnit.b.residentTotalRial).toBe(500_010);
    expect(preview.byUnit.c.residentTotalRial).toBe(0);
    for (const l of preview.lines) expect(l.amountRial % 10).toBe(0);
  });

  it("rejects finalizing a per_area expense when no eligible unit has areaSqm", async () => {
    const f = await setupBuilding();
    await db
      .update(schema.unit)
      .set({ areaSqm: null })
      .where(eq(schema.unit.buildingId, f.buildingId));

    const periodId = crypto.randomUUID();
    await db.insert(schema.billingPeriod).values({
      id: periodId,
      buildingId: f.buildingId,
      title: "دوره تست متراژ",
      periodType: "monthly",
      startDate: fromJalali(1405, 8, 1),
      endDate: fromJalali(1405, 8, 30),
    });
    await db.insert(schema.expenseLine).values({
      id: crypto.randomUUID(),
      periodId,
      categoryId: f.catArea,
      amountRial: 4_000_000,
      expenseDate: fromJalali(1405, 8, 10),
    });
    await expect(finalizeBillingPeriod(periodId)).rejects.toThrow("متراژ");
  });

  it("supports draft invoice explanation without finalizing and respects fundIncludeEmpty: false", async () => {
    const f = await setupBuilding();
    const periodId = crypto.randomUUID();
    await db.insert(schema.billingPeriod).values({
      id: periodId,
      buildingId: f.buildingId,
      title: "دوره پیش‌نویس",
      periodType: "monthly",
      startDate: fromJalali(1405, 9, 1),
      endDate: fromJalali(1405, 9, 30),
    });
    await db.transaction(async (tx) => {
      await ensureMonthlyChargeCategory(tx, f.buildingId);
      await tx.insert(schema.periodChargePlan).values({
        periodId,
        manualMonthlyRial: 3_000_000,
      });
    });
    await db.insert(schema.expenseLine).values({
      id: crypto.randomUUID(),
      periodId,
      categoryId: f.catOwner,
      amountRial: 9_000_000,
      billingTreatment: "separate",
      expenseDate: fromJalali(1405, 9, 10),
    });

    const data = await getFinanceData(f.buildingId);
    const period = data.periods.find((p) => p.id === periodId)!;
    const cats = periodChargeCategories(
      data.categories,
      3_000_000,
      false,
    ).filter((c) => c.active);
    const periodExpenses = data.expenses
      .filter((r) => r.expense.periodId === periodId)
      .map((r) => r.expense);
    const preview = allocatePeriodCharges(
      data.units
        .filter((u) => !u.deletedAt)
        .map((u) => ({
          unitId: u.id,
          label: u.label,
          occupantCount: u.occupantCount,
          areaSqm: u.areaSqm,
          temporarilyAbsent: u.temporarilyAbsent,
          status: u.status,
        })),
      cats,
      receivableExpenses(cats, periodExpenses, true),
      {
        perUnitIncludeEmpty: false,
        periodMonths: jalaliMonthSpan(period.startDate, period.endDate),
      },
    );

    const u1Exp = explainDraftInvoice(data, period, f.u1, preview, true);
    const uEmptyExp = explainDraftInvoice(data, period, f.uEmpty, preview, true);

    expect(u1Exp.assessments.reduce((s, a) => s + a.amountRial, 0)).toBe(6_000_000);
    expect(u1Exp.notes.some((n) => n.includes("تفکیک پرداخت"))).toBe(true);
    // uEmpty gets 0 base (fundIncludeEmpty: false!) + 3,000,000 owner repair
    expect(uEmptyExp.assessments.reduce((s, a) => s + a.amountRial, 0)).toBe(3_000_000);
  });

  it("edits a fund-covered expense in a finalized fund period without reopening finalized invoices", async () => {
    const f = await setupBuilding();
    const periodId = crypto.randomUUID();
    const expId = crypto.randomUUID();
    await db.insert(schema.billingPeriod).values({
      id: periodId,
      buildingId: f.buildingId,
      title: "دوره صندوقی",
      periodType: "monthly",
      startDate: fromJalali(1405, 7, 1),
      endDate: fromJalali(1405, 7, 30),
    });
    await db.transaction(async (tx) => {
      await ensureMonthlyChargeCategory(tx, f.buildingId);
      await tx.insert(schema.periodChargePlan).values({
        periodId,
        manualMonthlyRial: 4_000_000,
      });
    });
    await db.insert(schema.expenseLine).values({
      id: expId,
      periodId,
      categoryId: f.catCommon,
      amountRial: 1_500_000,
      billingTreatment: "auto",
      expenseDate: fromJalali(1405, 7, 15),
    });

    await finalizeBillingPeriod(periodId);

    await db.transaction((tx) =>
      correctExpense(tx, f.buildingId, expId, "edit", undefined, {
        categoryId: f.catCommon,
        amountRial: 1_800_000,
        description: "اصلاح مبلغ برق",
        expenseDate: fromJalali(1405, 7, 15),
        billingTreatment: "auto",
      }),
    );

    const after = await getFinanceData(f.buildingId);
    const p = after.periods.find((x) => x.id === periodId)!;
    expect(p.status).toBe("finalized");
    expect(after.invoices.filter((i) => i.invoice.periodId === periodId)).toHaveLength(3);
  });

  it("records and cancels unit credit refunds with strict credit and treasury invariants", async () => {
    const f = await setupBuilding();
    await db.transaction((tx) =>
      insertUnitPayment(
        tx,
        {
          unitId: f.u1,
          amountRial: 5_000_000,
          method: "bank_transfer",
          paidAt: fromJalali(1405, 8, 5),
        },
        f.buildingId,
      ),
    );

    await expect(
      db.transaction((tx) =>
        recordUnitRefund(tx, f.buildingId, {
          id: crypto.randomUUID(),
          unitId: f.u1,
          amountRial: 6_000_000,
          method: "bank_transfer",
          paidAt: fromJalali(1405, 8, 6),
        }),
      ),
    ).rejects.toThrow("بستانکاری");

    const refundId = await db.transaction((tx) =>
      recordUnitRefund(tx, f.buildingId, {
        id: crypto.randomUUID(),
        unitId: f.u1,
        amountRial: 2_000_000,
        method: "bank_transfer",
        paidAt: fromJalali(1405, 8, 6),
        note: "عودت مازاد",
      }),
    );

    const mid = await getFinanceData(f.buildingId);
    expect(mid.settlement.accounts.find((a) => a.unitId === f.u1)?.creditRial).toBe(3_000_000);
    expect(mid.treasury.refundedRial).toBe(2_000_000);
    expect(mid.treasury.balanceRial).toBe(3_000_000);

    await db.transaction((tx) =>
      cancelUnitRefund(tx, f.buildingId, refundId, "ثبت اشتباه"),
    );

    const restored = await getFinanceData(f.buildingId);
    expect(restored.settlement.accounts.find((a) => a.unitId === f.u1)?.creditRial).toBe(5_000_000);
    expect(restored.treasury.refundedRial).toBe(0);
    expect(restored.treasury.balanceRial).toBe(5_000_000);
  });

  it("saves opening fund balance, opening unit debt, and opening unit credit without double-counting cash", async () => {
    const f = await setupBuilding();

    await db.transaction((tx) =>
      saveOpeningBalancesTx(tx, f.buildingId, {
        openingBalanceRial: 20_000_000,
        units: [
          { unitId: f.u1, balanceRial: 4_500_000 },
          { unitId: f.u2, balanceRial: -3_000_000 },
          { unitId: f.uEmpty, balanceRial: 0 },
        ],
      }),
    );

    const ledger = await getFinanceData(f.buildingId);
    expect(ledger.treasury.openingBalanceRial).toBe(20_000_000);
    expect(ledger.treasury.receivedRial).toBe(0);
    expect(ledger.treasury.balanceRial).toBe(20_000_000);

    const a1 = ledger.settlement.accounts.find((a) => a.unitId === f.u1)!;
    const a2 = ledger.settlement.accounts.find((a) => a.unitId === f.u2)!;
    expect(a1.balanceRial).toBe(4_500_000);
    expect(a2.balanceRial).toBe(-3_000_000);
    expect(a2.creditRial).toBe(3_000_000);

    await db.transaction((tx) =>
      saveOpeningBalancesTx(tx, f.buildingId, {
        openingBalanceRial: 15_000_000,
        units: [
          { unitId: f.u1, balanceRial: 2_000_000 },
          { unitId: f.u2, balanceRial: 0 },
        ],
      }),
    );

    const updated = await getFinanceData(f.buildingId);
    expect(updated.treasury.balanceRial).toBe(15_000_000);
    expect(updated.settlement.accounts.find((a) => a.unitId === f.u1)?.balanceRial).toBe(2_000_000);
    expect(updated.settlement.accounts.find((a) => a.unitId === f.u2)?.balanceRial).toBe(0);
  });

  it("allocates mixed_area_person (70/30), weighted (commercial vs residential), and block-scoped expenses accurately", () => {
    const units = [
      {
        unitId: "a1",
        label: "A1",
        occupantCount: 2,
        temporarilyAbsent: false,
        areaSqm: 100,
        status: "occupied" as const,
        blockName: "A",
        chargeWeight: 100,
      },
      {
        unitId: "a2",
        label: "A2",
        occupantCount: 4,
        temporarilyAbsent: false,
        areaSqm: 200,
        status: "occupied" as const,
        blockName: "A",
        chargeWeight: 180,
      },
      {
        unitId: "b1",
        label: "B1",
        occupantCount: 2,
        temporarilyAbsent: false,
        areaSqm: 100,
        status: "occupied" as const,
        blockName: "B",
        chargeWeight: 120,
      },
    ];
    const cats = [
      {
        id: "mixed",
        name: "شارژ ترکیبی",
        allocationMethod: "mixed_area_person" as const,
        includeEmptyUnits: false,
      },
      {
        id: "weighted",
        name: "نگهداری تجاری/مسکونی",
        allocationMethod: "weighted" as const,
        includeEmptyUnits: true,
      },
      {
        id: "elev",
        name: "آسانسور",
        allocationMethod: "per_unit" as const,
        includeEmptyUnits: true,
      },
    ];

    const preview = allocatePeriodCharges(
      units,
      cats,
      [
        { categoryId: "mixed", amountRial: 10_000_000 },
        { categoryId: "weighted", amountRial: 4_000_000 },
        { categoryId: "elev", amountRial: 2_000_000, blockName: "A" },
      ],
      {
        perUnitIncludeEmpty: false,
        mixedAreaPercent: 70,
        mixedPersonPercent: 30,
      },
    );

    // Mixed: 7,000,000 by area (100/200/100 => 1.75M / 3.5M / 1.75M) + 3,000,000 by person (2/4/2 => 750k / 1.5M / 750k)
    // Total mixed: a1 = 2,500,000, a2 = 5,000,000, b1 = 2,500,000
    const mixedA1 = preview.byUnit.a1.lines.find((l) => l.categoryId === "mixed")!.amountRial;
    const mixedA2 = preview.byUnit.a2.lines.find((l) => l.categoryId === "mixed")!.amountRial;
    const mixedB1 = preview.byUnit.b1.lines.find((l) => l.categoryId === "mixed")!.amountRial;
    expect(mixedA1).toBe(2_500_000);
    expect(mixedA2).toBe(5_000_000);
    expect(mixedB1).toBe(2_500_000);

    // Weighted: total weights = 100 + 180 + 120 = 400 => 10k per weight point
    expect(preview.byUnit.a1.lines.find((l) => l.categoryId === "weighted")!.amountRial).toBe(1_000_000);
    expect(preview.byUnit.a2.lines.find((l) => l.categoryId === "weighted")!.amountRial).toBe(1_800_000);
    expect(preview.byUnit.b1.lines.find((l) => l.categoryId === "weighted")!.amountRial).toBe(1_200_000);

    // Block A elevator: only a1 & a2 (1,000,000 each), b1 pays 0
    expect(preview.byUnit.a1.lines.find((l) => l.categoryId === "elev")!.amountRial).toBe(1_000_000);
    expect(preview.byUnit.a2.lines.find((l) => l.categoryId === "elev")!.amountRial).toBe(1_000_000);
    expect(preview.byUnit.b1.lines.find((l) => l.categoryId === "elev")).toBeUndefined();

    // Zero decimals everywhere (whole Tomans)
    for (const l of preview.lines) expect(l.amountRial % 10).toBe(0);
  });
});
