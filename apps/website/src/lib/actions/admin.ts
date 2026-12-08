"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { eq, sql } from "drizzle-orm";
import {
  building,
  buildingSubscription,
  coupon,
  db,
  paymentGatewayConfig,
  smsProviderConfig,
  supportMessage,
  supportTicket,
  type GatewayProvider,
  type PlanCode,
} from "@vahedban/db";
import { encryptSecret } from "@vahedban/auth";
import { reviewCardOrder } from "@vahedban/payments";
import { requireSuperAdmin } from "@/lib/admin-auth";

export async function updateBuildingSubscriptionAdmin(input: {
  buildingId: string;
  planCode: PlanCode;
  status: "trial" | "active" | "expired" | "suspended";
  addDays?: number;
  smsTopUp?: number;
  notes?: string;
}) {
  await requireSuperAdmin();

  await db.transaction(async (tx) => {
    const existing = await tx.query.buildingSubscription.findFirst({
      where: eq(buildingSubscription.buildingId, input.buildingId),
    });

    const isLifetime = input.planCode === "vip_lifetime";
    let endsAt: Date | null = isLifetime ? null : (existing?.endsAt ?? new Date());
    if (!isLifetime && input.addDays && input.addDays > 0) {
      const base =
        endsAt && endsAt.getTime() > Date.now() ? endsAt.getTime() : Date.now();
      endsAt = new Date(base + input.addDays * 24 * 60 * 60 * 1000);
    }

    if (existing) {
      await tx
        .update(buildingSubscription)
        .set({
          planCode: input.planCode,
          status: input.status,
          billingCycle: isLifetime
            ? "lifetime"
            : input.status === "trial"
              ? "trial"
              : existing.billingCycle,
          endsAt,
          notes: input.notes ?? existing.notes,
          updatedAt: new Date(),
        })
        .where(eq(buildingSubscription.id, existing.id));
    } else {
      await tx.insert(buildingSubscription).values({
        id: randomUUID(),
        buildingId: input.buildingId,
        planCode: input.planCode,
        status: input.status,
        billingCycle: isLifetime ? "lifetime" : "monthly",
        startsAt: new Date(),
        endsAt,
        notes: input.notes ?? null,
      });
    }

    if (input.smsTopUp && input.smsTopUp > 0) {
      await tx
        .update(building)
        .set({ smsBalance: sql`${building.smsBalance} + ${input.smsTopUp}` })
        .where(eq(building.id, input.buildingId));
    }
  });

  revalidatePath("/admin");
  return { ok: true };
}

export async function reviewOrderAdmin(
  orderId: string,
  decision: "approve" | "reject",
  note?: string,
) {
  await requireSuperAdmin();
  await reviewCardOrder(orderId, decision, note);
  revalidatePath("/admin");
  return { ok: true };
}

export async function saveGatewayConfigAdmin(input: {
  provider: GatewayProvider;
  displayName: string;
  enabled: boolean;
  sandbox: boolean;
  merchantKey?: string;
  apiSecret?: string;
  cardNumber?: string;
  cardHolder?: string;
  sheba?: string;
}) {
  await requireSuperAdmin();
  const existing = await db.query.paymentGatewayConfig.findFirst({
    where: eq(paymentGatewayConfig.provider, input.provider),
  });

  const encryptedMerchantKey = input.merchantKey?.trim()
    ? encryptSecret(input.merchantKey.trim())
    : (existing?.encryptedMerchantKey ?? null);
  const encryptedApiSecret = input.apiSecret?.trim()
    ? encryptSecret(input.apiSecret.trim())
    : (existing?.encryptedApiSecret ?? null);

  await db
    .insert(paymentGatewayConfig)
    .values({
      provider: input.provider,
      displayName: input.displayName.trim(),
      enabled: input.enabled,
      sandbox: input.sandbox,
      encryptedMerchantKey,
      encryptedApiSecret,
      cardNumber: input.cardNumber?.trim() || null,
      cardHolder: input.cardHolder?.trim() || null,
      sheba: input.sheba?.trim() || null,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: paymentGatewayConfig.provider,
      set: {
        displayName: input.displayName.trim(),
        enabled: input.enabled,
        sandbox: input.sandbox,
        encryptedMerchantKey,
        encryptedApiSecret,
        cardNumber: input.cardNumber?.trim() || null,
        cardHolder: input.cardHolder?.trim() || null,
        sheba: input.sheba?.trim() || null,
        updatedAt: new Date(),
      },
    });

  revalidatePath("/admin");
  return { ok: true };
}

