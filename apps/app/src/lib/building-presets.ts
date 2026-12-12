import { randomUUID } from "node:crypto";
import {
  defaultBuildingFeatureFlags,
  type BuildingFeatureFlags,
  type ManagementPreset,
} from "@vahedban/db";

export function presetCategories(buildingId: string, preset: ManagementPreset) {
  const base = [
    {
      id: randomUUID(),
      buildingId,
      name: "آب ساختمان",
      slug: "water",
      kind: "variable" as const,
      allocationMethod: "per_person" as const,
      payerRole: "resident" as const,
      includeEmptyUnits: false,
      sortOrder: 1,
    },
    {
      id: randomUUID(),
      buildingId,
      name: "برق مشاعات",
      slug: "common-electricity",
      kind: "variable" as const,
      allocationMethod:
        preset === "mixed_area_person"
          ? ("mixed_area_person" as const)
          : ("per_unit" as const),
      payerRole: "resident" as const,
      includeEmptyUnits: true,
      sortOrder: 2,
    },
    {
      id: randomUUID(),
      buildingId,
      name: "نظافت و سرایداری",
      slug: "cleaning",
      kind: "variable" as const,
      allocationMethod: "per_unit" as const,
      payerRole: "resident" as const,
      includeEmptyUnits: true,
      sortOrder: 3,
    },
    {
      id: randomUUID(),
      buildingId,
      name: "آسانسور و سرویس دوره‌ای",
      slug: "elevator",
      kind: "variable" as const,
      allocationMethod:
        preset === "floor_weight"
          ? ("weighted" as const)
          : ("per_unit" as const),
      payerRole: "resident" as const,
      includeEmptyUnits: true,
      sortOrder: 4,
    },
    {
      id: randomUUID(),
      buildingId,
      name: "تعمیرات اساسی و عمرانی",
      slug: "repairs",
      kind: "variable" as const,
      allocationMethod:
        preset === "mixed_area_person" || preset === "multi_block"
          ? ("per_area" as const)
          : ("per_unit" as const),
      payerRole: "owner" as const,
      includeEmptyUnits: true,
      sortOrder: 5,
    },
    {
      id: randomUUID(),
      buildingId,
      name: "گاز اختصاصی",
      slug: "gas",
      kind: "variable" as const,
      allocationMethod: "excluded" as const,
      payerRole: "resident" as const,
      includeEmptyUnits: false,
      sortOrder: 6,
    },
  ];
  return base;
}

export function presetFeatureFlags(
  preset: ManagementPreset,
): BuildingFeatureFlags {
  return {
    ...defaultBuildingFeatureFlags,
    multiBlockEnabled: preset === "multi_block",
    parkingEnabled: preset === "multi_block" || preset === "floor_weight",
    mixedAreaPercent: 70,
    mixedPersonPercent: 30,
  };
}
