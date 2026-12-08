"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Building2, KeyRound, Smartphone, User } from "lucide-react";

import { Button } from "@/components/ui/button";
import { FloatingInput } from "@/components/auth/floating-field";
import { authClient } from "@/lib/auth-client";
import { toPersianDigits as fa } from "@/lib/format/money";
import "./login-form.css";
import {
  englishPassword,
  latinDigits,
  writeLatinDigits,
} from "@/lib/auth/phone";

export function LoginForm({
  connectGoogle = false,
  defaultRole = "manager",
}: {
  connectGoogle?: boolean;
  defaultRole?: "manager" | "resident";
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [roleTab, setRoleTab] = useState<"manager" | "resident">(defaultRole);
  const [authMethod, setAuthMethod] = useState<"password" | "otp">("password");
  const [otpPhone, setOtpPhone] = useState("");
  const [challengeId, setChallengeId] = useState<string | null>(null);
  const [otpCode, setOtpCode] = useState("");
  const [demoHint, setDemoHint] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  async function onSubmitPassword(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    const form = new FormData(event.currentTarget);
    let password: string;
    try {
      password = englishPassword(String(form.get("password") ?? ""));
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "رمز عبور باید فقط با حروف انگلیسی باشد.",
      );
      setLoading(false);
      return;
    }
    try {
      const response = await fetch("/api/auth/sign-in/identifier", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          identifier: latinDigits(String(form.get("identifier") ?? "")),
          password,
        }),
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as {
          message?: string;
        } | null;
        toast.error(
          response.status === 403
            ? "آدرس ورود معتبر نیست؛ صفحه را بازخوانی کنید و دوباره وارد شوید."
            : response.status === 429
              ? "کمی صبر کنید و دوباره تلاش کنید."
              : body?.message || "ورود ناموفق بود. شماره یا رمز را بررسی کنید.",
        );
        return;
      }
      if (connectGoogle) {
        const result = await authClient.linkSocial({
          provider: "google",
          callbackURL: "/login?connected=1",
          errorCallbackURL: "/login?error=google",
        });
        if (result.error) {
          router.replace("/login?connect=google");
          router.refresh();
          toast.error("ورود انجام شد؛ برای اتصال گوگل دوباره تلاش کنید.");
        }
        return;
      }
      router.push(roleTab === "resident" ? "/resident" : "/");
      router.refresh();
    } catch {
      toast.error("ارتباط با سامانه برقرار نشد. دوباره تلاش کنید.");
    } finally {
      setLoading(false);
    }
  }

  async function requestOtp() {
    setLoading(true);
    setDemoHint(null);
    try {
      const res = await fetch("/api/auth/otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "request",
          phone: latinDigits(otpPhone),
        }),
      });
      const body = (await res.json().catch(() => null)) as {
        challengeId?: string;
        demoCode?: string;
        message?: string;
      } | null;
      if (!res.ok || !body?.challengeId) {
        toast.error(body?.message || "ارسال کد ورود انجام نشد.");
        return;
      }
      setChallengeId(body.challengeId);
      setCooldown(60);
      if (body.demoCode) setDemoHint(body.demoCode);
      toast.success("کد تایید ۵ رقمی ارسال شد.");
    } catch {
      toast.error("خطا در ارتباط با سامانه پیامک.");
    } finally {
      setLoading(false);
    }
  }

  async function verifyOtp(e: React.FormEvent) {
    e.preventDefault();
    if (!challengeId) return;
    setLoading(true);
    try {
      const res = await fetch("/api/auth/otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "verify",
          challengeId,
          code: latinDigits(otpCode),
        }),
      });
      const body = (await res.json().catch(() => null)) as {
        message?: string;
      } | null;
      if (!res.ok) {
        toast.error(body?.message || "کد تایید نادرست است.");
        return;
      }
      toast.success("ورود با موفقیت انجام شد.");
      router.push(roleTab === "resident" ? "/resident" : "/");
      router.refresh();
    } catch {
      toast.error("خطا در بررسی کد تایید.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-sm space-y-5 text-right">
      {!connectGoogle && (
        <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-muted/60 p-1 text-xs">
          <button
            type="button"
            onClick={() => setRoleTab("manager")}
            className={`flex items-center justify-center gap-1.5 rounded-lg py-2 font-medium transition-colors ${
              roleTab === "manager"
                ? "bg-card text-primary shadow-xs"
                : "text-muted-foreground"
            }`}
          >
            <Building2 size={14} />
            مدیر ساختمان
          </button>
          <button
            type="button"
            onClick={() => setRoleTab("resident")}
            className={`flex items-center justify-center gap-1.5 rounded-lg py-2 font-medium transition-colors ${
              roleTab === "resident"
                ? "bg-card text-primary shadow-xs"
                : "text-muted-foreground"
            }`}
          >
            <User size={14} />
            ساکن / مالک
          </button>
        </div>
      )}

      {!connectGoogle && (
        <div className="flex items-center justify-center gap-4 text-xs">
          <button
            type="button"
            onClick={() => {
              setAuthMethod("password");
              setChallengeId(null);
            }}
            className={`inline-flex items-center gap-1.5 border-b-2 pb-1 transition-colors ${
              authMethod === "password"
                ? "border-primary font-semibold text-primary"
                : "border-transparent text-muted-foreground"
            }`}
          >
            <KeyRound size={13} />
            ورود با رمز عبور
          </button>
          <button
            type="button"
            onClick={() => setAuthMethod("otp")}
            className={`inline-flex items-center gap-1.5 border-b-2 pb-1 transition-colors ${
              authMethod === "otp"
                ? "border-primary font-semibold text-primary"
                : "border-transparent text-muted-foreground"
            }`}
          >
            <Smartphone size={13} />
            ورود پیامکی (OTP)
          </button>
        </div>
      )}

      {authMethod === "password" ? (
        <form
          method="post"
          onSubmit={onSubmitPassword}
          className="login-form flex flex-col gap-5 pt-1"
        >
          <FloatingInput
            label="شماره تلفن یا ایمیل"
            id="identifier"
            name="identifier"
            type="text"
            dir="ltr"
            required
            autoComplete="username"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="next"
            placeholder="۰۹۱۲۳۴۵۶۷۸۹"
            onInput={(event) => writeLatinDigits(event.currentTarget)}
            onKeyDown={(event) => {
              if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
              const password =
                event.currentTarget.form?.elements.namedItem("password");
              if (password instanceof HTMLInputElement) {
                event.preventDefault();
                password.focus();
              }
            }}
          />
          <FloatingInput
            label="رمز عبور"
            id="password"
            name="password"
            type="password"
            required
            autoComplete="current-password"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="go"
            onInput={(event) => writeLatinDigits(event.currentTarget)}
          />
          <Button type="submit" disabled={loading} className="w-full">
            {loading
              ? "لطفاً صبر کنید..."
              : roleTab === "manager"
                ? "ورود به پنل مدیریت"
                : "ورود به پنل واحد"}
          </Button>
        </form>
      ) : (
        <form onSubmit={verifyOtp} className="flex flex-col gap-4 pt-1">
          <FloatingInput
            label="شماره موبایل"
            id="otp-phone"
            type="tel"
            dir="ltr"
            required
            disabled={Boolean(challengeId)}
            value={otpPhone}
            onChange={(e) => setOtpPhone(e.target.value)}
            placeholder="۰۹۱۲۳۴۵۶۷۸۹"
          />
          {!challengeId ? (
            <Button
              type="button"
              disabled={loading || otpPhone.trim().length < 10}
              onClick={requestOtp}
              className="w-full"
            >
              {loading ? "در حال ارسال کد..." : "ارسال کد تایید کاوه‌نگار"}
            </Button>
          ) : (
            <>
              <FloatingInput
                label="کد تایید ۵ رقمی"
                id="otp-code"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                dir="ltr"
                maxLength={5}
                required
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value)}
              />
              {demoHint && (
                <p className="rounded-lg bg-secondary px-3 py-2 text-center text-xs text-primary">
                  حالت آزمایشی کاوه‌نگار · کد شما:{" "}
                  <strong className="font-mono">{fa(demoHint)}</strong>
                </p>
              )}
              <Button type="submit" disabled={loading} className="w-full">
                {loading ? "در حال بررسی..." : "تایید و ورود"}
              </Button>
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <button
                  type="button"
                  onClick={() => {
                    setChallengeId(null);
                    setOtpCode("");
                  }}
                  className="hover:text-foreground"
                >
                  تغییر شماره
                </button>
                <button
                  type="button"
                  disabled={cooldown > 0 || loading}
                  onClick={requestOtp}
                  className="text-primary disabled:text-muted-foreground"
                >
                  {cooldown > 0
                    ? `ارسال مجدد تا ${fa(String(cooldown))} ثانیه`
                    : "ارسال مجدد کد"}
                </button>
              </div>
            </>
          )}
          <p className="text-[11px] leading-5 text-muted-foreground">
            ورود با کد پیامکی ویژه ساختمان‌هایی است که سرویس پیامک کاوه‌نگار را
            فعال کرده‌اند؛ ورود با رمز عبور همیشه رایگان است.
          </p>
        </form>
      )}
    </div>
  );
}
