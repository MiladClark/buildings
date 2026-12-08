import { cookies } from "next/headers";
import { and, eq, gt } from "drizzle-orm";
import { db, session as sessionTable, user } from "@vahedban/db";
import { isSuperAdminPhone } from "@vahedban/auth";

export const ADMIN_COOKIE = "vahedban_admin_session";

export async function getSuperAdminUser() {
  const jar = await cookies();
  const token =
    jar.get(ADMIN_COOKIE)?.value ??
    jar.get("__Secure-better-auth.session_token")?.value ??
    jar.get("better-auth.session_token")?.value;

  if (!token) return null;

  const rawToken = token.includes(".") ? token.split(".")[0] : token;
  const rows = await db
    .select({ user, session: sessionTable })
    .from(sessionTable)
    .innerJoin(user, eq(sessionTable.userId, user.id))
    .where(
      and(
        eq(sessionTable.token, rawToken),
        gt(sessionTable.expiresAt, new Date()),
      ),
    )
    .limit(1);

  const found = rows[0]?.user;
  if (!found) return null;
  if (found.isSuperAdmin || isSuperAdminPhone(found.phone)) {
    return found;
  }
  return null;
}

export async function requireSuperAdmin() {
  const admin = await getSuperAdminUser();
  if (!admin) throw new Error("UNAUTHORIZED_SUPER_ADMIN");
  return admin;
}
