"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Headphones, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import {
  createManagerSupportTicket,
  replyManagerSupportTicket,
} from "@/lib/actions/saas-manager";
import { formatJalaliDate } from "@/lib/format/jalali";

const ticketSchema = z.object({
  subject: z.string().trim().min(3, "موضوع تیکت حداقل ۳ حرف باشد."),
  category: z.enum(["support", "sales", "demo", "billing"]),
  priority: z.enum(["normal", "urgent"]),
  body: z.string().trim().min(5, "توضیح درخواست را وارد کنید."),
});

type TicketValues = z.infer<typeof ticketSchema>;

type TicketItem = {
  id: string;
  subject: string;
  category: string;
  status: string;
  priority: string;
  createdAt: string;
  messages: {
    id: string;
    senderRole: "user" | "admin";
    senderName: string;
    body: string;
    createdAt: string;
  }[];
};

export function SupportDesk({ tickets }: { tickets: TicketItem[] }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [replyText, setReplyText] = useState<Record<string, string>>({});

  const form = useForm<TicketValues>({
    resolver: zodResolver(ticketSchema),
    defaultValues: {
      subject: "",
      category: "support",
      priority: "normal",
      body: "",
    },
  });

  async function onSubmit(values: TicketValues) {
    try {
      await createManagerSupportTicket(values);
      toast.success("تیکت پشتیبانی ثبت شد.");
      form.reset();
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "خطا در ثبت تیکت.");
    }
  }

  function handleReply(ticketId: string) {
    const text = (replyText[ticketId] ?? "").trim();
    if (!text) return;
    startTransition(async () => {
      try {
        await replyManagerSupportTicket(ticketId, text);
        setReplyText((prev) => ({ ...prev, [ticketId]: "" }));
        toast.success("پاسخ شما ارسال شد.");
        router.refresh();
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "ارسال پاسخ ناموفق بود.");
      }
    });
  }

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[1fr_1.4fr]">
      <section className="panel p-6">
        <div className="mb-4 flex items-center gap-2">
          <Headphones size={18} className="text-primary" />
          <h2 className="panel-title">ثبت تیکت پشتیبانی</h2>
        </div>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <div className="form-field">
            <label htmlFor="sup-subject">موضوع</label>
            <Input
              id="sup-subject"
              placeholder="مثلاً راهنمایی اتصال پیامک یا درگاه"
              {...form.register("subject")}
            />
            {form.formState.errors.subject && (
              <p className="text-xs text-destructive">
                {form.formState.errors.subject.message}
              </p>
            )}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="form-field">
              <label htmlFor="sup-cat">بخش</label>
              <Select
                id="sup-cat"
                value={form.watch("category")}
                onValueChange={(v) =>
                  form.setValue("category", v as TicketValues["category"])
                }
              >
                <option value="support">پشتیبانی فنی</option>
                <option value="billing">مالی و اشتراک</option>
                <option value="sales">فروش و ارتقا</option>
                <option value="demo">درخواست مشاوره</option>
              </Select>
            </div>
            <div className="form-field">
              <label htmlFor="sup-prio">اولویت</label>
              <Select
                id="sup-prio"
                value={form.watch("priority")}
                onValueChange={(v) =>
                  form.setValue("priority", v as TicketValues["priority"])
                }
              >
                <option value="normal">عادی</option>
                <option value="urgent">فوری</option>
              </Select>
            </div>
          </div>
          <div className="form-field">
            <label htmlFor="sup-body">شرح درخواست</label>
            <textarea
              id="sup-body"
              rows={4}
              className="form-control !h-auto resize-y"
              placeholder="جزئیات سؤال یا مشکل را بنویسید..."
              {...form.register("body")}
            />
            {form.formState.errors.body && (
              <p className="text-xs text-destructive">
                {form.formState.errors.body.message}
              </p>
            )}
          </div>
          <Button
            type="submit"
            disabled={form.formState.isSubmitting}
            className="w-full"
          >
            <Send size={14} />
            ارسال تیکت
          </Button>
        </form>
      </section>

      <section className="space-y-4">
        {tickets.length === 0 ? (
          <div className="panel p-8 text-center text-xs text-muted-foreground">
            هنوز تیکتی ثبت نکرده‌اید. هر زمان نیاز به راهنمایی داشتید از فرم
            کناری پیام بفرستید.
          </div>
        ) : (
          tickets.map((t) => (
            <div key={t.id} className="panel space-y-4 p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold">{t.subject}</h3>
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    {formatJalaliDate(new Date(t.createdAt))}
                  </p>
                </div>
                <span
                  className={`status ${
                    t.status === "answered"
                      ? "status-success"
                      : t.status === "closed"
                        ? "status-neutral"
                        : "status-warning"
                  }`}
                >
                  {t.status === "answered"
                    ? "پاسخ داده‌شده"
                    : t.status === "closed"
                      ? "بسته‌شده"
                      : "در انتظار پاسخ"}
                </span>
              </div>
              <div className="space-y-2.5 border-t border-border pt-3">
                {t.messages.map((m) => (
                  <div
                    key={m.id}
                    className={`rounded-xl px-4 py-3 text-xs leading-6 ${
                      m.senderRole === "admin"
                        ? "border border-primary/20 bg-secondary/60"
                        : "bg-muted/60"
                    }`}
                  >
                    <p className="mb-1 text-[11px] font-semibold">
                      {m.senderRole === "admin"
                        ? `پشتیبانی واحدبان (${m.senderName})`
                        : m.senderName}
                    </p>
                    <p className="whitespace-pre-wrap">{m.body}</p>
                  </div>
                ))}
              </div>
              {t.status !== "closed" && (
                <div className="flex gap-2">
                  <Input
                    placeholder="پاسخ یا پیگیری..."
                    value={replyText[t.id] ?? ""}
                    onChange={(e) =>
                      setReplyText((prev) => ({ ...prev, [t.id]: e.target.value }))
                    }
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={pending}
                    onClick={() => handleReply(t.id)}
                  >
                    ارسال
                  </Button>
                </div>
              )}
            </div>
          ))
        )}
      </section>
    </div>
  );
}
