"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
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

function persianMessage(message: unknown, fallback: string) {
  const text = typeof message === "string" ? message.trim() : "";
  return /^\p{Script=Arabic}/u.test(text) ? text : fallback;
}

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
  const focusCredentials = useRef(false);

  useEffect(() => {
    if (!focusCredentials.current) return;
    focusCredentials.current = false;
    document
      .querySelector<HTMLInputElement>(
        "#login-credentials input:not(:disabled)",
      )
      ?.focus();
  }, [authMethod]);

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
          code?: string;
          message?: unknown;
        } | null;
        let message = "ورود انجام نشد. دوباره تلاش کنید.";
        if (body?.code === "EMAIL_NOT_VERIFIED") {
          message = "پیش از ورود، ایمیل خود را تأیید کنید.";
        } else if (
          response.status === 401 &&
          body?.code !== "FAILED_TO_CREATE_SESSION"
        ) {
          message = "شماره تلفن، ایمیل یا رمز عبور نادرست است.";
        } else if (response.status === 403) {
          message =
            "آدرس ورود معتبر نیست. صفحه را تازه کنید و دوباره وارد شوید.";
        } else if (response.status === 429) {
          message = "کمی صبر کنید و دوباره تلاش کنید.";
        }
        toast.error(persianMessage(body?.message, message));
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
        toast.error(persianMessage(body?.message, "ارسال کد ورود انجام نشد."));
        return;
      }
      setChallengeId(body.challengeId);
      setCooldown(60);
      if (body.demoCode) setDemoHint(body.demoCode);
      toast.success("کد تأیید ۵ رقمی ارسال شد.");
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
        toast.error(persianMessage(body?.message, "بررسی کد تأیید انجام نشد."));
        return;
      }
      toast.success("ورود با موفقیت انجام شد.");
      router.push(roleTab === "resident" ? "/resident" : "/");
      router.refresh();
    } catch {
      toast.error("خطا در بررسی کد تأیید.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-sm space-y-4 text-right">
      {!connectGoogle && (
        <div
          role="group"
          aria-label="نوع حساب"
          className="grid grid-cols-2 gap-1.5 rounded-xl bg-muted/60 p-1 text-xs"
        >
          <button
            type="button"
            aria-pressed={roleTab === "manager"}
            disabled={loading}
            onClick={() => setRoleTab("manager")}
            className={`flex items-center justify-center gap-1.5 rounded-lg py-2 font-medium transition-colors ${
              roleTab === "manager"
                ? "bg-card text-primary shadow-xs"
                : "text-muted-foreground"
            }`}
          >
            <Building2 size={14} aria-hidden="true" />
            مدیر ساختمان
          </button>
          <button
            type="button"
            aria-pressed={roleTab === "resident"}
            disabled={loading}
            onClick={() => setRoleTab("resident")}
            className={`flex items-center justify-center gap-1.5 rounded-lg py-2 font-medium transition-colors ${
              roleTab === "resident"
                ? "bg-card text-primary shadow-xs"
                : "text-muted-foreground"
            }`}
          >
            <User size={14} aria-hidden="true" />
            ساکن / مالک
          </button>
        </div>
      )}

      {authMethod === "password" ? (
        <form
          id="login-credentials"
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
              if (event.key !== "Enter" || event.nativeEvent.isComposing)
                return;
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
          <Button type="submit" disabled={loading} size="lg" className="w-full">
            {loading
              ? "لطفاً صبر کنید..."
              : roleTab === "manager"
                ? "ورود به پنل مدیریت"
                : "ورود به پنل واحد"}
          </Button>
        </form>
      ) : (
        <form
          id="login-credentials"
          onSubmit={verifyOtp}
          className="login-form flex flex-col gap-4 pt-1"
        >
          <FloatingInput
            label="شماره موبایل"
            id="otp-phone"
            name="phone"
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
              size="lg"
              className="w-full"
            >
              {loading ? "در حال ارسال کد..." : "ارسال کد ورود"}
            </Button>
          ) : (
            <>
              <FloatingInput
                label="کد تأیید ۵ رقمی"
                id="otp-code"
                name="code"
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
              <Button
                type="submit"
                disabled={loading}
                size="lg"
                className="w-full"
              >
                {loading ? "در حال بررسی..." : "تأیید و ورود"}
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
          <p className="text-xs leading-6 text-muted-foreground">
            ورود با کد پیامکی برای ساختمان‌هایی در دسترس است که سرویس پیامک را
            فعال کرده‌اند.
          </p>
        </form>
      )}
      {!connectGoogle && (
        <Button
          type="button"
          variant="outline"
          aria-controls="login-credentials"
          disabled={loading}
          className="min-h-11 w-full select-none"
          onClick={() => {
            focusCredentials.current = true;
            setAuthMethod(authMethod === "password" ? "otp" : "password");
          }}
        >
          {authMethod === "password" ? (
            <>
              <Smartphone aria-hidden="true" /> ورود با کد پیامکی
            </>
          ) : (
            <>
              <KeyRound aria-hidden="true" /> ورود با رمز عبور
            </>
          )}
        </Button>
      )}
    </div>
  );
}
