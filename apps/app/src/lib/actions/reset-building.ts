"use server";

import { and, eq, inArray, ne } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db";
import * as s from "@/lib/db/schema";
import { requireManager } from "@/lib/session";
import { invalidateBuildingCache } from "@/lib/cache/building";
import { removeChatImage } from "@/lib/chat-images";
import type { LedgerTransaction } from "@/lib/billing/settlement-store";
import { presetCategories, presetFeatureFlags } from "@/lib/building-presets";
import {
  requiredResetOptions,
  resetKeys,
  resetPhrase,
} from "@/lib/building-reset";

const request = z.strictObject({
  buildingId: z.string().min(1),
  options: z.array(z.enum(resetKeys)).min(1).max(resetKeys.length),
  confirmation: z.string().trim().min(1),
});

async function clearFinance(tx: LedgerTransaction, id: string) {
  // Include archived units and periods. Applications must go before their
  // payments, and standalone expenses before their linked period lines.
  const units = tx
    .select({ id: s.unit.id })
    .from(s.unit)
    .where(eq(s.unit.buildingId, id));
  const categories = tx
    .select({ id: s.expenseCategory.id })
    .from(s.expenseCategory)
    .where(eq(s.expenseCategory.buildingId, id));
  await tx
    .delete(s.paymentApplication)
    .where(inArray(s.paymentApplication.unitId, units));
  await tx
    .delete(s.paymentRequest)
    .where(inArray(s.paymentRequest.unitId, units));
  await tx.delete(s.payment).where(eq(s.payment.buildingId, id));
  await tx.delete(s.unitRefund).where(eq(s.unitRefund.buildingId, id));
  await tx
    .delete(s.expenseDisbursement)
    .where(eq(s.expenseDisbursement.buildingId, id));
  await tx
    .delete(s.standaloneExpense)
    .where(eq(s.standaloneExpense.buildingId, id));
  // Period deletion cascades to charge plans, expenses, snapshots and invoices.
  await tx.delete(s.billingPeriod).where(eq(s.billingPeriod.buildingId, id));
  await tx
    .delete(s.chargeRecommendation)
    .where(eq(s.chargeRecommendation.buildingId, id));
  await tx
    .delete(s.rateAdjustment)
    .where(inArray(s.rateAdjustment.categoryId, categories));
  await tx
    .update(s.chargeBudgetPolicy)
    .set({ monthlyReserveRial: null })
    .where(eq(s.chargeBudgetPolicy.buildingId, id));
  await tx
    .update(s.expenseCategory)
    .set({ fixedMonthlyAmount: null, inflationPercent: 0 })
    .where(eq(s.expenseCategory.buildingId, id));
  await tx
    .update(s.building)
    .set({ openingBalanceRial: 0 })
    .where(eq(s.building.id, id));
  await tx
    .delete(s.appNotification)
    .where(
      and(
        eq(s.appNotification.buildingId, id),
        inArray(s.appNotification.kind, [
          "invoice",
          "charge_due",
          "bill_due",
          "payment",
        ]),
      ),
    );
}

async function clearAccounts(tx: LedgerTransaction, id: string) {
  // A login may belong to other buildings. Only revoke this building's access.
  const removed = await tx
    .delete(s.membership)
    .where(
      and(eq(s.membership.buildingId, id), ne(s.membership.role, "manager")),
    )
    .returning({ userId: s.membership.userId });
  const users = removed.map((row) => row.userId);
  if (!users.length) return;
  await tx
    .delete(s.pushSubscription)
    .where(
      and(
        eq(s.pushSubscription.buildingId, id),
        inArray(s.pushSubscription.userId, users),
      ),
    );
  await tx
    .delete(s.appNotification)
    .where(
      and(
        eq(s.appNotification.buildingId, id),
        inArray(s.appNotification.userId, users),
      ),
    );
}

