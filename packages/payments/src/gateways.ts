import { eq } from "drizzle-orm";
import { db, paymentGatewayConfig, type GatewayProvider } from "@vahedban/db";
import { decryptSecret } from "@vahedban/auth";

export type GatewayInitRequest = {
  orderId: string;
  amountRial: number;
  description: string;
  callbackUrl: string;
  mobile?: string;
  email?: string;
};

export type GatewayInitResult = {
  authority: string;
  redirectUrl: string;
};

export type GatewayVerifyResult = {
  ok: boolean;
  refId?: string;
  error?: string;
};

export async function initiateGatewayPayment(
  provider: GatewayProvider,
  req: GatewayInitRequest,
): Promise<GatewayInitResult> {
  const cfg = await db.query.paymentGatewayConfig.findFirst({
    where: eq(paymentGatewayConfig.provider, provider),
  });
  if (!cfg || !cfg.enabled) {
    throw new Error("این درگاه پرداخت در حال حاضر غیرفعال است.");
  }

  if (provider === "mock") {
    const authority = `MOCK-${req.orderId.slice(0, 8).toUpperCase()}`;
    const url = new URL(req.callbackUrl);
    url.searchParams.set("orderId", req.orderId);
    url.searchParams.set("provider", "mock");
    url.searchParams.set("Authority", authority);
    url.searchParams.set("Status", "OK");
    return { authority, redirectUrl: url.toString() };
  }

  if (provider === "card_to_card") {
    return {
      authority: `CARD-${req.orderId.slice(0, 8).toUpperCase()}`,
      redirectUrl: `${req.callbackUrl}?orderId=${encodeURIComponent(req.orderId)}&provider=card_to_card`,
    };
  }

  const merchantKey = cfg.encryptedMerchantKey
    ? decryptSecret(cfg.encryptedMerchantKey)
    : "";
  if (!merchantKey) {
    throw new Error("کلید پذیرنده این درگاه در پنل مدیریت تنظیم نشده است.");
  }

  if (provider === "zarinpal") {
    const host = cfg.sandbox
      ? "https://sandbox.zarinpal.com"
      : "https://payment.zarinpal.com";
    const res = await fetch(`${host}/pg/v4/payment/request.json`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        merchant_id: merchantKey,
        amount: req.amountRial,
        description: req.description,
        callback_url: req.callbackUrl,
        metadata: {
          mobile: req.mobile,
          email: req.email,
          order_id: req.orderId,
        },
      }),
      signal: AbortSignal.timeout(15000),
    });
    const json = (await res.json().catch(() => null)) as {
      data?: { code?: number; authority?: string };
      errors?: { message?: string };
    } | null;
    if (json?.data?.code !== 100 || !json.data.authority) {
      throw new Error(
        json?.errors?.message || "اتصال به درگاه زرین‌پال ناموفق بود.",
      );
    }
    return {
      authority: json.data.authority,
      redirectUrl: `${host}/pg/StartPay/${json.data.authority}`,
    };
  }

  if (provider === "zibal") {
    const res = await fetch("https://gateway.zibal.ir/v1/request", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        merchant: cfg.sandbox ? "zibal" : merchantKey,
        amount: req.amountRial,
        callbackUrl: req.callbackUrl,
        description: req.description,
        orderId: req.orderId,
        mobile: req.mobile,
      }),
      signal: AbortSignal.timeout(15000),
    });
    const json = (await res.json().catch(() => null)) as {
      result?: number;
      trackId?: number | string;
      message?: string;
    } | null;
    if (json?.result !== 100 || !json.trackId) {
      throw new Error(json?.message || "اتصال به درگاه زیبال ناموفق بود.");
    }
    const authority = String(json.trackId);
    return {
      authority,
      redirectUrl: `https://gateway.zibal.ir/start/${authority}`,
    };
  }

  if (provider === "payping") {
    const amountToman = Math.ceil(req.amountRial / 10);
    const res = await fetch("https://api.payping.ir/v2/pay", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${merchantKey}`,
      },
      body: JSON.stringify({
        amount: amountToman,
        returnUrl: req.callbackUrl,
        clientRefId: req.orderId,
        description: req.description,
        payerIdentity: req.mobile || req.email,
      }),
      signal: AbortSignal.timeout(15000),
    });
    const json = (await res.json().catch(() => null)) as {
      code?: string;
    } | null;
    if (!res.ok || !json?.code) {
      throw new Error("اتصال به درگاه پی‌پینگ ناموفق بود.");
    }
    return {
      authority: json.code,
      redirectUrl: `https://api.payping.ir/v2/pay/gotoipg/${json.code}`,
    };
  }

  throw new Error("درگاه پرداخت انتخاب‌شده پشتیبانی نمی‌شود.");
}

