import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { eq } from "drizzle-orm";
import { db, session as sessionTable } from "@vahedban/db";
import { ADMIN_COOKIE } from "@/lib/admin-auth";

export async function POST() {
  const jar = await cookies();
  const token = jar.get(ADMIN_COOKIE)?.value;
  if (token) {
    await db.delete(sessionTable).where(eq(sessionTable.token, token));
  }
  jar.delete(ADMIN_COOKIE);
  return NextResponse.json({ ok: true });
}
