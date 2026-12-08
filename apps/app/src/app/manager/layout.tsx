import { redirect } from "next/navigation";
import { getBuildingSubscriptionStatus } from "@vahedban/payments";

import { AppShell } from "@/components/app-shell";
import { getBuildingForUser, listUserBuildings } from "@/lib/queries/dashboard";
import { getSession } from "@/lib/session";
import { toPersianDigits as fa } from "@/lib/format/money";

export default async function ManagerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getSession();
  if (!session) redirect("/login");

  const [ctx, allBuildings] = await Promise.all([
    getBuildingForUser(session.user.id),
    listUserBuildings(session.user.id),
  ]);
  if (!ctx || ctx.membership.role !== "manager") {
    redirect("/resident");
  }

  let planBadge: string | undefined;
  try {
    const sub = await getBuildingSubscriptionStatus(ctx.building.id);
    if (sub.planCode === "vip_lifetime") planBadge = "ویژه دائمی";
    else if (sub.status === "trial" && sub.daysRemaining != null)
      planBadge = `${fa(String(sub.daysRemaining))} روز آزمایشی`;
    else if (sub.isExpired) planBadge = "نیاز به تمدید";
    else planBadge = sub.planName;
  } catch {
    // Graceful fallback before SaaS migration tables exist in legacy tests
  }

  return (
    <AppShell
      role="manager"
      title={ctx.building.name}
      buildingId={ctx.building.id}
      buildings={allBuildings.map((b) => ({
        id: b.building.id,
        name: b.building.name,
        role: b.membership.role,
      }))}
      planBadge={planBadge}
      userName={session.user.name}
      hasResidentUnit={Boolean(ctx.membership.unitId)}
    >
      {children}
    </AppShell>
  );
}
