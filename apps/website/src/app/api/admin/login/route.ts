import { randomBytes, randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { and, eq, or } from "drizzle-orm";
import { verifyPassword } from "better-auth/crypto";
import { account, db, session as sessionTable, user } from "@vahedban/db";
import { canonicalMobile, isSuperAdminPhone } from "@vahedban/auth";
import { ADMIN_COOKIE } from "@/lib/admin-auth";

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => null)) as {
      identifier?: string;
      password?: string;
    } | null;
    const rawId = String(body?.identifier ?? "").trim();
    const password = String(body?.password ?? "");
    if (!rawId || !password) {
      return NextResponse.json(
        { message: "شماره موبایل یا ایمیل و رمز عبور را وارد کنید." },
        { status: 400 },
      );
    }

    const mobile = canonicalMobile(rawId);
    const foundUser = await db.query.user.findFirst({
      where: or(
        eq(user.email, rawId.toLowerCase()),
        eq(user.phone, mobile),
      ),
    });
    if (!foundUser) {
      return NextResponse.json(
        { message: "اطلاعات ورود صحیح نیست." },
        { status: 401 },
      );
    }

    if (!foundUser.isSuperAdmin && !isSuperAdminPhone(foundUser.phone)) {
      return NextResponse.json(
        { message: "این حساب دسترسی مدیریت کل سامانه (سوپرادمین) ندارد." },
        { status: 403 },
      );
    }

    const cred = await db.query.account.findFirst({
      where: and(
        eq(account.userId, foundUser.id),
        eq(account.providerId, "credential"),
      ),
    });
    if (!cred?.password) {
      return NextResponse.json(
        { message: "رمز عبور برای این حساب ثبت نشده است." },
        { status: 401 },
      );
    }

    const valid = await verifyPassword({ hash: cred.password, password });
    if (!valid) {
      return NextResponse.json(
        { message: "رمز عبور نادرست است." },
        { status: 401 },
      );
    }

    const token = randomBytes(32).toString("hex");
    const now = new Date();
    const expiresAt = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000);
    await db.insert(sessionTable).values({
      id: randomUUID(),
      userId: foundUser.id,
      token,
      createdAt: now,
      updatedAt: now,
      expiresAt,
    });

    const jar = await cookies();
    jar.set(ADMIN_COOKIE, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      expires: expiresAt,
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      {
        message:
          err instanceof Error ? err.message : "خطا در ورود به پنل مدیریت کل.",
      },
      { status: 500 },
    );
  }
}
