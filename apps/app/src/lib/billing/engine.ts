import { effectiveOccupants, paysUnitCharges } from "./occupancy";
import type {
  AllocationPreview,
  BuildingAllocationSettings,
  CategoryInput,
  ExpenseInput,
  PayerRole,
  UnitAllocationLine,
  UnitSnapshot,
} from "./types";
import { ceilRialToWholeToman, toPersianDigits as fa } from "@/lib/format/money";

/**
 * Allocate total across weighted units, rounding each positive share UP to whole
 * Tomans (exact multiples of 10 Rial) using BigInt arithmetic so fractional
 * decimals never appear and equal weights always get identical amounts.
 */
function distributeRoundedUp(
  total: number,
  weights: { unitId: string; weight: number }[],
): Record<string, number> {
  const weightSum = weights.reduce((s, w) => s + w.weight, 0);
  if (weightSum <= 0 || total <= 0) {
    return Object.fromEntries(weights.map((w) => [w.unitId, 0]));
  }
  const ten = BigInt(10);
  const one = BigInt(1);
  const denom = BigInt(weightSum) * ten;
  const totalBig = BigInt(total);
  const result: Record<string, number> = {};
  for (const w of weights) {
    if (w.weight <= 0) {
      result[w.unitId] = 0;
    } else {
      const numerator = totalBig * BigInt(w.weight);
      const wholeTomans = (numerator + denom - one) / denom;
      result[w.unitId] = Number(wholeTomans * ten);
    }
  }
  return result;
}

type ExpenseBucket = {
  categoryId: string;
  includeEmpty: boolean;
  payerRole: PayerRole;
  blockName: string | null;
  amountRial: number;
};

