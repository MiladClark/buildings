import { desc, eq } from "drizzle-orm";
import {
  building,
  db,
  defaultBuildingFeatureFlags,
  paymentGatewayConfig,
  saasOrder,
  saasPlan,
  smsPackage,
} from "@vahedban/db";
import {
  ensureSaasSeedData,
  getBuildingSubscriptionStatus,
} from "@vahedban/payments";
import { requireManager } from "@/lib/session";
import { BillingWorkspace } from "@/components/finance/billing-workspace";

export default async function ManagerBillingPage({
  searchParams,
}: {
  searchParams: Promise<{ paid?: string; error?: string }>;
}) {
  const { member } = await requireManager();
  const query = await searchParams;
  await ensureSaasSeedData();

  const [b, subscription, plans, packs, gateways, orders] = await Promise.all([
    db.query.building.findFirst({ where: eq(building.id, member.buildingId) }),
    getBuildingSubscriptionStatus(member.buildingId),
    db.select().from(saasPlan).orderBy(saasPlan.sortOrder),
    db
      .select()
      .from(smsPackage)
      .where(eq(smsPackage.active, true))
      .orderBy(smsPackage.sortOrder),
    db
      .select()
      .from(paymentGatewayConfig)
      .where(eq(paymentGatewayConfig.enabled, true))
      .orderBy(paymentGatewayConfig.sortOrder),
    db
      .select()
      .from(saasOrder)
      .where(eq(saasOrder.buildingId, member.buildingId))
      .orderBy(desc(saasOrder.createdAt))
      .limit(20),
  ]);

  const flags = {
    ...defaultBuildingFeatureFlags,
    ...(b?.featureFlags ?? {}),
  };

  return (
    <div className="space-y-6">
      <div className="page-heading">
        <div>
          <h1>اشتراک و پیامک ساختمان</h1>
          <p>مدیریت پلن اشتراکی، کیف پول پیامک کاوه‌نگار و فاکتورها</p>
        </div>
      </div>

      <BillingWorkspace
        subscription={subscription}
        smsBalance={b?.smsBalance ?? 0}
        smsOtpEnabled={flags.smsOtpEnabled}
        smsNotificationsEnabled={flags.smsNotificationsEnabled}
        plans={plans}
        smsPackages={packs}
        gateways={gateways.map((g) => ({
          provider: g.provider,
          displayName: g.displayName,
          cardNumber: g.cardNumber,
          cardHolder: g.cardHolder,
          sheba: g.sheba,
        }))}
        orders={orders.map((o) => ({
          id: o.id,
          kind: o.kind,
          planCode: o.planCode,
          billingCycle: o.billingCycle,
          smsCount: o.smsCount,
          amountRial: o.amountRial,
          gatewayProvider: o.gatewayProvider,
          status: o.status,
          createdAt: o.createdAt.toISOString(),
        }))}
        paidSuccess={query.paid === "1"}
        errorMessage={query.error}
      />
    </div>
  );
}
