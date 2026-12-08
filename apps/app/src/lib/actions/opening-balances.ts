"use server";
import { db } from "@/lib/db";
import { requireManager } from "@/lib/session";
import { invalidateBuildingCache } from "@/lib/cache/building";
import {
  saveOpeningBalancesTx,
  type OpeningBalanceUnitInput,
} from "@/lib/billing/opening-balances";

export async function saveOpeningBalances(input: {
  openingBalanceRial: number;
  units: OpeningBalanceUnitInput[];
}) {
  const { member, session } = await requireManager();
  await db.transaction((tx) =>
    saveOpeningBalancesTx(tx, member.buildingId, input, session.user.id),
  );
  await invalidateBuildingCache(member.buildingId);
}
