import type { UnitSnapshot } from "./types";

type Occupancy = Pick<
  UnitSnapshot,
  "status" | "occupantCount" | "temporarilyAbsent"
>;

/** Keep the usual household size on file, but bill only people currently present. */
export function effectiveOccupants(unit: Occupancy): number {
  return unit.temporarilyAbsent || unit.status === "empty"
    ? 0
    : Math.max(0, unit.occupantCount);
}

/** Empty units strictly follow includeEmpty; occupied/absent units always pay common shares. */
export function paysUnitCharges(
  unit: Pick<Occupancy, "status" | "temporarilyAbsent">,
  includeEmpty: boolean,
): boolean {
  if (unit.status === "empty") return includeEmpty;
  return true;
}
