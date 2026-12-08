"use client";

import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { ShieldCheck } from "lucide-react";
import Link from "next/link";
import { VahedbanLogo } from "@vahedban/ui";

const loginSchema = z.object({
  identifier: z.string().trim().min(4, "شماره موبایل یا ایمیل را وارد کنید."),
  password: z.string().min(6, "رمز عبور را وارد کنید."),
});

type LoginValues = z.infer<typeof loginSchema>;

export default function AdminLoginPage() {
  const router = useRouter();
  const form = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { identifier: "", password: "" },
  });

  async function onSubmit(values: LoginValues) {
    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const data = (await res.json().catch(() => null)) as {
        message?: string;
      } | null;
      if (!res.ok) {
        toast.error(data?.message ?? "ورود ناموفق بود.");
        return;
      }
      toast.success("خوش آمدید.");
      router.push("/admin");
      router.refresh();
    } catch {
      toast.error("ارتباط با سرور برقرار نشد.");
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4 py-12">
      <div className="panel w-full max-w-md space-y-6 p-7">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <VahedbanLogo size={40} showShadow={false} />
            <div>
              <h1 className="text-base font-extrabold">مدیریت کل واحدبان</h1>
              <p className="text-xs text-muted-foreground">
                ورود اختصاصی سوپرادمین
              </p>
            </div>
          </div>
          <ShieldCheck size={20} className="text-primary" />
        </div>

        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="adm-id" className="text-xs font-medium">
              شماره موبایل یا ایمیل مدیر کل
            </label>
            <input
              id="adm-id"
              dir="ltr"
              className="form-control"
              placeholder="۰۹۱۲۳۴۵۶۷۸۹ یا ایمیل"
              {...form.register("identifier")}
            />
            {form.formState.errors.identifier && (
              <p className="text-xs text-destructive">
                {form.formState.errors.identifier.message}
              </p>
            )}
          </div>
          <div className="space-y-1.5">
            <label htmlFor="adm-pass" className="text-xs font-medium">
              رمز عبور
            </label>
            <input
              id="adm-pass"
              type="password"
              dir="ltr"
              className="form-control"
              {...form.register("password")}
            />
            {form.formState.errors.password && (
              <p className="text-xs text-destructive">
                {form.formState.errors.password.message}
              </p>
            )}
          </div>
          <button
            type="submit"
            disabled={form.formState.isSubmitting}
            className="inline-flex h-11 w-full items-center justify-center rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-95 disabled:opacity-60"
          >
            {form.formState.isSubmitting ? "در حال بررسی..." : "ورود به پنل کل"}
          </button>
        </form>

        <div className="border-t border-border pt-4 text-center text-xs text-muted-foreground">
          <Link href="/" className="text-primary hover:underline">
            بازگشت به وب‌سایت واحدبان
          </Link>
        </div>
      </div>
    </main>
  );
}
