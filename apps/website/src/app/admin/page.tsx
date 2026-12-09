import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { asc, count, desc, eq, inArray, isNull, or, sql } from "drizzle-orm";
import {
  building,
  buildingSubscription,
  coupon,
  db,
  paymentGatewayConfig,
  saasOrder,
  smsLog,
  smsProviderConfig,
  supportMessage,
  supportTicket,
  unit,
  user,
} from "@vahedban/db";
import { ensureSaasSeedData } from "@vahedban/payments";
import { getSuperAdminUser } from "@/lib/admin-auth";
import { AdminDashboard } from "@/components/admin-dashboard";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "مدیریت کل واحدبان" };

export default async function AdminPage() {
  const admin = await getSuperAdminUser();
  if (!admin) redirect("/admin/login");

  await ensureSaasSeedData();

  const [
    buildings,
    subs,
    units,
    orders,
    users,
    gateways,
    kavenegar,
    logs,
    coupons,
    tickets,
    salesTotals,
    sentTotals,
  ] = await Promise.all([
    db.select().from(building).orderBy(desc(building.createdAt)),
    db.select().from(buildingSubscription),
    db
      .select({ id: unit.id, buildingId: unit.buildingId })
      .from(unit)
      .where(isNull(unit.deletedAt)),
    db
      .select()
      .from(saasOrder)
      .where(
        or(
          eq(saasOrder.status, "awaiting_review"),
          inArray(
            saasOrder.id,
            db
              .select({ id: saasOrder.id })
              .from(saasOrder)
              .orderBy(desc(saasOrder.createdAt))
              .limit(50),
          ),
        ),
      )
      .orderBy(desc(saasOrder.createdAt)),
    db.select({ id: user.id, name: user.name }).from(user),
    db
      .select()
      .from(paymentGatewayConfig)
      .orderBy(paymentGatewayConfig.sortOrder),
    db.query.smsProviderConfig.findFirst({
      where: eq(smsProviderConfig.id, "kavenegar"),
    }),
    db.select().from(smsLog).orderBy(desc(smsLog.createdAt)).limit(40),
    db.select().from(coupon).orderBy(desc(coupon.createdAt)),
    db
      .select()
      .from(supportTicket)
      .where(
        or(
          eq(supportTicket.status, "open"),
          inArray(
            supportTicket.id,
            db
              .select({ id: supportTicket.id })
              .from(supportTicket)
              .orderBy(desc(supportTicket.updatedAt))
              .limit(50),
          ),
        ),
      )
      .orderBy(desc(supportTicket.updatedAt)),
    db
      .select({
        total: sql<number>`coalesce(sum(${saasOrder.amountRial}), 0)`.mapWith(
          Number,
        ),
      })
      .from(saasOrder)
      .where(eq(saasOrder.status, "paid")),
    db.select({ total: count() }).from(smsLog).where(eq(smsLog.status, "sent")),
  ]);

  const messages = tickets.length
    ? await db
        .select()
        .from(supportMessage)
        .where(
          inArray(
            supportMessage.ticketId,
            tickets.map((t) => t.id),
          ),
        )
        .orderBy(asc(supportMessage.createdAt))
    : [];

  return (
    <AdminDashboard
      adminName={admin.name}
      stats={{
        totalBuildings: buildings.length,
        totalUnits: units.length,
        paidRevenueRial: salesTotals[0].total,
        pendingReviews: orders.filter((o) => o.status === "awaiting_review")
          .length,
        openTickets: tickets.filter((t) => t.status === "open").length,
        smsSentCount: sentTotals[0].total,
      }}
      buildings={buildings.map((b) => {
        const sub = subs.find((s) => s.buildingId === b.id);
        return {
          id: b.id,
          name: b.name,
          city: b.city,
          unitCount: units.filter((u) => u.buildingId === b.id).length,
          smsBalance: b.smsBalance,
          preset: b.managementPreset,
          planCode: sub?.planCode ?? "vip_lifetime",
          subStatus: sub?.status ?? "active",
          endsAt: sub?.endsAt?.toISOString() ?? null,
        };
      })}
      orders={orders.map((o) => ({
        id: o.id,
        userName: users.find((u) => u.id === o.userId)?.name ?? "کاربر",
        buildingName:
          buildings.find((b) => b.id === o.buildingId)?.name ?? "بدون ساختمان",
        kind: o.kind,
        planCode: o.planCode,
        billingCycle: o.billingCycle,
        smsCount: o.smsCount,
        amountRial: o.amountRial,
        gatewayProvider: o.gatewayProvider,
        cardTrackingCode: o.cardTrackingCode,
        receiptImageUrl: o.receiptImageUrl,
        status: o.status,
        createdAt: o.createdAt.toISOString(),
      }))}
      gateways={gateways.map((g) => ({
        provider: g.provider,
        displayName: g.displayName,
        enabled: g.enabled,
        sandbox: g.sandbox,
        hasMerchantKey: Boolean(g.encryptedMerchantKey),
        cardNumber: g.cardNumber,
        cardHolder: g.cardHolder,
        sheba: g.sheba,
      }))}
      kavenegar={{
        enabled: kavenegar?.enabled ?? false,
        mode: kavenegar?.mode ?? "demo",
        hasApiKey: Boolean(kavenegar?.encryptedApiKey),
        otpTemplate: kavenegar?.otpTemplate ?? "appverify",
        noticeTemplate: kavenegar?.noticeTemplate ?? "",
        pricePerSmsRial: kavenegar?.pricePerSmsRial ?? 500,
      }}
      smsLogs={logs.map((l) => ({
        id: l.id,
        phone: l.phone,
        kind: l.kind,
        template: l.template,
        status: l.status,
        createdAt: l.createdAt.toISOString(),
      }))}
      coupons={coupons.map((c) => ({
        code: c.code,
        discountType: c.discountType,
        discountValue: c.discountValue,
        usedCount: c.usedCount,
        maxUses: c.maxUses,
        active: c.active,
      }))}
      tickets={tickets.map((t) => ({
        id: t.id,
        contactName: t.contactName,
        contactPhone: t.contactPhone,
        buildingName:
          buildings.find((b) => b.id === t.buildingId)?.name ?? null,
        subject: t.subject,
        category: t.category,
        status: t.status,
        createdAt: t.createdAt.toISOString(),
        messages: messages
          .filter((m) => m.ticketId === t.id)
          .map((m) => ({
            id: m.id,
            senderRole: m.senderRole,
            senderName: m.senderName,
            body: m.body,
          })),
      }))}
    />
  );
}
