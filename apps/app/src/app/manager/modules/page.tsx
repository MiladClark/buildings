import { desc, eq, inArray } from "drizzle-orm";
import {
  amenityBooking,
  building,
  buildingAmenity,
  buildingPoll,
  buildingPollVote,
  db,
  defaultBuildingFeatureFlags,
  unitLeaseHistory,
  unitMeterReading,
} from "@vahedban/db";
import { requireManager } from "@/lib/session";
import { getFinanceData } from "@/lib/queries/finance";
import { ModulesWorkspace } from "@/components/finance/modules-workspace";

export default async function ManagerModulesPage() {
  const { member } = await requireManager();
  const [b, finance, meters, polls, amenities, bookings, clearances] =
    await Promise.all([
      db.query.building.findFirst({ where: eq(building.id, member.buildingId) }),
      getFinanceData(member.buildingId),
      db
        .select()
        .from(unitMeterReading)
        .where(eq(unitMeterReading.buildingId, member.buildingId))
        .orderBy(desc(unitMeterReading.readingDate))
        .limit(30),
      db
        .select()
        .from(buildingPoll)
        .where(eq(buildingPoll.buildingId, member.buildingId))
        .orderBy(desc(buildingPoll.createdAt)),
      db
        .select()
        .from(buildingAmenity)
        .where(eq(buildingAmenity.buildingId, member.buildingId)),
      db
        .select()
        .from(amenityBooking)
        .where(eq(amenityBooking.buildingId, member.buildingId))
        .orderBy(desc(amenityBooking.createdAt))
        .limit(30),
      db
        .select()
        .from(unitLeaseHistory)
        .where(eq(unitLeaseHistory.buildingId, member.buildingId))
        .orderBy(desc(unitLeaseHistory.createdAt))
        .limit(30),
    ]);

  const votes = polls.length
    ? await db
        .select()
        .from(buildingPollVote)
        .where(
          inArray(
            buildingPollVote.pollId,
            polls.map((p) => p.id),
          ),
        )
    : [];

  const unitLabel = (id: string) =>
    finance.units.find((u) => u.id === id)?.label ?? "—";

  return (
    <div className="space-y-6">
      <div className="page-heading">
        <div>
          <h1>مدل مدیریت و امکانات پیشرفته</h1>
          <p>
            پریست‌های مدیریت ساختمان، کنتور فرعی، نظرسنجی مجمع، مشاعات و
            مفاصاحساب
          </p>
        </div>
      </div>

      <ModulesWorkspace
        preset={b?.managementPreset ?? "fund_hybrid"}
        flags={{ ...defaultBuildingFeatureFlags, ...(b?.featureFlags ?? {}) }}
        units={finance.units
          .filter((u) => !u.deletedAt)
          .map((u) => ({
            id: u.id,
            label: u.label,
            tenantName: u.tenantName,
            ownerName: u.ownerName,
            balanceRial:
              finance.settlement.accounts.find((a) => a.unitId === u.id)
                ?.balanceRial ?? 0,
          }))}
        meters={meters.map((m) => ({
          id: m.id,
          unitLabel: unitLabel(m.unitId),
          meterType: m.meterType,
          previousValue: m.previousValue,
          currentValue: m.currentValue,
          totalRial: m.totalRial,
          readingDate: m.readingDate.toISOString(),
        }))}
        polls={polls.map((p) => ({
          id: p.id,
          title: p.title,
          status: p.status,
          weightBy: p.weightBy,
          options: p.options.map((opt) => ({
            ...opt,
            votes: votes
              .filter((v) => v.pollId === p.id && v.optionId === opt.id)
              .reduce((s, v) => s + v.weight, 0),
          })),
        }))}
        amenities={amenities.map((a) => ({
          id: a.id,
          name: a.name,
          hourlyFeeRial: a.hourlyFeeRial,
          rules: a.rules,
        }))}
        bookings={bookings.map((bk) => ({
          id: bk.id,
          amenityName:
            amenities.find((a) => a.id === bk.amenityId)?.name ?? "مشاع",
          unitLabel: unitLabel(bk.unitId),
          bookingDate: bk.bookingDate,
          startTime: bk.startTime,
          endTime: bk.endTime,
          status: bk.status,
        }))}
        clearances={clearances.map((c) => ({
          id: c.id,
          unitLabel: unitLabel(c.unitId),
          tenantName: c.tenantName,
          closingBalanceRial: c.closingBalanceRial,
          createdAt: c.createdAt.toISOString(),
        }))}
      />
    </div>
  );
}
