"use server";

import { randomUUID } from "node:crypto";
import { z } from "zod";
import { db, supportMessage, supportTicket } from "@vahedban/db";
import { canonicalMobile } from "@vahedban/auth";

const demoSchema = z.object({
  contactName: z.string().trim().min(2, "نام خود را وارد کنید.").max(120),
  contactPhone: z.string().trim().min(10, "شماره موبایل معتبر وارد کنید."),
  unitCount: z.string().trim().optional(),
  message: z.string().trim().min(4, "شرح کوتاهی از ساختمان یا نیازتان بنویسید.").max(2000),
});

export async function submitWebsiteDemoRequest(
  raw: z.input<typeof demoSchema>,
) {
  const parsed = demoSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      ok: false as const,
      message: parsed.error.issues[0]?.message ?? "اطلاعات واردشده معتبر نیست.",
    };
  }
  const phone = canonicalMobile(parsed.data.contactPhone);
  if (!/^09\d{9}$/.test(phone)) {
    return {
      ok: false as const,
      message: "شماره موبایل معتبر وارد کنید (مثلاً ۰۹۱۲۳۴۵۶۷۸۹).",
    };
  }

  const ticketId = randomUUID();
  const subject = parsed.data.unitCount
    ? `درخواست مشاوره و دمو (${parsed.data.unitCount} واحد)`
    : "درخواست مشاوره و دمو از وب‌سایت";

  await db.transaction(async (tx) => {
    await tx.insert(supportTicket).values({
      id: ticketId,
      contactName: parsed.data.contactName,
      contactPhone: phone,
      subject,
      category: "demo",
      status: "open",
      priority: "normal",
    });
    await tx.insert(supportMessage).values({
      id: randomUUID(),
      ticketId,
      senderRole: "user",
      senderName: parsed.data.contactName,
      body: parsed.data.message,
    });
  });

  return { ok: true as const, ticketId };
}
