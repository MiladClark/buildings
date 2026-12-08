import { randomUUID } from "node:crypto";
import { eq, sql } from "drizzle-orm";
import {
  building,
  buildingSubscription,
  coupon,
  db,
  saasOrder,
  saasPlan,
  smsPackage,
  type GatewayProvider,
  type PlanCode,
} from "@vahedban/db";
import { ensureSaasSeedData } from "./plans";
import { initiateGatewayPayment, verifyGatewayPayment } from "./gateways";

export async function createBuildingTrial(buildingId: string, days = 15) {
  await ensureSaasSeedData();
  const startsAt = new Date();
  const endsAt = new Date(startsAt.getTime() + days * 24 * 60 * 60 * 1000);
  await db
    .insert(buildingSubscription)
    .values({
      id: randomUUID(),
      buildingId,
      planCode: "trial",
      status: "trial",
      billingCycle: "trial",
      startsAt,
      endsAt,
    })
    .onConflictDoNothing();
}

export async function getBuildingSubscriptionStatus(buildingId: string) {
  await ensureSaasSeedData();
  const sub = await db.query.buildingSubscription.findFirst({
    where: eq(buildingSubscription.buildingId, buildingId),
  });
  if (!sub) {
    return {
      planCode: "vip_lifetime" as PlanCode,
      planName: "ویژه (مادام‌العمر)",
      status: "active" as const,
      billingCycle: "lifetime" as const,
      daysRemaining: null as number | null,
      maxUnits: null as number | null,
      isExpired: false,
      endsAt: null as Date | null,
    };
  }
  const plan = await db.query.saasPlan.findFirst({
    where: eq(saasPlan.code, sub.planCode),
  });
  const now = Date.now();
  const daysRemaining = sub.endsAt
    ? Math.max(0, Math.ceil((sub.endsAt.getTime() - now) / (24 * 60 * 60 * 1000)))
    : null;
  const isExpired =
    sub.status === "expired" ||
    sub.status === "suspended" ||
    (sub.endsAt != null && sub.endsAt.getTime() < now);

  return {
    planCode: sub.planCode,
    planName: plan?.name ?? sub.planCode,
    status: isExpired && sub.status !== "suspended" ? ("expired" as const) : sub.status,
    billingCycle: sub.billingCycle,
    daysRemaining,
    maxUnits: sub.maxUnitsOverride ?? plan?.maxUnits ?? null,
    isExpired,
    endsAt: sub.endsAt,
  };
}

export async function createCheckoutOrder(input: {
  userId: string;
  buildingId?: string | null;
  kind: "subscription" | "sms_pack";
  planCode?: PlanCode;
  billingCycle?: "monthly" | "yearly";
  smsPackId?: string;
  couponCode?: string;
  gatewayProvider: GatewayProvider;
  callbackUrl: string;
  mobile?: string;
  email?: string;
  cardTrackingCode?: string;
  receiptImageUrl?: string;
}) {
  await ensureSaasSeedData();

  let subtotalRial = 0;
  let description = "سفارش واحدبان";
  let smsCount: number | null = null;

  if (input.kind === "subscription") {
    if (!input.planCode || !input.billingCycle) {
      throw new Error("پلن و دوره اشتراک را انتخاب کنید.");
    }
    const plan = await db.query.saasPlan.findFirst({
      where: eq(saasPlan.code, input.planCode),
    });
    if (!plan || !plan.active) {
      throw new Error("پلن انتخاب‌شده فعال نیست.");
    }
    subtotalRial =
      input.billingCycle === "yearly"
        ? plan.yearlyPriceRial
        : plan.monthlyPriceRial;
    description = `اشتراک ${plan.name} واحدبان (${input.billingCycle === "yearly" ? "سالانه" : "ماهانه"})`;
  } else {
    if (!input.smsPackId) throw new Error("بسته پیامک را انتخاب کنید.");
    const pack = await db.query.smsPackage.findFirst({
      where: eq(smsPackage.id, input.smsPackId),
    });
    if (!pack || !pack.active) throw new Error("بسته پیامک فعال نیست.");
    subtotalRial = pack.priceRial;
    smsCount = pack.smsCount;
    description = `${pack.name} کاوه‌نگار واحدبان`;
  }

  let discountRial = 0;
  const cleanCoupon = input.couponCode?.trim().toUpperCase() || null;
  if (cleanCoupon) {
    const found = await db.query.coupon.findFirst({
      where: eq(coupon.code, cleanCoupon),
    });
    if (
      !found ||
      !found.active ||
      (found.expiresAt && found.expiresAt.getTime() < Date.now()) ||
      (found.maxUses != null && found.usedCount >= found.maxUses)
    ) {
      throw new Error("کد تخفیف معتبر نیست یا منقضی شده است.");
    }
    discountRial =
      found.discountType === "percent"
        ? Math.floor((subtotalRial * found.discountValue) / 100)
        : found.discountValue;
    discountRial = Math.min(subtotalRial, Math.max(0, discountRial));
  }

  const amountRial = Math.max(0, subtotalRial - discountRial);
  const orderId = randomUUID();

  await db.insert(saasOrder).values({
    id: orderId,
    userId: input.userId,
    buildingId: input.buildingId ?? null,
    kind: input.kind,
    planCode: input.planCode ?? null,
    billingCycle: input.billingCycle ?? null,
    smsPackId: input.smsPackId ?? null,
    smsCount,
    couponCode: cleanCoupon,
    subtotalRial,
    discountRial,
    amountRial,
    gatewayProvider: input.gatewayProvider,
    cardTrackingCode: input.cardTrackingCode?.trim() || null,
    receiptImageUrl: input.receiptImageUrl?.trim() || null,
    status:
      input.gatewayProvider === "card_to_card" ? "awaiting_review" : "pending",
  });

  if (input.gatewayProvider === "card_to_card") {
    return {
      orderId,
      status: "awaiting_review" as const,
      redirectUrl: null,
    };
  }

  const init = await initiateGatewayPayment(input.gatewayProvider, {
    orderId,
    amountRial,
    description,
    callbackUrl: input.callbackUrl,
    mobile: input.mobile,
    email: input.email,
  });

  await db
    .update(saasOrder)
    .set({ gatewayAuthority: init.authority })
    .where(eq(saasOrder.id, orderId));

  return {
    orderId,
    status: "pending" as const,
    authority: init.authority,
    redirectUrl: init.redirectUrl,
  };
}

