import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { unitRefund } from "@/lib/db/schema";
import { logManagementEvent } from "./corrections";
import { loadSettlementData, type LedgerTransaction } from "./settlement-store";
import { buildSettlementState } from "./settlement-state";
import { notifyUnitAccounts } from "./notifications";

const refundSchema = z.object({
  id: z.string().uuid(),
  unitId: z.string().min(1),
  amountRial: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
  paidAt: z.date(),
  method: z.enum(["bank_transfer", "cash", "other"]),
  reference: z.string().trim().max(200).default(""),
  note: z.string().trim().max(2000).default(""),
});

export type UnitRefundInput = z.input<typeof refundSchema>;

export async function recordUnitRefund(
  tx: LedgerTransaction,
  buildingId: string,
  input: UnitRefundInput,
  actorId?: string,
) {
  const parsed = refundSchema.safeParse(input);
  if (!parsed.success)
    throw new Error("مبلغ، تاریخ و روش بازپرداخت را درست وارد کنید.");
  const v = parsed.data;
  const existing = await tx.query.unitRefund.findFirst({
    where: eq(unitRefund.id, v.id),
  });
  if (existing) {
    if (
      existing.buildingId !== buildingId ||
      existing.cancelledAt ||
      existing.unitId !== v.unitId ||
      existing.amountRial !== v.amountRial
    )
      throw new Error("شناسه این بازپرداخت قبلاً استفاده شده است.");
    return existing.id;
  }
  const ledger = await loadSettlementData(tx, buildingId);
  const targetUnit = ledger.units.find((u) => u.id === v.unitId);
  if (!targetUnit) throw new Error("واحد پیدا نشد.");
  const state = buildSettlementState(ledger);
  const account = state.accounts.find((a) => a.unitId === v.unitId);
  const credit = account?.creditRial ?? 0;
  if (v.amountRial > credit)
    throw new Error(
      "مبلغ بازپرداخت نمی‌تواند از بستانکاری آزاد واحد بیشتر باشد.",
    );

  await tx.insert(unitRefund).values({
    ...v,
    buildingId,
    recordedByUserId: actorId ?? null,
  });
  await logManagementEvent(
    tx,
    buildingId,
    actorId,
    "unit_refund",
    v.id,
    "create",
    `بازپرداخت بستانکاری واحد ${targetUnit.label}`,
    undefined,
    v,
  );
  await notifyUnitAccounts(
    tx,
    buildingId,
    [v.unitId],
    "بازپرداخت بستانکاری ثبت شد",
    "مدیر بخشی یا تمام بستانکاری واحد شما را از صندوق ساختمان بازپرداخت کرد.",
    "payment",
    "/resident/payments",
  );
  return v.id;
}

export async function cancelUnitRefund(
  tx: LedgerTransaction,
  buildingId: string,
  id: string,
  reason: string,
  actorId?: string,
) {
  if (typeof reason !== "string" || !reason.trim() || reason.length > 2000)
    throw new Error("دلیل لغو بازپرداخت را بنویسید.");
  const before = await tx.query.unitRefund.findFirst({
    where: and(eq(unitRefund.id, id), eq(unitRefund.buildingId, buildingId)),
  });
  if (!before) throw new Error("سند بازپرداخت پیدا نشد.");
  if (before.cancelledAt) throw new Error("این بازپرداخت قبلاً لغو شده است.");
  const after = { cancelledAt: new Date(), cancellationReason: reason.trim() };
  await tx.update(unitRefund).set(after).where(eq(unitRefund.id, id));
  await logManagementEvent(
    tx,
    buildingId,
    actorId,
    "unit_refund",
    id,
    "cancel",
    "لغو بازپرداخت بستانکاری",
    before,
    after,
  );
  await notifyUnitAccounts(
    tx,
    buildingId,
    [before.unitId],
    "لغو بازپرداخت بستانکاری",
    "سند بازپرداخت قبلی لغو شد و مبلغ به بستانکاری آزاد واحد شما برگشت.",
    "payment",
    "/resident/payments",
  );
}
