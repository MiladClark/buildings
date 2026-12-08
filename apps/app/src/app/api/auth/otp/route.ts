import { randomBytes, randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { eq } from "drizzle-orm";
import { z } from "zod";
import {
  canonicalMobile,
  createOtpChallenge,
  isSuperAdminPhone,
  verifyOtpChallenge,
} from "@vahedban/auth";
import { db, building, membership, session as sessionTable, user } from "@vahedban/db";

const requestSchema = z.object({
  action: z.literal("request"),
  phone: z.string().min(10),
});

const verifySchema = z.object({
  action: z.literal("verify"),
  challengeId: z.string().uuid(),
  code: z.string().min(5),
});

export async function POST(request: Request) {
  try {
    const raw = await request.json().catch(() => null);
    if (!raw || typeof raw !== "object") {
      return NextResponse.json(
        { message: "درخواست نامعتبر است." },
        { status: 400 },
      );
    }

    if ((raw as { action?: string }).action === "request") {
      const parsed = requestSchema.safeParse(raw);
      if (!parsed.success) {
        return NextResponse.json(
          { message: "شماره موبایل معتبر نیست." },
          { status: 400 },
        );
      }
      const phone = canonicalMobile(parsed.data.phone);
      const foundUser = await db.query.user.findFirst({
        where: eq(user.phone, phone),
      });
      if (!foundUser) {
        return NextResponse.json(
          { message: "حسابی با این شماره موبایل پیدا نشد." },
          { status: 404 },
        );
      }

      // Check whether user's building has paid Kavenegar SMS OTP enabled & balance > 0
      const memberships = await db
        .select({ membership, building })
        .from(membership)
        .innerJoin(building, eq(membership.buildingId, building.id))
        .where(eq(membership.userId, foundUser.id));

      const smsEnabledBuilding = memberships.find(
        (m) => m.building.featureFlags?.smsOtpEnabled && m.building.smsBalance > 0,
      );

      if (!smsEnabledBuilding && !foundUser.isSuperAdmin && !isSuperAdminPhone(phone)) {
        return NextResponse.json(
          {
            message:
              "ورود پیامکی برای ساختمان شما فعال نیست (یا اعتبار پیامک تمام شده است). می‌توانید رایگان با رمز عبور وارد شوید یا بسته پیامک تهیه کنید.",
          },
          { status: 402 },
        );
      }

      const challenge = await createOtpChallenge({
        phone,
        purpose: "login",
        buildingId: smsEnabledBuilding?.building.id ?? null,
        origin: request.headers.get("origin") ?? undefined,
      });

      return NextResponse.json({
        challengeId: challenge.challengeId,
        mode: challenge.mode,
        demoCode: challenge.demoCode,
      });
    }

    if ((raw as { action?: string }).action === "verify") {
      const parsed = verifySchema.safeParse(raw);
      if (!parsed.success) {
        return NextResponse.json(
          { message: "کد تایید ۵ رقمی را کامل وارد کنید." },
          { status: 400 },
        );
      }

      const verified = await verifyOtpChallenge({
        challengeId: parsed.data.challengeId,
        code: parsed.data.code,
      });

      const foundUser = await db.query.user.findFirst({
        where: eq(user.phone, verified.phone),
      });
      if (!foundUser) {
        return NextResponse.json(
          { message: "حساب کاربری یافت نشد." },
          { status: 404 },
        );
      }

      // Issue a Better Auth compatible session row & cookie
      const token = randomBytes(32).toString("hex");
      const now = new Date();
      const expiresAt = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

      await db.insert(sessionTable).values({
        id: randomUUID(),
        userId: foundUser.id,
        token,
        createdAt: now,
        updatedAt: now,
        expiresAt,
        ipAddress: request.headers.get("x-forwarded-for") ?? null,
        userAgent: request.headers.get("user-agent") ?? null,
      });

      const jar = await cookies();
      const cookieName =
        process.env.NODE_ENV === "production"
          ? "__Secure-better-auth.session_token"
          : "better-auth.session_token";
      jar.set(cookieName, token, {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
        expires: expiresAt,
      });

      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ message: "عملیات نامعتبر است." }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      {
        message:
          err instanceof Error ? err.message : "خطا در پردازش ورود پیامکی.",
      },
      { status: 400 },
    );
  }
}
