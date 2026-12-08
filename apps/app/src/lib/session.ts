import { cookies, headers } from "next/headers";
import { eq } from "drizzle-orm";

import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { building, membership } from "@/lib/db/schema";

export const ACTIVE_BUILDING_COOKIE = "vahedban_building_id";

export async function getSession() {
  return auth.api.getSession({ headers: await headers() });
}

export async function requireSession() {
  const session = await getSession();
  if (!session) {
    throw new Error("UNAUTHORIZED");
  }
  return session;
}

export async function readActiveBuildingCookie(): Promise<string | null> {
  try {
    const jar = await cookies();
    return jar.get(ACTIVE_BUILDING_COOKIE)?.value ?? null;
  } catch {
    return null;
  }
}

export async function getMembershipForUser(
  userId: string,
  preferredBuildingId?: string | null,
) {
  const rows = await db
    .select()
    .from(membership)
    .where(eq(membership.userId, userId));
  if (!rows.length) return null;

  const targetId =
    preferredBuildingId !== undefined
      ? preferredBuildingId
      : await readActiveBuildingCookie();

  if (targetId) {
    const matched = rows.find((r) => r.buildingId === targetId);
    if (matched) return matched;
  }
  return rows[0] ?? null;
}

export async function listUserBuildings(userId: string) {
  return db
    .select({ membership, building })
    .from(membership)
    .innerJoin(building, eq(membership.buildingId, building.id))
    .where(eq(membership.userId, userId));
}

export async function requireManager() {
  const session = await requireSession();
  const member = await getMembershipForUser(session.user.id);
  if (!member || member.role !== "manager") {
    throw new Error("FORBIDDEN");
  }
  return { session, member };
}

export async function requireResident() {
  const session = await requireSession();
  const member = await getMembershipForUser(session.user.id);
  if (
    !member ||
    (member.role !== "resident" &&
      !(member.role === "manager" && member.unitId))
  ) {
    throw new Error("FORBIDDEN");
  }
  return { session, member };
}
