"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import {
  building,
  db,
  defaultBuildingFeatureFlags,
  supportMessage,
  supportTicket,
  user,
  type GatewayProvider,
  type PlanCode,
} from "@vahedban/db";
import { createCheckoutOrder } from "@vahedban/payments";
import { requireManager } from "@/lib/session";
import { invalidateBuildingCache } from "@/lib/cache/building";

export async function startManagerCheckout(input: {
  kind: "subscription" | "sms_pack";
  planCode?: PlanCode;
  billingCycle?: "monthly" | "yearly";
  smsPackId?: string;
  couponCode?: string;
  gatewayProvider: GatewayProvider;
  cardTrackingCode?: string;
  receiptImageUrl?: string;
}) {
  const { session, member } = await requireManager();
  const baseUrl = process.env.BETTER_AUTH_URL ?? "http://localhost:3300";
  const u = await db.query.user.findFirst({
    where: eq(user.id, session.user.id),
  });

  const res = await createCheckoutOrder({
    userId: session.user.id,
    buildingId: member.buildingId,
    kind: input.kind,
    planCode: input.planCode,
    billingCycle: input.billingCycle,
    smsPackId: input.smsPackId,
    couponCode: input.couponCode,
    gatewayProvider: input.gatewayProvider,
    callbackUrl: `${baseUrl}/api/billing/callback`,
    mobile: u?.phone ?? undefined,
    email: u?.email ?? undefined,
    cardTrackingCode: input.cardTrackingCode,
    receiptImageUrl: input.receiptImageUrl,
  });

  revalidatePath("/manager/billing");
  return res;
}

export async function updateBuildingSmsToggles(input: {
  smsOtpEnabled: boolean;
  smsNotificationsEnabled: boolean;
}) {
  const { member } = await requireManager();
  const b = await db.query.building.findFirst({
    where: eq(building.id, member.buildingId),
  });
  if (!b) throw new Error("ساختمان یافت نشد.");
  if ((input.smsOtpEnabled || input.smsNotificationsEnabled) && b.smsBalance <= 0) {
    throw new Error(
      "برای فعال‌سازی سرویس پیامکی کاوه‌نگار ابتدا یک بسته پیامک تهیه کنید.",
    );
  }
  await db
    .update(building)
    .set({
      featureFlags: {
        ...defaultBuildingFeatureFlags,
        ...(b.featureFlags ?? {}),
        smsOtpEnabled: input.smsOtpEnabled,
        smsNotificationsEnabled: input.smsNotificationsEnabled,
      },
    })
    .where(eq(building.id, member.buildingId));

  await invalidateBuildingCache(member.buildingId);
  revalidatePath("/manager/billing");
  return { ok: true };
}

export async function createManagerSupportTicket(input: {
  subject: string;
  category: "support" | "sales" | "demo" | "billing";
  priority: "normal" | "urgent";
  body: string;
}) {
  const { session, member } = await requireManager();
  const subject = input.subject.trim();
  const body = input.body.trim();
  if (subject.length < 3 || body.length < 5) {
    throw new Error("موضوع و شرح تیکت را کامل وارد کنید.");
  }
  const u = await db.query.user.findFirst({
    where: eq(user.id, session.user.id),
  });
  const ticketId = randomUUID();

  await db.transaction(async (tx) => {
    await tx.insert(supportTicket).values({
      id: ticketId,
      userId: session.user.id,
      buildingId: member.buildingId,
      contactName: session.user.name,
      contactPhone: u?.phone ?? session.user.email,
      subject,
      category: input.category,
      priority: input.priority,
      status: "open",
    });
    await tx.insert(supportMessage).values({
      id: randomUUID(),
      ticketId,
      senderRole: "user",
      senderName: session.user.name,
      body,
    });
  });

  revalidatePath("/manager/support");
  return { ok: true, ticketId };
}

export async function replyManagerSupportTicket(ticketId: string, body: string) {
  const { session, member } = await requireManager();
  const clean = body.trim();
  if (!clean) throw new Error("متن پاسخ را وارد کنید.");
  const ticket = await db.query.supportTicket.findFirst({
    where: eq(supportTicket.id, ticketId),
  });
  if (!ticket || ticket.buildingId !== member.buildingId) {
    throw new Error("تیکت پیدا نشد.");
  }
  await db.transaction(async (tx) => {
    await tx.insert(supportMessage).values({
      id: randomUUID(),
      ticketId,
      senderRole: "user",
      senderName: session.user.name,
      body: clean,
    });
    await tx
      .update(supportTicket)
      .set({ status: "open", updatedAt: new Date() })
      .where(eq(supportTicket.id, ticketId));
  });
  revalidatePath("/manager/support");
  return { ok: true };
}
