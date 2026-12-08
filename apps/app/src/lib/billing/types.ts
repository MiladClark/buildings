export type AllocationMethod =
  | "per_person"
  | "per_unit"
  | "per_area"
  | "mixed_area_person"
  | "weighted"
  | "fixed_per_unit"
  | "excluded";

export type PayerRole = "resident" | "owner";

export type UnitStatus = "occupied" | "empty" | "owner_occupied";

export interface UnitSnapshot {
  unitId: string;
  label: string;
  occupantCount: number;
  status: UnitStatus;
  temporarilyAbsent?: boolean;
  areaSqm?: number | null;
  blockName?: string | null;
  chargeWeight?: number | null;
}

export interface CategoryInput {
  id: string;
  name: string;
  allocationMethod: AllocationMethod;
  includeEmptyUnits: boolean;
  fixedMonthlyAmount?: number | null;
  payerRole?: PayerRole;
}

export interface ExpenseInput {
  categoryId: string;
  amountRial: number;
  description?: string | null;
  includeEmptyUnits?: boolean | null;
  payerRole?: PayerRole | null;
  blockName?: string | null;
}

export interface BuildingAllocationSettings {
  perUnitIncludeEmpty: boolean;
  fundIncludeEmpty?: boolean;
  periodMonths?: number;
  mixedAreaPercent?: number;
  mixedPersonPercent?: number;
}

export interface UnitAllocationLine {
  unitId: string;
  categoryId: string;
  categoryName: string;
  amountRial: number;
  basis: string;
  payerRole: PayerRole;
}

export interface AllocationPreview {
  lines: UnitAllocationLine[];
  byUnit: Record<
    string,
    {
      totalRial: number;
      residentTotalRial: number;
      ownerTotalRial: number;
      lines: UnitAllocationLine[];
    }
  >;
}
