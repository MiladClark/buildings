import { and, eq, isNull } from "drizzle-orm";
import {
  billingPeriod,
  building,
  invoiceLineItem,
  payment,
  paymentApplication,
  unit,
  unitInvoice,
} from "@/lib/db/schema";
import {
  insertUnitPayment,
  loadSettlementData,
  syncInvoicePayments,
  type LedgerTransaction,
} from "./settlement-store";
import { logManagementEvent } from "./corrections";

export type OpeningBalanceUnitInput = {
  unitId: string;
  /** Positive = initial unit debt; Negative = initial unit credit; Zero = clear. */
  balanceRial: number;
};

export async function saveOpeningBalancesTx(
  tx: LedgerTransaction,
  buildingId: string,
  input: {
    openingBalanceRial: number;
    units: OpeningBalanceUnitInput[];
  },
  actorId?: string,
) {
  if (!Number.isSafeInteger(input.openingBalanceRial))
    throw new Error("موجودی اولیه صندوق معتبر نیست.");

  const b = await tx.query.building.findFirst({
    where: eq(building.id, buildingId),
  });
  if (!b) throw new Error("ساختمان پیدا نشد.");

  await tx
    .update(building)
    .set({ openingBalanceRial: input.openingBalanceRial })
    .where(eq(building.id, buildingId));

  const buildingUnits = await tx
    .select()
    .from(unit)
    .where(and(eq(unit.buildingId, buildingId), isNull(unit.deletedAt)));
  const unitSet = new Set(buildingUnits.map((u) => u.id));

  let openingPeriod = await tx.query.billingPeriod.findFirst({
    where: and(
      eq(billingPeriod.buildingId, buildingId),
      eq(billingPeriod.isOpening, true),
      isNull(billingPeriod.deletedAt),
    ),
  });

  const needsOpeningPeriod = input.units.some((u) => u.balanceRial > 0);
  if (needsOpeningPeriod && !openingPeriod) {
    const earliest = new Date(Date.UTC(2020, 0, 1));
    const id = crypto.randomUUID();
    await tx.insert(billingPeriod).values({
      id,
      buildingId,
      title: "مانده اولیه انتقال‌یافته",
      periodType: "custom",
      chargeModel: "direct",
      isOpening: true,
      startDate: earliest,
      endDate: earliest,
      dueDate: earliest,
      status: "finalized",
      finalizedAt: new Date(),
    });
    openingPeriod = (await tx.query.billingPeriod.findFirst({
      where: eq(billingPeriod.id, id),
    }))!;
  }

  for (const item of input.units) {
    if (!unitSet.has(item.unitId)) continue;
    if (!Number.isSafeInteger(item.balanceRial))
      throw new Error("مبلغ مانده اولیه واحد معتبر نیست.");

    const debtRial = item.balanceRial > 0 ? item.balanceRial : 0;
    const creditRial = item.balanceRial < 0 ? Math.abs(item.balanceRial) : 0;

    // 1. Handle opening debt via dedicated opening invoice
    if (openingPeriod) {
      const existingInv = await tx.query.unitInvoice.findFirst({
        where: and(
          eq(unitInvoice.periodId, openingPeriod.id),
          eq(unitInvoice.unitId, item.unitId),
        ),
      });
      if (debtRial === 0 && existingInv) {
        const appliedApps = await tx
          .select()
          .from(paymentApplication)
          .where(
            and(
              eq(paymentApplication.unitId, item.unitId),
              eq(paymentApplication.periodId, openingPeriod.id),
            ),
          );
        if (appliedApps.length || existingInv.legacyPaidRial > 0)
          throw new Error(
            "برای این واحد بابت مانده بدهی اولیه پرداخت ثبت شده؛ ابتدا تسویه را برگردانید.",
          );
        await tx
          .delete(invoiceLineItem)
          .where(eq(invoiceLineItem.invoiceId, existingInv.id));
        await tx
          .delete(unitInvoice)
          .where(eq(unitInvoice.id, existingInv.id));
      } else if (debtRial > 0 && existingInv) {
        const apps = await tx
          .select()
          .from(paymentApplication)
          .where(
            and(
              eq(paymentApplication.unitId, item.unitId),
              eq(paymentApplication.periodId, openingPeriod.id),
            ),
          );
        const alreadyPaid =
          existingInv.legacyPaidRial +
          apps.reduce((s, a) => s + a.amountRial, 0);
        if (debtRial < alreadyPaid)
          throw new Error(
            "بدهی اولیه نمی‌تواند کمتر از مبلغی باشد که تا الان بابت آن تسویه شده است.",
          );
        await tx
          .update(unitInvoice)
          .set({
            subtotalRial: debtRial,
            totalRial: debtRial,
            balanceRial: debtRial - alreadyPaid,
          })
          .where(eq(unitInvoice.id, existingInv.id));
        const existingLines = await tx
          .select()
          .from(invoiceLineItem)
          .where(eq(invoiceLineItem.invoiceId, existingInv.id));
        if (existingLines[0]) {
          await tx
            .update(invoiceLineItem)
            .set({ amountRial: debtRial })
            .where(eq(invoiceLineItem.id, existingLines[0].id));
        } else {
          await tx.insert(invoiceLineItem).values({
            id: crypto.randomUUID(),
            invoiceId: existingInv.id,
            categoryId: null,
            title: "مانده بدهی قبلی",
            basis: "انتقال از پیش از شروع سیستم",
            payerRole: "resident",
            amountRial: debtRial,
            sortOrder: 0,
          });
        }
      } else if (debtRial > 0 && !existingInv) {
        const invId = crypto.randomUUID();
        await tx.insert(unitInvoice).values({
          id: invId,
          periodId: openingPeriod.id,
          unitId: item.unitId,
          subtotalRial: debtRial,
          previousBalanceRial: 0,
          totalRial: debtRial,
          paidRial: 0,
          balanceRial: debtRial,
        });
        await tx.insert(invoiceLineItem).values({
          id: crypto.randomUUID(),
          invoiceId: invId,
          categoryId: null,
          title: "مانده بدهی قبلی",
          basis: "انتقال از پیش از شروع سیستم",
          payerRole: "resident",
          amountRial: debtRial,
          sortOrder: 0,
        });
      }
    }

    // 2. Handle opening credit via opening_credit payment (does not affect treasury cash)
    const creditKey = `opening-credit:${buildingId}:${item.unitId}`;
    const existingCredit = await tx.query.payment.findFirst({
      where: eq(payment.receiptKey, creditKey),
    });
    if (creditRial === 0 && existingCredit && !existingCredit.deletedAt) {
      const usedApps = await tx
        .select()
        .from(paymentApplication)
        .where(eq(paymentApplication.paymentId, existingCredit.id));
      if (usedApps.length)
        throw new Error(
          "بستانکاری اولیه این واحد در فیش‌ها مصرف شده است؛ ابتدا تخصیص را برگردانید.",
        );
      await tx
        .update(payment)
        .set({ deletedAt: new Date() })
        .where(eq(payment.id, existingCredit.id));
    } else if (creditRial > 0) {
      if (existingCredit) {
        const used = (
          await tx
            .select()
            .from(paymentApplication)
            .where(eq(paymentApplication.paymentId, existingCredit.id))
        ).reduce((s, a) => s + a.amountRial, 0);
        if (creditRial < used)
          throw new Error(
            "بستانکاری اولیه نمی‌تواند کمتر از مبلغ مصرف‌شده در فیش‌ها باشد.",
          );
        await tx
          .update(payment)
          .set({
            amountRial: creditRial,
            deletedAt: null,
            kind: "opening_credit",
          })
          .where(eq(payment.id, existingCredit.id));
      } else {
        await insertUnitPayment(
          tx,
          {
            unitId: item.unitId,
            amountRial: creditRial,
            kind: "opening_credit",
            method: "other",
            paidAt: new Date(),
            receiptKey: creditKey,
            note: "بستانکاری اولیه انتقال‌یافته",
          },
          buildingId,
          actorId,
        );
      }
    }
  }

  // Clean up empty opening period if no unit has opening debt anymore
  if (openingPeriod) {
    const remaining = await tx
      .select()
      .from(unitInvoice)
      .where(eq(unitInvoice.periodId, openingPeriod.id));
    if (!remaining.length) {
      await tx
        .update(billingPeriod)
        .set({ deletedAt: new Date() })
        .where(eq(billingPeriod.id, openingPeriod.id));
    }
  }

  await syncInvoicePayments(tx, buildingId);
  await logManagementEvent(
    tx,
    buildingId,
    actorId,
    "settings",
    buildingId,
    "edit",
    "مانده اولیه صندوق و واحدها",
    { openingBalanceRial: b.openingBalanceRial },
    input,
  );
  return loadSettlementData(tx, buildingId);
}
