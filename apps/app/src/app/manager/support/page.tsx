import { asc, desc, eq, inArray } from "drizzle-orm";
import { db, supportMessage, supportTicket } from "@vahedban/db";
import { requireManager } from "@/lib/session";
import { SupportDesk } from "@/components/finance/support-desk";

export default async function ManagerSupportPage() {
  const { member } = await requireManager();
  const tickets = await db
    .select()
    .from(supportTicket)
    .where(eq(supportTicket.buildingId, member.buildingId))
    .orderBy(desc(supportTicket.updatedAt));

  const messages = tickets.length
    ? await db
        .select()
        .from(supportMessage)
        .where(
          inArray(
            supportMessage.ticketId,
            tickets.map((t) => t.id),
          ),
        )
        .orderBy(asc(supportMessage.createdAt))
    : [];

  return (
    <div className="space-y-6">
      <div className="page-heading">
        <div>
          <h1>پشتیبانی و گفتگو با تیم واحدبان</h1>
          <p>ثبت تیکت، پیگیری سفارش‌ها و دریافت مشاوره راه‌اندازی</p>
        </div>
      </div>

      <SupportDesk
        tickets={tickets.map((t) => ({
          id: t.id,
          subject: t.subject,
          category: t.category,
          status: t.status,
          priority: t.priority,
          createdAt: t.createdAt.toISOString(),
          messages: messages
            .filter((m) => m.ticketId === t.id)
            .map((m) => ({
              id: m.id,
              senderRole: m.senderRole,
              senderName: m.senderName,
              body: m.body,
              createdAt: m.createdAt.toISOString(),
            })),
        }))}
      />
    </div>
  );
}
