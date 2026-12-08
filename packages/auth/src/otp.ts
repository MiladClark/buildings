import { randomInt, randomUUID } from "node:crypto";
import { and, eq, gt, sql } from "drizzle-orm";
import { db, otpChallenge } from "@vahedban/db";
import { sha256 } from "./crypto";
import { sendKavenegarVerifyLookup } from "./kavenegar";

export function canonicalMobile(value: string): string {
  const latin = value
    .replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
    .replace(/\D/g, "");
  if (/^989\d{9}$/.test(latin)) return `0${latin.slice(2)}`;
  if (/^9\d{9}$/.test(latin)) return `0${latin}`;
  return latin;
}

export function isValidIranMobile(value: string): boolean {
  return /^09\d{9}$/.test(canonicalMobile(value));
}

export function isSuperAdminPhone(phone: string | null | undefined): boolean {
  if (!phone) return false;
  const clean = canonicalMobile(phone);
  const configured = (process.env.SUPER_ADMIN_PHONES || process.env.ADMIN_PHONE || "")
    .split(",")
    .map((p) => canonicalMobile(p))
    .filter((p) => /^09\d{9}$/.test(p));
  return configured.includes(clean);
}

export async function createOtpChallenge(params: {
  phone: string;
  purpose: "login" | "signup" | "admin";
  buildingId?: string | null;
  origin?: string;
}) {
  const phone = canonicalMobile(params.phone);
  if (!/^09\d{9}$/.test(phone)) {
    throw new Error("شماره موبایل معتبر وارد کنید (مثلاً ۰۹۱۲۳۴۵۶۷۸۹).");
  }

  const created = await db.transaction(async (tx) => {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${phone}))`);
    const oneMinAgo = new Date(Date.now() - 60_000);
    const recent = await tx
      .select({ id: otpChallenge.id })
      .from(otpChallenge)
      .where(
        and(
          eq(otpChallenge.phone, phone),
          gt(otpChallenge.createdAt, oneMinAgo),
        ),
      )
      .limit(1);
    if (recent.length > 0) {
      throw new Error("برای ارسال مجدد کد ورود، یک دقیقه صبر کنید.");
    }

    const id = randomUUID();
    const code = randomInt(0, 100_000).toString().padStart(5, "0");
    await tx.insert(otpChallenge).values({
      id,
      phone,
      buildingId: params.buildingId ?? null,
      purpose: params.purpose,
      codeHash: sha256(`${id}:${code}`),
      attempts: 0,
      expiresAt: new Date(Date.now() + 5 * 60_000),
    });
    return { id, code };
  });

  try {
    const sent = await sendKavenegarVerifyLookup({
      phone,
      token: created.code,
      kind: "otp",
      buildingId: params.buildingId ?? null,
      origin: params.origin,
    });
    return {
      challengeId: created.id,
      mode: sent.mode,
      demoCode: sent.demoCode,
    };
  } catch (err) {
    await db.delete(otpChallenge).where(eq(otpChallenge.id, created.id));
    throw err;
  }
}

export async function verifyOtpChallenge(params: {
  challengeId: string;
  code: string;
}) {
  const cleanCode = params.code
    .replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
    .replace(/\D/g, "");

  if (!/^\d{5}$/.test(cleanCode)) {
    throw new Error("کد تایید ۵ رقمی را کامل وارد کنید.");
  }

  return db.transaction(async (tx) => {
    const row = await tx.query.otpChallenge.findFirst({
      where: eq(otpChallenge.id, params.challengeId),
    });
    if (!row || row.expiresAt.getTime() < Date.now() || row.attempts >= 5) {
      throw new Error("کد منقضی شده است. لطفاً دوباره درخواست کد دهید.");
    }
    await tx
      .update(otpChallenge)
      .set({ attempts: row.attempts + 1 })
      .where(eq(otpChallenge.id, row.id));

    if (sha256(`${row.id}:${cleanCode}`) !== row.codeHash) {
      throw new Error("کد واردشده صحیح نیست.");
    }

    await tx.delete(otpChallenge).where(eq(otpChallenge.id, row.id));
    return {
      phone: row.phone,
      buildingId: row.buildingId,
      purpose: row.purpose,
    };
  });
}
