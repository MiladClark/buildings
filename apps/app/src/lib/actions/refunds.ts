"use server";
import { db } from "@/lib/db";
import { requireManager } from "@/lib/session";
import { invalidateBuildingCache } from "@/lib/cache/building";
import {
  recordUnitRefund,
  cancelUnitRefund,
  type UnitRefundInput,
} from "@/lib/billing/refunds";

export async function issueUnitRefund(
  input: Omit<UnitRefundInput, "paidAt"> & { paidAt: string },
) {
  const { member, session } = await requireManager();
  const id = await db.transaction((tx) =>
    recordUnitRefund(
      tx,
      member.buildingId,
      { ...input, paidAt: new Date(input.paidAt) },
      session.user.id,
    ),
  );
  await invalidateBuildingCache(member.buildingId);
  return id;
}

export async function voidUnitRefund(id: string, reason: string) {
  const { member, session } = await requireManager();
  await db.transaction((tx) =>
    cancelUnitRefund(tx, member.buildingId, id, reason, session.user.id),
  );
  await invalidateBuildingCache(member.buildingId);
}
