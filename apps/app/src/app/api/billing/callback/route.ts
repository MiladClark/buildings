import { NextResponse } from "next/server";
import { verifyCheckoutCallback } from "@vahedban/payments";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const orderId = url.searchParams.get("orderId") ?? "";
  const authority =
    url.searchParams.get("Authority") ??
    url.searchParams.get("trackId") ??
    url.searchParams.get("code") ??
    "";
  const refId = url.searchParams.get("refid") ?? undefined;
  const status = url.searchParams.get("Status") ?? url.searchParams.get("status") ?? "OK";

  const redirectBase = new URL("/manager/billing", url.origin);

  if (!orderId) {
    redirectBase.searchParams.set("error", "شناسه سفارش نامعتبر است.");
    return NextResponse.redirect(redirectBase);
  }

  try {
    const result = await verifyCheckoutCallback({
      orderId,
      authority,
      refId,
      status,
    });
    if (!result.ok) {
      redirectBase.searchParams.set(
        "error",
        result.error ?? "پرداخت ناموفق بود.",
      );
    } else {
      redirectBase.searchParams.set("paid", "1");
    }
  } catch (err) {
    redirectBase.searchParams.set(
      "error",
      err instanceof Error ? err.message : "خطا در تأیید پرداخت.",
    );
  }

  return NextResponse.redirect(redirectBase);
}