export async function saveKavenegarConfigAdmin(input: {
  enabled: boolean;
  mode: "demo" | "live";
  apiKey?: string;
  otpTemplate: string;
  noticeTemplate?: string;
  pricePerSmsRial: number;
}) {
  await requireSuperAdmin();
  const existing = await db.query.smsProviderConfig.findFirst({
    where: eq(smsProviderConfig.id, "kavenegar"),
  });

  const encryptedApiKey = input.apiKey?.trim()
    ? encryptSecret(input.apiKey.trim())
    : (existing?.encryptedApiKey ?? null);

  await db
    .insert(smsProviderConfig)
    .values({
      id: "kavenegar",
      enabled: input.enabled,
      mode: input.mode,
      encryptedApiKey,
      otpTemplate: input.otpTemplate.trim() || "appverify",
      noticeTemplate: input.noticeTemplate?.trim() || null,
      pricePerSmsRial: Math.max(0, Math.round(input.pricePerSmsRial)),
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: smsProviderConfig.id,
      set: {
        enabled: input.enabled,
        mode: input.mode,
        encryptedApiKey,
        otpTemplate: input.otpTemplate.trim() || "appverify",
        noticeTemplate: input.noticeTemplate?.trim() || null,
        pricePerSmsRial: Math.max(0, Math.round(input.pricePerSmsRial)),
        updatedAt: new Date(),
      },
    });

  revalidatePath("/admin");
  return { ok: true };
}

export async function createCouponAdmin(input: {
  code: string;
  discountType: "percent" | "fixed";
  discountValue: number;
  maxUses?: number | null;
}) {
  await requireSuperAdmin();
  const code = input.code.trim().toUpperCase();
  if (code.length < 3) throw new Error("کد تخفیف حداقل ۳ کاراکتر باشد.");
  await db
    .insert(coupon)
    .values({
      code,
      discountType: input.discountType,
      discountValue: Math.max(1, Math.round(input.discountValue)),
      maxUses: input.maxUses || null,
      active: true,
    })
    .onConflictDoUpdate({
      target: coupon.code,
      set: {
        discountType: input.discountType,
        discountValue: Math.max(1, Math.round(input.discountValue)),
        maxUses: input.maxUses || null,
        active: true,
      },
    });
  revalidatePath("/admin");
  return { ok: true };
}

export async function toggleCouponAdmin(code: string, active: boolean) {
  await requireSuperAdmin();
  await db.update(coupon).set({ active }).where(eq(coupon.code, code));
  revalidatePath("/admin");
  return { ok: true };
}

export async function replyAdminTicket(ticketId: string, body: string) {
  const admin = await requireSuperAdmin();
  const clean = body.trim();
  if (!clean) throw new Error("متن پاسخ را وارد کنید.");
  await db.transaction(async (tx) => {
    await tx.insert(supportMessage).values({
      id: randomUUID(),
      ticketId,
      senderRole: "admin",
      senderName: admin.name,
      body: clean,
    });
    await tx
      .update(supportTicket)
      .set({ status: "answered", updatedAt: new Date() })
      .where(eq(supportTicket.id, ticketId));
  });
  revalidatePath("/admin");
  return { ok: true };
}

export async function setAdminTicketStatus(
  ticketId: string,
  status: "open" | "answered" | "closed",
) {
  await requireSuperAdmin();
  await db
    .update(supportTicket)
    .set({ status, updatedAt: new Date() })
    .where(eq(supportTicket.id, ticketId));
  revalidatePath("/admin");
  return { ok: true };
}
