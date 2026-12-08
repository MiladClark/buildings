import { randomUUID } from "node:crypto";
import { eq, sql } from "drizzle-orm";
import { db, building, smsLog, smsProviderConfig } from "@vahedban/db";
import { decryptSecret } from "./crypto";

export type KavenegarSendResult = {
  ok: boolean;
  mode: "live" | "demo";
  demoCode?: string;
  error?: string;
};

/**
 * Sends a Kavenegar VerifyLookup OTP using the approved `appverify` template
 * (identical pattern to d:\DEV\hosh, including `token2` WebOTP domain autofill).
 * If `buildingId` is passed, checks & deducts 1 credit from that building's SMS wallet.
 */
export async function sendKavenegarVerifyLookup(params: {
  phone: string;
  token: string;
  token2?: string;
  token3?: string;
  template?: string;
  kind?: "otp" | "invoice" | "reminder" | "notice";
  buildingId?: string | null;
  userId?: string | null;
  origin?: string;
}): Promise<KavenegarSendResult> {
  const config = await db.query.smsProviderConfig.findFirst({
    where: eq(smsProviderConfig.id, "kavenegar"),
  });

  if (!config || !config.enabled) {
    throw new Error("سرویس پیامک کاوه‌نگار فعال نیست.");
  }

  // If scoped to a building, enforce paid SMS wallet credit atomically.
  if (params.buildingId) {
    const b = await db.query.building.findFirst({
      where: eq(building.id, params.buildingId),
    });
    if (!b) throw new Error("ساختمان یافت نشد.");
    if (b.smsBalance <= 0) {
      throw new Error(
        "اعتبار پیامک ساختمان به پایان رسیده است. لطفاً با رمز عبور وارد شوید یا بسته پیامک تهیه کنید.",
      );
    }
  }

  const template = params.template || config.otpTemplate || "appverify";
  const kind = params.kind ?? "otp";

  // Demo mode: never hits external network; logs and returns code for local QA.
  if (config.mode === "demo" || !config.encryptedApiKey) {
    await db.transaction(async (tx) => {
      if (params.buildingId) {
        await tx
          .update(building)
          .set({ smsBalance: sql`GREATEST(0, ${building.smsBalance} - 1)` })
          .where(eq(building.id, params.buildingId));
      }
      await tx.insert(smsLog).values({
        id: randomUUID(),
        buildingId: params.buildingId ?? null,
        userId: params.userId ?? null,
        phone: params.phone,
        kind,
        template,
        status: "demo",
        costCredits: params.buildingId ? 1 : 0,
      });
    });
    return { ok: true, mode: "demo", demoCode: params.token };
  }

  const apiKey = decryptSecret(config.encryptedApiKey);
  const baseUrl = (config.baseUrl || "https://api.kavenegar.com/v1").replace(
    /\/+$/,
    "",
  );
  const body = new URLSearchParams({
    receptor: params.phone,
    token: params.token,
    template,
  });

  if (params.token2) {
    body.set("token2", params.token2);
  } else if (kind === "otp") {
    // Domain-bound WebOTP autofill (@%token2 #%token) matching appverify template.
    try {
      const host = new URL(
        params.origin || process.env.BETTER_AUTH_URL || "",
      ).hostname;
      if (/^[a-z0-9.-]+$/i.test(host)) body.set("token2", host);
    } catch {
      // Optional token2
    }
  }
  if (params.token3) body.set("token3", params.token3);

  try {
    const res = await fetch(
      `${baseUrl}/${encodeURIComponent(apiKey)}/verify/lookup.json`,
      {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body,
        redirect: "error",
        cache: "no-store",
        signal: AbortSignal.timeout(config.timeoutMs || 15000),
      },
    );
    const payload = (await res.json().catch(() => null)) as {
      return?: { status?: number; message?: string };
    } | null;

    if (!res.ok || payload?.return?.status !== 200) {
      const errMsg = payload?.return?.message || `HTTP ${res.status}`;
      await db.insert(smsLog).values({
        id: randomUUID(),
        buildingId: params.buildingId ?? null,
        userId: params.userId ?? null,
        phone: params.phone,
        kind,
        template,
        status: "failed",
        costCredits: 0,
        errorMessage: errMsg,
      });
      throw new Error(
        "ارسال پیامک از طریق کاوه‌نگار ناموفق بود. اتصال سرویس را بررسی کنید.",
      );
    }

    await db.transaction(async (tx) => {
      if (params.buildingId) {
        await tx
          .update(building)
          .set({ smsBalance: sql`GREATEST(0, ${building.smsBalance} - 1)` })
          .where(eq(building.id, params.buildingId));
      }
      await tx.insert(smsLog).values({
        id: randomUUID(),
        buildingId: params.buildingId ?? null,
        userId: params.userId ?? null,
        phone: params.phone,
        kind,
        template,
        status: "sent",
        costCredits: params.buildingId ? 1 : 0,
      });
    });

    return { ok: true, mode: "live" };
  } catch (err) {
    if (err instanceof Error && err.message.includes("کاوه‌نگار")) throw err;
    await db.insert(smsLog).values({
      id: randomUUID(),
      buildingId: params.buildingId ?? null,
      userId: params.userId ?? null,
      phone: params.phone,
      kind,
      template,
      status: "failed",
      costCredits: 0,
      errorMessage: err instanceof Error ? err.message : "network error",
    });
    throw new Error("ارتباط با سامانه پیامک کاوه‌نگار برقرار نشد.");
  }
}