export async function verifyGatewayPayment(
  provider: GatewayProvider,
  params: {
    amountRial: number;
    authority: string;
    refId?: string;
    status?: string;
  },
): Promise<GatewayVerifyResult> {
  if (provider === "mock") {
    if (params.status && params.status !== "OK") {
      return { ok: false, error: "پرداخت آزمایشی لغو شد." };
    }
    return { ok: true, refId: `MOCK-REF-${Date.now().toString().slice(-6)}` };
  }

  const cfg = await db.query.paymentGatewayConfig.findFirst({
    where: eq(paymentGatewayConfig.provider, provider),
  });
  if (!cfg) return { ok: false, error: "تنظیمات درگاه یافت نشد." };

  const merchantKey = cfg.encryptedMerchantKey
    ? decryptSecret(cfg.encryptedMerchantKey)
    : "";

  if (provider === "zarinpal") {
    if (params.status !== "OK") {
      return { ok: false, error: "پرداخت توسط کاربر لغو شد." };
    }
    const host = cfg.sandbox
      ? "https://sandbox.zarinpal.com"
      : "https://payment.zarinpal.com";
    const res = await fetch(`${host}/pg/v4/payment/verify.json`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        merchant_id: merchantKey,
        amount: params.amountRial,
        authority: params.authority,
      }),
      signal: AbortSignal.timeout(15000),
    });
    const json = (await res.json().catch(() => null)) as {
      data?: { code?: number; ref_id?: number | string };
    } | null;
    if (json?.data?.code === 100 || json?.data?.code === 101) {
      return { ok: true, refId: String(json.data.ref_id ?? params.authority) };
    }
    return { ok: false, error: "تأیید تراکنش در زرین‌پال ناموفق بود." };
  }

  if (provider === "zibal") {
    const res = await fetch("https://gateway.zibal.ir/v1/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        merchant: cfg.sandbox ? "zibal" : merchantKey,
        trackId: Number(params.authority),
      }),
      signal: AbortSignal.timeout(15000),
    });
    const json = (await res.json().catch(() => null)) as {
      result?: number;
      refNumber?: number | string;
      amount?: number;
    } | null;
    if (
      (json?.result === 100 || json?.result === 201) &&
      (!json.amount || json.amount === params.amountRial)
    ) {
      return { ok: true, refId: String(json.refNumber ?? params.authority) };
    }
    return { ok: false, error: "تأیید تراکنش در زیبال ناموفق بود." };
  }

  if (provider === "payping") {
    const amountToman = Math.ceil(params.amountRial / 10);
    const res = await fetch("https://api.payping.ir/v2/pay/verify", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${merchantKey}`,
      },
      body: JSON.stringify({
        refId: params.refId || params.authority,
        amount: amountToman,
      }),
      signal: AbortSignal.timeout(15000),
    });
    if (res.ok) {
      return { ok: true, refId: params.refId || params.authority };
    }
    return { ok: false, error: "تأیید تراکنش در پی‌پینگ ناموفق بود." };
  }

  return { ok: false, error: "تأیید این روش پرداخت از طریق درگاه ممکن نیست." };
}
