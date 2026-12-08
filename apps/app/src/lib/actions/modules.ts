"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import {
  amenityBooking,
  buildingAmenity,
  buildingPoll,
  buildingPollVote,
  db,
  unit,
  unitLeaseHistory,
  unitMeterReading,
} from "@vahedban/db";
import { requireManager, requireResident } from "@/lib/session";
import { ceilRialToWholeToman } from "@/lib/format/money";

export async function recordMeterReading(input: {
  unitId: string;
  meterType: "water" | "electricity" | "gas";
  previousValue: number;
  currentValue: number;
  unitRateRial: number;
  note?: string;
}) {
  const { member } = await requireManager();
  if (input.currentValue < input.previousValue) {
    throw new Error("عدد کنتور فعلی نمی‌تواند کمتر از قبلی باشد.");
  }
  const consumption = input.currentValue - input.previousValue;
  const totalRial = ceilRialToWholeToman(consumption * input.unitRateRial);

  await db.insert(unitMeterReading).values({
    id: randomUUID(),
    buildingId: member.buildingId,
    unitId: input.unitId,
    meterType: input.meterType,
    previousValue: input.previousValue,
    currentValue: input.currentValue,
    unitRateRial: input.unitRateRial,
    totalRial,
    note: input.note?.trim() || null,
  });
  revalidatePath("/manager/modules");
  return { ok: true, totalRial };
}

export async function createBuildingPoll(input: {
  title: string;
  description?: string;
  options: string[];
  weightBy: "unit" | "area";
}) {
  const { session, member } = await requireManager();
  const cleanOptions = input.options
    .map((o) => o.trim())
    .filter(Boolean)
    .map((label) => ({ id: randomUUID(), label }));
  if (cleanOptions.length < 2) {
    throw new Error("حداقل دو گزینه برای نظرسنجی وارد کنید.");
  }
  await db.insert(buildingPoll).values({
    id: randomUUID(),
    buildingId: member.buildingId,
    title: input.title.trim(),
    description: input.description?.trim() || null,
    options: cleanOptions,
    weightBy: input.weightBy,
    status: "open",
    createdBy: session.user.id,
  });
  revalidatePath("/manager/modules");
  return { ok: true };
}

export async function togglePollStatus(pollId: string, status: "open" | "closed") {
  const { member } = await requireManager();
  await db
    .update(buildingPoll)
    .set({ status })
    .where(
      and(
        eq(buildingPoll.id, pollId),
        eq(buildingPoll.buildingId, member.buildingId),
      ),
    );
  revalidatePath("/manager/modules");
  return { ok: true };
}

export async function castPollVote(pollId: string, optionId: string) {
  const { session, member } = await requireResident();
  if (!member.unitId) throw new Error("واحد شما متصل نیست.");
  const poll = await db.query.buildingPoll.findFirst({
    where: and(
      eq(buildingPoll.id, pollId),
      eq(buildingPoll.buildingId, member.buildingId),
    ),
  });
  if (!poll || poll.status !== "open") {
    throw new Error("این نظرسنجی بسته شده است.");
  }
  const u = await db.query.unit.findFirst({ where: eq(unit.id, member.unitId) });
  const weight = poll.weightBy === "area" ? Math.max(1, u?.areaSqm ?? 1) : 1;

  await db
    .delete(buildingPollVote)
    .where(
      and(
        eq(buildingPollVote.pollId, pollId),
        eq(buildingPollVote.unitId, member.unitId),
      ),
    );
  await db.insert(buildingPollVote).values({
    id: randomUUID(),
    pollId,
    unitId: member.unitId,
    userId: session.user.id,
    optionId,
    weight,
  });
  revalidatePath("/manager/modules");
  revalidatePath("/resident");
  return { ok: true };
}

export async function createBuildingAmenity(input: {
  name: string;
  description?: string;
  hourlyFeeRial: number;
  rules?: string;
}) {
  const { member } = await requireManager();
  await db.insert(buildingAmenity).values({
    id: randomUUID(),
    buildingId: member.buildingId,
    name: input.name.trim(),
    description: input.description?.trim() || null,
    hourlyFeeRial: ceilRialToWholeToman(Math.max(0, input.hourlyFeeRial)),
    rules: input.rules?.trim() || null,
    active: true,
  });
  revalidatePath("/manager/modules");
  return { ok: true };
}

export async function updateBookingStatus(
  bookingId: string,
  status: "approved" | "rejected" | "cancelled",
) {
  const { member } = await requireManager();
  await db
    .update(amenityBooking)
    .set({ status })
    .where(
      and(
        eq(amenityBooking.id, bookingId),
        eq(amenityBooking.buildingId, member.buildingId),
      ),
    );
  revalidatePath("/manager/modules");
  return { ok: true };
}

export async function issueLeaseClearance(input: {
  unitId: string;
  tenantName: string;
  ownerName?: string;
  startDate?: string;
  endDate?: string;
  closingBalanceRial: number;
  note?: string;
}) {
  const { member } = await requireManager();
  await db.insert(unitLeaseHistory).values({
    id: randomUUID(),
    buildingId: member.buildingId,
    unitId: input.unitId,
    tenantName: input.tenantName.trim(),
    ownerName: input.ownerName?.trim() || null,
    startDate: input.startDate?.trim() || null,
    endDate: input.endDate?.trim() || null,
    closingBalanceRial: input.closingBalanceRial,
    clearanceIssuedAt: new Date(),
    note: input.note?.trim() || null,
  });
  revalidatePath("/manager/modules");
  return { ok: true };
}