export function allocatePeriodCharges(
  units: UnitSnapshot[],
  categories: CategoryInput[],
  expenses: ExpenseInput[],
  building: BuildingAllocationSettings,
): AllocationPreview {
  const categoryMap = new Map(categories.map((c) => [c.id, c]));
  const lines: UnitAllocationLine[] = [];

  const buckets = new Map<string, ExpenseBucket>();
  const addBucket = (bucket: ExpenseBucket) => {
    const key = `${bucket.categoryId}:${bucket.includeEmpty ? 1 : 0}:${bucket.payerRole}:${bucket.blockName ?? "*"}`;
    const existing = buckets.get(key);
    if (existing) existing.amountRial += bucket.amountRial;
    else buckets.set(key, { ...bucket });
  };

  for (const e of expenses) {
    const category = categoryMap.get(e.categoryId);
    if (!category || category.allocationMethod === "excluded" || e.amountRial <= 0)
      continue;
    const includeEmpty =
      e.includeEmptyUnits !== undefined && e.includeEmptyUnits !== null
        ? e.includeEmptyUnits
        : category.includeEmptyUnits || building.perUnitIncludeEmpty;
    const payerRole: PayerRole =
      e.payerRole ?? category.payerRole ?? "resident";
    addBucket({
      categoryId: e.categoryId,
      includeEmpty,
      payerRole,
      blockName: e.blockName?.trim() || null,
      amountRial: e.amountRial,
    });
  }

  for (const category of categories) {
    if (
      category.allocationMethod === "fixed_per_unit" &&
      (category.fixedMonthlyAmount ?? 0) > 0 &&
      ![...buckets.values()].some((b) => b.categoryId === category.id)
    ) {
      addBucket({
        categoryId: category.id,
        includeEmpty: category.includeEmptyUnits || building.perUnitIncludeEmpty,
        payerRole: category.payerRole ?? "resident",
        blockName: null,
        amountRial: category.fixedMonthlyAmount!,
      });
    }
  }

  const areaPct = building.mixedAreaPercent ?? 70;
  const personPct = building.mixedPersonPercent ?? 30;

  for (const bucket of buckets.values()) {
    const category = categoryMap.get(bucket.categoryId);
    if (!category || category.allocationMethod === "excluded" || bucket.amountRial <= 0) {
      continue;
    }

    const scopedUnits = bucket.blockName
      ? units.filter((u) => (u.blockName?.trim() || "") === bucket.blockName)
      : units;
    const blockSuffix = bucket.blockName ? ` · بلوک ${bucket.blockName}` : "";

    if (category.allocationMethod === "per_person") {
      const totalOccupants = scopedUnits.reduce(
        (s, u) => s + effectiveOccupants(u),
        0,
      );
      if (totalOccupants <= 0) continue;
      const shares = distributeRoundedUp(
        bucket.amountRial,
        scopedUnits.map((u) => ({
          unitId: u.unitId,
          weight: effectiveOccupants(u),
        })),
      );
      for (const unit of scopedUnits) {
        const occ = effectiveOccupants(unit);
        if (occ <= 0 && !(unit.temporarilyAbsent && unit.status !== "empty"))
          continue;
        lines.push({
          unitId: unit.unitId,
          categoryId: category.id,
          categoryName: category.name,
          amountRial: shares[unit.unitId] ?? 0,
          payerRole: bucket.payerRole,
          basis:
            unit.temporarilyAbsent && unit.status !== "empty"
              ? `غیبت موقت · ۰ نفر حاضر از ${fa(String(totalOccupants))} نفر${blockSuffix}`
              : `${fa(String(occ))} نفر از ${fa(String(totalOccupants))} نفر${blockSuffix}`,
        });
      }
    } else if (category.allocationMethod === "per_unit") {
      const eligible = scopedUnits.filter((u) =>
        paysUnitCharges(u, bucket.includeEmpty),
      );
      if (eligible.length === 0) continue;
      const shares = distributeRoundedUp(
        bucket.amountRial,
        eligible.map((u) => ({ unitId: u.unitId, weight: 1 })),
      );
      for (const unit of eligible) {
        lines.push({
          unitId: unit.unitId,
          categoryId: category.id,
          categoryName: category.name,
          amountRial: shares[unit.unitId] ?? 0,
          payerRole: bucket.payerRole,
          basis: `تقسیم مساوی بین ${fa(String(eligible.length))} واحد${blockSuffix}`,
        });
      }
    } else if (category.allocationMethod === "per_area") {
      const eligible = scopedUnits.filter(
        (u) => paysUnitCharges(u, bucket.includeEmpty) && (u.areaSqm ?? 0) > 0,
      );
      const totalArea = eligible.reduce((s, u) => s + (u.areaSqm ?? 0), 0);
      if (totalArea <= 0) continue;
      const shares = distributeRoundedUp(
        bucket.amountRial,
        eligible.map((u) => ({ unitId: u.unitId, weight: u.areaSqm ?? 0 })),
      );
      for (const unit of eligible) {
        lines.push({
          unitId: unit.unitId,
          categoryId: category.id,
          categoryName: category.name,
          amountRial: shares[unit.unitId] ?? 0,
          payerRole: bucket.payerRole,
          basis: `${fa(String(unit.areaSqm ?? 0))} متر از ${fa(String(totalArea))} متر${blockSuffix}`,
        });
      }
    } else if (category.allocationMethod === "mixed_area_person") {
      const areaEligible = scopedUnits.filter(
        (u) => paysUnitCharges(u, bucket.includeEmpty) && (u.areaSqm ?? 0) > 0,
      );
      const totalArea = areaEligible.reduce((s, u) => s + (u.areaSqm ?? 0), 0);
      const totalOcc = scopedUnits.reduce(
        (s, u) => s + effectiveOccupants(u),
        0,
      );
      const areaBudget = Math.round((bucket.amountRial * areaPct) / 100);
      const personBudget = bucket.amountRial - areaBudget;

      const areaShares =
        totalArea > 0
          ? distributeRoundedUp(
              areaBudget,
              areaEligible.map((u) => ({
                unitId: u.unitId,
                weight: u.areaSqm ?? 0,
              })),
            )
          : {};
      const personShares =
        totalOcc > 0
          ? distributeRoundedUp(
              personBudget,
              scopedUnits.map((u) => ({
                unitId: u.unitId,
                weight: effectiveOccupants(u),
              })),
            )
          : {};

      for (const unit of scopedUnits) {
        const share =
          (areaShares[unit.unitId] ?? 0) + (personShares[unit.unitId] ?? 0);
        if (share <= 0) continue;
        lines.push({
          unitId: unit.unitId,
          categoryId: category.id,
          categoryName: category.name,
          amountRial: ceilRialToWholeToman(share),
          payerRole: bucket.payerRole,
          basis: `ترکیبی ${fa(String(areaPct))}٪ متراژ + ${fa(String(personPct))}٪ نفرات${blockSuffix}`,
        });
      }
    } else if (category.allocationMethod === "weighted") {
      const eligible = scopedUnits.filter(
        (u) =>
          paysUnitCharges(u, bucket.includeEmpty) &&
          (u.chargeWeight ?? 100) > 0,
      );
      const weightSum = eligible.reduce(
        (s, u) => s + (u.chargeWeight ?? 100),
        0,
      );
      if (weightSum <= 0) continue;
      const shares = distributeRoundedUp(
        bucket.amountRial,
        eligible.map((u) => ({
          unitId: u.unitId,
          weight: u.chargeWeight ?? 100,
        })),
      );
      for (const unit of eligible) {
        const factor = ((unit.chargeWeight ?? 100) / 100).toFixed(2).replace(/\.00$/, "");
        lines.push({
          unitId: unit.unitId,
          categoryId: category.id,
          categoryName: category.name,
          amountRial: shares[unit.unitId] ?? 0,
          payerRole: bucket.payerRole,
          basis: `ضریب وزنی ${fa(factor)}×${blockSuffix}`,
        });
      }
    } else if (category.allocationMethod === "fixed_per_unit") {
      const eligible = scopedUnits.filter((u) =>
        paysUnitCharges(u, bucket.includeEmpty),
      );
      const months = building.periodMonths ?? 1;
      const fixed = ceilRialToWholeToman(
        (category.fixedMonthlyAmount ?? 0) * months,
      );
      if (fixed <= 0) continue;
      for (const unit of eligible) {
        lines.push({
          unitId: unit.unitId,
          categoryId: category.id,
          categoryName: category.name,
          amountRial: fixed,
          payerRole: bucket.payerRole,
          basis:
            months > 1
              ? `مبلغ ثابت (${fa(String(months))} ماه)${blockSuffix}`
              : `مبلغ ثابت هر واحد${blockSuffix}`,
        });
      }
    }
  }

  const byUnit: AllocationPreview["byUnit"] = {};
  for (const unit of units) {
    byUnit[unit.unitId] = {
      totalRial: 0,
      residentTotalRial: 0,
      ownerTotalRial: 0,
      lines: [],
    };
  }
  for (const line of lines) {
    const entry = byUnit[line.unitId];
    if (!entry) continue;
    entry.lines.push(line);
    entry.totalRial += line.amountRial;
    if (line.payerRole === "owner") entry.ownerTotalRial += line.amountRial;
    else entry.residentTotalRial += line.amountRial;
  }

  return { lines, byUnit };
}
