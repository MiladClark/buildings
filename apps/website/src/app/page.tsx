import {
  DEFAULT_SAAS_PLANS,
  DEFAULT_SMS_PACKAGES,
  getActivePlans,
} from "@vahedban/payments";
import { db, smsPackage } from "@vahedban/db";
import { asc, eq } from "drizzle-orm";
import {
  LandingPage,
  type PublicPlanItem,
  type PublicSmsPack,
} from "@/components/landing-page";

export const dynamic = "force-dynamic";

export default async function WebsiteHomePage() {
  const appUrl =
    process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") || "http://localhost:3300";

  let plans: PublicPlanItem[] = DEFAULT_SAAS_PLANS.filter(
    (p) => p.code !== "vip_lifetime",
  ).map((p) => ({
    code: p.code,
    name: p.name,
    description: p.description,
    maxUnits: p.maxUnits,
    maxBuildings: p.maxBuildings,
    monthlyPriceRial: p.monthlyPriceRial,
    yearlyPriceRial: p.yearlyPriceRial,
    trialDays: p.trialDays,
    features: p.features,
  }));

  let smsPacks: PublicSmsPack[] = DEFAULT_SMS_PACKAGES.map((s) => ({
    id: s.id,
    name: s.name,
    smsCount: s.smsCount,
    priceRial: s.priceRial,
  }));

  try {
    const dbPlans = await getActivePlans();
    if (dbPlans.length > 0) {
      plans = dbPlans.map((p) => ({
        code: p.code,
        name: p.name,
        description: p.description,
        maxUnits: p.maxUnits,
        maxBuildings: p.maxBuildings,
        monthlyPriceRial: p.monthlyPriceRial,
        yearlyPriceRial: p.yearlyPriceRial,
        trialDays: p.trialDays,
        features: Array.isArray(p.features) ? p.features : [],
      }));
    }
    const dbPacks = await db
      .select()
      .from(smsPackage)
      .where(eq(smsPackage.active, true))
      .orderBy(asc(smsPackage.sortOrder));
    if (dbPacks.length > 0) {
      smsPacks = dbPacks.map((s) => ({
        id: s.id,
        name: s.name,
        smsCount: s.smsCount,
        priceRial: s.priceRial,
      }));
    }
  } catch {
    // Fallback cleanly to default pricing if DB is booting or migrating
  }

  return <LandingPage appUrl={appUrl} plans={plans} smsPackages={smsPacks} />;
}