export async function resetBuildingData(input: z.input<typeof request>) {
  const { member, session } = await requireManager();
  const parsed = request.safeParse(input);
  if (!parsed.success || parsed.data.buildingId !== member.buildingId) {
    return {
      ok: false,
      message: "ساختمان یا گزینه‌ها معتبر نیستند. صفحه را تازه کنید.",
    };
  }
  const { options, confirmation } = parsed.data;
  const selection = new Set(options);
  if (
    selection.size !== options.length ||
    [...requiredResetOptions(options)].some((key) => !selection.has(key))
  ) {
    return { ok: false, message: "گزینه‌های وابسته را هم انتخاب کنید." };
  }
  const id = member.buildingId;
  const images = await db.transaction(async (tx) => {
    // Recheck the active membership and current name under lock before any write.
    const [building] = await tx
      .select({
        name: s.building.name,
        preset: s.building.managementPreset,
      })
      .from(s.building)
      .innerJoin(s.membership, eq(s.membership.buildingId, s.building.id))
      .where(
        and(
          eq(s.building.id, id),
          eq(s.membership.id, member.id),
          eq(s.membership.userId, session.user.id),
          eq(s.membership.role, "manager"),
        ),
      )
      .for("update");
    if (!building || confirmation !== resetPhrase(building.name)) return null;

    if (selection.has("finance")) await clearFinance(tx, id);
    if (selection.has("accounts")) await clearAccounts(tx, id);
    if (selection.has("categories")) {
      await tx
        .delete(s.expenseCategory)
        .where(eq(s.expenseCategory.buildingId, id));
      await tx
        .insert(s.expenseCategory)
        .values(
          presetCategories(
            id,
            selection.has("settings") ? "fund_hybrid" : building.preset,
          ),
        );
    }
    if (selection.has("bank")) {
      await tx
        .update(s.building)
        .set({ bankAccount: null, bankSheba: null })
        .where(eq(s.building.id, id));
    }
    if (selection.has("settings")) {
      await tx
        .update(s.building)
        .set({
          city: null,
          address: null,
          defaultPeriodType: "monthly",
          paymentDueDay: 10,
          perUnitIncludeEmpty: true,
          fundIncludeEmpty: true,
          managementPreset: "fund_hybrid",
          featureFlags: presetFeatureFlags("fund_hybrid"),
        })
        .where(eq(s.building.id, id));
      await tx
        .delete(s.notificationRule)
        .where(eq(s.notificationRule.buildingId, id));
    }
    if (selection.has("maintenance")) {
      await tx
        .update(s.standaloneExpense)
        .set({ maintenanceTicketId: null })
        .where(eq(s.standaloneExpense.buildingId, id));
      await tx
        .delete(s.maintenanceTicket)
        .where(eq(s.maintenanceTicket.buildingId, id));
    }
    if (selection.has("notifications")) {
      await tx
        .delete(s.scheduledAnnouncement)
        .where(eq(s.scheduledAnnouncement.buildingId, id));
      await tx
        .delete(s.appNotification)
        .where(eq(s.appNotification.buildingId, id));
    }
    if (selection.has("polls"))
      await tx.delete(s.buildingPoll).where(eq(s.buildingPoll.buildingId, id));
    if (selection.has("amenities"))
      await tx
        .delete(s.buildingAmenity)
        .where(eq(s.buildingAmenity.buildingId, id));
    if (selection.has("meters"))
      await tx
        .delete(s.unitMeterReading)
        .where(eq(s.unitMeterReading.buildingId, id));
    if (selection.has("units")) {
      await tx.delete(s.unit).where(eq(s.unit.buildingId, id));
      await tx
        .update(s.building)
        .set({ totalUnitsEstimate: null })
        .where(eq(s.building.id, id));
    } else if (selection.has("occupants")) {
      await tx
        .delete(s.unitLeaseHistory)
        .where(eq(s.unitLeaseHistory.buildingId, id));
      await tx
        .update(s.unit)
        .set({
          tenantName: null,
          ownerName: null,
          plateNumbers: null,
          leaseStartDate: null,
          leaseEndDate: null,
        })
        .where(eq(s.unit.buildingId, id));
    }
    if (selection.has("history"))
      await tx
        .delete(s.managementEvent)
        .where(eq(s.managementEvent.buildingId, id));

    if (!selection.has("chat")) return [];
    return tx
      .delete(s.chatMessage)
      .where(eq(s.chatMessage.buildingId, id))
      .returning({ key: s.chatMessage.imageKey, messageId: s.chatMessage.id });
  });

  if (!images)
    return { ok: false, message: "دسترسی مدیر و عبارت تأیید را بررسی کنید." };

  // Files are outside Postgres. Delete only this building's generated paths,
  // after commit, so rollback never leaves messages without their images.
  let incomplete = false;
  for (const { key, messageId } of images) {
    if (!key) continue;
    if (
      !/^[a-zA-Z0-9-]+$/.test(id) ||
      !/^[a-zA-Z0-9-]+$/.test(messageId) ||
      key !== `${id}/${messageId}.webp`
    ) {
      incomplete = true;
      continue;
    }
    try {
      await removeChatImage(key);
    } catch {
      incomplete = true;
    }
  }
  await invalidateBuildingCache(id);
  return {
    ok: true,
    message: incomplete
      ? "اطلاعات انتخاب‌شده پاک شد، اما حذف بعضی از فایل‌های تصویر از سرور کامل نشد."
      : "اطلاعات انتخاب‌شده پاک شد.",
  };
}