export async function fulfillOrderTx(orderId: string, refId?: string) {
  return db.transaction(async (tx) => {
    const order = await tx.query.saasOrder.findFirst({
      where: eq(saasOrder.id, orderId),
    });
    if (!order) throw new Error("سفارش یافت نشد.");
    if (order.status === "paid") return { alreadyPaid: true, order };

    await tx
      .update(saasOrder)
      .set({
        status: "paid",
        gatewayRefId: refId ?? order.gatewayRefId ?? order.gatewayAuthority,
        paidAt: new Date(),
      })
      .where(eq(saasOrder.id, orderId));

    if (order.couponCode) {
      await tx
        .update(coupon)
        .set({ usedCount: sql`${coupon.usedCount} + 1` })
        .where(eq(coupon.code, order.couponCode));
    }

    if (order.buildingId && order.kind === "subscription" && order.planCode) {
      const days = order.billingCycle === "yearly" ? 365 : 30;
      const existing = await tx.query.buildingSubscription.findFirst({
        where: eq(buildingSubscription.buildingId, order.buildingId),
      });
      const baseTime =
        existing?.endsAt && existing.endsAt.getTime() > Date.now()
          ? existing.endsAt.getTime()
          : Date.now();
      const newEndsAt = new Date(baseTime + days * 24 * 60 * 60 * 1000);

      if (existing) {
        await tx
          .update(buildingSubscription)
          .set({
            planCode: order.planCode,
            status: "active",
            billingCycle: order.billingCycle ?? "monthly",
            endsAt: newEndsAt,
            updatedAt: new Date(),
          })
          .where(eq(buildingSubscription.id, existing.id));
      } else {
        await tx.insert(buildingSubscription).values({
          id: randomUUID(),
          buildingId: order.buildingId,
          planCode: order.planCode,
          status: "active",
          billingCycle: order.billingCycle ?? "monthly",
          startsAt: new Date(),
          endsAt: newEndsAt,
        });
      }
    }

    if (order.buildingId && order.kind === "sms_pack" && (order.smsCount ?? 0) > 0) {
      await tx
        .update(building)
        .set({ smsBalance: sql`${building.smsBalance} + ${order.smsCount}` })
        .where(eq(building.id, order.buildingId));
    }

    return { alreadyPaid: false, order };
  });
}

export async function verifyCheckoutCallback(params: {
  orderId: string;
  authority: string;
  refId?: string;
  status?: string;
}) {
  const order = await db.query.saasOrder.findFirst({
    where: eq(saasOrder.id, params.orderId),
  });
  if (!order) throw new Error("سفارش یافت نشد.");
  if (order.status === "paid") return { ok: true, order };

  const verified = await verifyGatewayPayment(order.gatewayProvider, {
    amountRial: order.amountRial,
    authority: params.authority || order.gatewayAuthority || "",
    refId: params.refId,
    status: params.status,
  });

  if (!verified.ok) {
    await db
      .update(saasOrder)
      .set({ status: "cancelled", adminNote: verified.error ?? "لغو پرداخت" })
      .where(eq(saasOrder.id, order.id));
    return { ok: false, error: verified.error ?? "پرداخت ناموفق بود.", order };
  }

  await fulfillOrderTx(order.id, verified.refId);
  return { ok: true, refId: verified.refId, order };
}

export async function reviewCardOrder(
  orderId: string,
  decision: "approve" | "reject",
  adminNote?: string,
) {
  if (decision === "approve") {
    await fulfillOrderTx(orderId, `CARD-APPROVED-${Date.now().toString().slice(-6)}`);
    if (adminNote) {
      await db
        .update(saasOrder)
        .set({ adminNote })
        .where(eq(saasOrder.id, orderId));
    }
    return { ok: true };
  }
  await db
    .update(saasOrder)
    .set({ status: "rejected", adminNote: adminNote || "فیش تأیید نشد." })
    .where(eq(saasOrder.id, orderId));
  return { ok: true };
}
