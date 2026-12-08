import Link from "next/link";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { RegisterForm } from "@/components/auth/register-form";
import { ManagerSignupWizard } from "@/components/auth/manager-signup-wizard";
import { AuthFrame } from "@/components/auth/auth-frame";
import { countUsers } from "@/lib/queries/dashboard";
import { getSession } from "@/lib/session";
import { registrationUnits } from "@/lib/auth/registration-units";
import { googleSignInEnabled } from "@/lib/auth/google-config";
import { GoogleOption } from "@/components/auth/google-button";

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string; units?: string }>;
}) {
  await connection();
  if (await getSession()) redirect("/");
  const params = await searchParams;
  const first = (await countUsers()) === 0;
  const mode = params.mode === "resident" && !first ? "resident" : "manager";
  const units = await registrationUnits();
  const presetUnits = Math.min(200, Math.max(1, Number(params.units) || 8));

  return (
    <AuthFrame>
      <div className="mb-6">
        <h1>
          {mode === "manager"
            ? "ساخت پنل مدیریت ساختمان"
            : "فعال‌سازی حساب ساکن / مالک"}
        </h1>
        <p className="mt-2 text-xs leading-6 text-muted-foreground">
          {mode === "manager"
            ? "در کمتر از ۲ دقیقه ساختمان خود را راه‌اندازی کنید — ۱۵ روز تست کامل و رایگان."
            : "اگر مدیر ساختمان شماره شما را ثبت کرده است، با انتخاب واحد حسابتان را فعال کنید."}
        </p>
      </div>

      {!first && (
        <div className="mb-6 grid grid-cols-2 gap-1.5 rounded-xl bg-muted/60 p-1 text-xs">
          <Link
            href="/register?mode=manager"
            className={`rounded-lg py-2 text-center font-medium transition-colors ${
              mode === "manager"
                ? "bg-card text-primary shadow-xs"
                : "text-muted-foreground"
            }`}
          >
            ثبت‌نام مدیر ساختمان
          </Link>
          <Link
            href="/register?mode=resident"
            className={`rounded-lg py-2 text-center font-medium transition-colors ${
              mode === "resident"
                ? "bg-card text-primary shadow-xs"
                : "text-muted-foreground"
            }`}
          >
            ثبت‌نام ساکن / مالک
          </Link>
        </div>
      )}

      {mode === "manager" ? (
        <ManagerSignupWizard defaultUnits={presetUnits} />
      ) : (
        <>
          <RegisterForm isFirstUser={first} units={units} />
          {(await googleSignInEnabled()) && <GoogleOption />}
        </>
      )}

      <p className="mt-7 border-t border-border pt-5 text-center text-xs text-muted-foreground">
        حساب دارید؟{" "}
        <Link href="/login" className="mr-1 font-medium text-primary">
          ورود به واحدبان
        </Link>
      </p>
    </AuthFrame>
  );
}
