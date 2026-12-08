"use client";

import * as React from "react";
import Link from "next/link";
import {
  motion,
  AnimatePresence,
  useScroll,
  useTransform,
  useSpring,
  useMotionValueEvent,
} from "framer-motion";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import {
  ArrowLeft,
  Check,
  Layers,
  Menu,
  Moon,
  Scale,
  ShieldCheck,
  Smartphone,
  Sun,
  Wallet,
  X,
} from "lucide-react";
import {
  FieldErrorMessage,
  PersianInput,
  VahedbanLogo,
  formatPersianInt,
  formatToman,
} from "@vahedban/ui";
import { submitWebsiteDemoRequest } from "@/lib/actions/public";
import { BlurText } from "./react-bits/blur-text";
import { ShinyText } from "./react-bits/shiny-text";
import { MagneticPill } from "./react-bits/magnetic-pill";
import { DoubleBezel } from "./react-bits/double-bezel";
import { SmoothScroll } from "./react-bits/smooth-scroll";
import { HeroSkyline } from "./react-bits/hero-skyline";
import { ElevatorBuilding } from "./react-bits/elevator-building";
import { BrickJoinButton } from "./react-bits/brick-join-button";

export interface PublicPlanItem {
  code: string;
  name: string;
  description: string | null;
  maxUnits: number | null;
  maxBuildings: number | null;
  monthlyPriceRial: number;
  yearlyPriceRial: number;
  trialDays: number;
  features: string[];
}

export interface PublicSmsPack {
  id: string;
  name: string;
  smsCount: number;
  priceRial: number;
}

type LensKey = "treasury" | "allocation" | "portfolio" | "resident";

const PRODUCT_LENSES: {
  key: LensKey;
  label: string;
  headline: string;
  caption: string;
  highlights: { label: string; value: string; tone?: "emerald" | "neutral" }[];
  rows: { title: string; detail: string; figure: string; badge: string }[];
}[] = [
  {
    key: "treasury",
    label: "صندوق و تراز",
    headline: "تصویر لحظه‌ای از صندوق ساختمان",
    caption:
      "موجودی واقعی، پرداخت‌های تاییدشده و هزینه‌های ماه بدون جمع‌زدن دستی کنار هم می‌نشینند.",
    highlights: [
      { label: "موجودی فعلی صندوق", value: "۴۸٬۲۰۰٬۰۰۰ تومان", tone: "emerald" },
      { label: "وصولی آذرماه", value: "۹۲٪ تسویه‌شده", tone: "neutral" },
    ],
    rows: [
      { title: "شارژ ماهانه واحدها", detail: "۲۴ واحد فعال", figure: "+۱۶٬۸۰۰٬۰۰۰", badge: "واریز" },
      { title: "سرویس و نگهداری آسانسور", detail: "پرداخت از صندوق", figure: "−۳٬۲۰۰٬۰۰۰", badge: "هزینه" },
      { title: "ذخیره تعمیرات اساسی", detail: "سهم مالکان", figure: "+۸٬۵۰۰٬۰۰۰", badge: "ذخیره" },
    ],
  },
  {
    key: "allocation",
    label: "مدل‌های تقسیم",
    headline: "پنج روش محاسبه، مطابق اساسنامه شما",
    caption:
      "صندوقی، تقسیم مستقیم، ترکیبی متراژ و نفرات، ضریب کاربری یا تفکیک هر بلوک در مجتمع‌ها.",
    highlights: [
      { label: "روش فعال ساختمان", value: "ترکیبی ۷۰٪ متراژ · ۳۰٪ نفرات", tone: "emerald" },
      { label: "تفکیک مالک و ساکن", value: "خودکار در هر ردیف", tone: "neutral" },
    ],
    rows: [
      { title: "آب و مشاعات مصرفی", detail: "بر اساس نفرات حاضر", figure: "سهم ساکن", badge: "جاری" },
      { title: "بیمه و تعمیرات موتورخانه", detail: "بر اساس متراژ سند", figure: "سهم مالک", badge: "عمرانی" },
      { title: "آسانسور بلوک غربی", detail: "اختصاصی بلوک B", figure: "۱۲ واحد", badge: "بلوکی" },
    ],
  },
  {
    key: "portfolio",
    label: "چندساختمانی",
    headline: "همه ساختمان‌ها در یک حساب",
    caption:
      "با یک کلیک بین پنل ساختمان‌ها جابه‌جا شوید؛ حسابداری، اعضا و اسناد هر کدام کاملاً مستقل است.",
    highlights: [
      { label: "ساختمان‌های تحت مدیریت", value: "۳ مجتمع فعال", tone: "emerald" },
      { label: "کل واحدها", value: "۷۸ واحد", tone: "neutral" },
    ],
    rows: [
      { title: "ساختمان سرو", detail: "۱۲ واحد · مدل صندوقی", figure: "تسویه کامل", badge: "فعال" },
      { title: "مجتمع نگین", detail: "۳۶ واحد · ۲ بلوک", figure: "۴ واحد مانده", badge: "فعال" },
      { title: "برج ارغوان", detail: "۳۰ واحد · تجاری-مسکونی", figure: "دوره باز", badge: "فعال" },
    ],
  },
  {
    key: "resident",
    label: "پنل ساکن",
    headline: "آرامش و شفافیت برای هر واحد",
    caption:
      "ساکن و مالک دقیقاً می‌بینند هر تومان بابت چه هزینه‌ای محاسبه شده و رسید خود را همان‌جا ثبت می‌کنند.",
    highlights: [
      { label: "هزینه اشتراک ساکنان", value: "همیشه رایگان", tone: "emerald" },
      { label: "شیوه ورود", value: "رمز عبور یا پیامک", tone: "neutral" },
    ],
    rows: [
      { title: "فیش آذرماه · واحد ۴", detail: "جزئیات کامل به تفکیک قلم", figure: "۷۴۰٬۰۰۰ تومان", badge: "آماده" },
      { title: "ثبت واریز آنلاین یا کارت‌به‌کارت", detail: "تایید مدیر در یک لحظه", figure: "ارسال رسید", badge: "آسان" },
      { title: "نظرسنجی و اعلام خرابی", detail: "ارتباط مستقیم با مدیریت", figure: "پیگیری زنده", badge: "شفاف" },
    ],
  },
];

const PLAN_COPY: Record<
  string,
  { scope: string; bullets: string[]; featured?: boolean }
> = {
  starter: {
    scope: "تا ۱۲ واحد · ۱ ساختمان",
    bullets: [
      "حسابداری کامل صندوق و شارژ",
      "تفکیک خودکار سهم مالک و ساکن",
      "خروجی تمیز PDF، تصویر و اکسل",
      "پنل رایگان برای تمام ساکنان",
    ],
  },
  pro: {
    scope: "تا ۴۰ واحد · تا ۳ ساختمان",
    featured: true,
    bullets: [
      "مدیریت هم‌زمان تا ۳ ساختمان",
      "تقسیم ترکیبی متراژ، نفرات و ضریب",
      "کنتور فرعی، نظرسنجی و مفاصاحساب",
      "جریمه دیرکرد و تخفیف خوش‌حسابی",
    ],
  },
  tower: {
    scope: "واحد و ساختمان نامحدود",
    bullets: [
      "تعداد نامحدود ساختمان و بلوک",
      "تفکیک هزینه اختصاصی هر بلوک",
      "مدیریت پارکینگ، پلاک و رزرو مشاعات",
      "پشتیبانی اختصاصی و همراهی راه‌اندازی",
    ],
  },
};

const demoFormSchema = z.object({
  contactName: z.string().trim().min(2, "نام خود را بنویسید."),
  contactPhone: z.string().trim().min(10, "شماره موبایل معتبر وارد کنید."),
  message: z.string().trim().min(4, "کوتاه درباره ساختمان بنویسید."),
});

type DemoFormValues = z.infer<typeof demoFormSchema>;

export function LandingPage({
  appUrl,
  plans,
  smsPackages,
}: {
  appUrl: string;
  plans: PublicPlanItem[];
  smsPackages: PublicSmsPack[];
}) {
  const [dark, setDark] = React.useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);
  const [activeLens, setActiveLens] = React.useState<LensKey>("treasury");
  const [elevatorFloor, setElevatorFloor] = React.useState(3);
  const [cycle, setCycle] = React.useState<"yearly" | "monthly">("yearly");
  const [submitted, setSubmitted] = React.useState(false);

  // Scroll-driven elevator floor activation as each feature row crosses the middle of the viewport
  const architectureRef = React.useRef<HTMLElement>(null);
  const floorRowRefs = React.useRef<(HTMLButtonElement | null)[]>([]);
  const { scrollYProgress: archScroll } = useScroll({
    target: architectureRef,
    offset: ["start end", "end start"],
  });

  useMotionValueEvent(archScroll, "change", () => {
    const midY = window.innerHeight * 0.5;
    let closestFloor = 3;
    let minDist = Infinity;
    const floorOrder = [3, 2, 1, 0];
    floorRowRefs.current.forEach((el, idx) => {
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const center = rect.top + rect.height / 2;
      const dist = Math.abs(center - midY);
      if (dist < minDist) {
        minDist = dist;
        closestFloor = floorOrder[idx];
      }
    });
    setElevatorFloor((prev) => (prev === closestFloor ? prev : closestFloor));
  });

  // Persistent RTL-safe sliding pill indicator for #product tabs
  const tabListRef = React.useRef<HTMLDivElement>(null);
  const tabButtonRefs = React.useRef<Record<string, HTMLButtonElement | null>>(
    {},
  );
  const [pillRect, setPillRect] = React.useState<{
    x: number;
    y: number;
    width: number;
    height: number;
    ready: boolean;
  }>({ x: 0, y: 0, width: 0, height: 0, ready: false });
  const [pillAnimated, setPillAnimated] = React.useState(false);

  const measureActiveTab = React.useCallback(() => {
    const btn = tabButtonRefs.current[activeLens];
    if (!btn) return;
    setPillRect({
      x: btn.offsetLeft,
      y: btn.offsetTop,
      width: btn.offsetWidth,
      height: btn.offsetHeight,
      ready: true,
    });
  }, [activeLens]);

  React.useLayoutEffect(() => {
    measureActiveTab();
    const raf = requestAnimationFrame(() => setPillAnimated(true));
    return () => cancelAnimationFrame(raf);
  }, [measureActiveTab]);

  React.useEffect(() => {
    const el = tabListRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => measureActiveTab());
    ro.observe(el);
    return () => ro.disconnect();
  }, [measureActiveTab]);

  // Seamless scroll-driven ambient background morph into & out of #product
  const productRef = React.useRef<HTMLElement>(null);
  const { scrollYProgress: productScroll } = useScroll({
    target: productRef,
    offset: ["start 88%", "end 18%"],
  });
  const rawDarkAmount = useTransform(
    productScroll,
    [0, 0.24, 0.76, 1],
    [0, 1, 1, 0],
  );
  const darkAmount = useSpring(rawDarkAmount, {
    stiffness: 115,
    damping: 26,
    mass: 0.45,
  });
  const ambientBg = useTransform(
    darkAmount,
    [0, 1],
    dark ? ["#131b18", "#0a100d"] : ["#f7f9f8", "#0e1512"],
  );
  const adaptiveHeadingColor = useTransform(
    darkAmount,
    [0, 1],
    dark ? ["#e6eee9", "#eef3ef"] : ["#1d2925", "#eef3ef"],
  );
  const adaptiveMutedColor = useTransform(
    darkAmount,
    [0, 1],
    dark ? ["#9eb0a5", "#a3b5ab"] : ["#627169", "#a3b5ab"],
  );
  const gridOpacity = useTransform(darkAmount, [0, 1], [0, 1]);

  const toggleTheme = () => {
    const next = !dark;
    setDark(next);
    if (typeof document !== "undefined") {
      document.documentElement.dataset.theme = next ? "dark" : "light";
      document.documentElement.classList.toggle("dark", next);
    }
  };

  const lens =
    PRODUCT_LENSES.find((item) => item.key === activeLens) ?? PRODUCT_LENSES[0];

  const paidPlans = React.useMemo(
    () =>
      plans.filter(
        (p) => p.code === "starter" || p.code === "pro" || p.code === "tower",
      ),
    [plans],
  );

  const cheapestSmsPack = smsPackages[0];

  const form = useForm<DemoFormValues>({
    resolver: zodResolver(demoFormSchema),
    defaultValues: {
      contactName: "",
      contactPhone: "",
      message: "",
    },
  });

  async function onSubmitDemo(values: DemoFormValues) {
    const res = await submitWebsiteDemoRequest(values);
    if (!res.ok) {
      toast.error(res.message);
      return;
    }
    setSubmitted(true);
    toast.success("درخواست شما ثبت شد.");
    form.reset();
  }

  return (
    <motion.div
      style={{ backgroundColor: ambientBg }}
      className="relative min-h-screen text-[var(--foreground)] selection:bg-[var(--primary)]/20"
    >
      <SmoothScroll />
      {/* Borderless ambient blueprint grid fading in/out smoothly with the dark immersion */}
      <motion.div
        aria-hidden="true"
        style={{ opacity: gridOpacity }}
        className="arch-grid-dark pointer-events-none fixed inset-0 z-0"
      />
      <div className="relative z-10">
      {/* Floating Fluid Island Navigation */}
      <div className="sticky top-4 z-40 mx-auto max-w-5xl px-4 sm:px-6">
        <header className="flex items-center justify-between gap-3 rounded-full border border-[var(--border)] bg-[var(--card)]/82 px-3 py-2 shadow-[0_12px_40px_-18px_rgba(18,32,26,0.18)] backdrop-blur-xl">
          <a
            href="#top"
            className="flex items-center gap-3 pr-1.5"
            aria-label="صفحه اصلی واحدبان"
          >
            <VahedbanLogo size={34} showShadow={false} />
            <span className="text-sm font-extrabold tracking-tight">واحدبان</span>
          </a>

          <nav
            aria-label="منوی اصلی"
            className="hidden items-center gap-7 text-xs font-medium text-[var(--muted-foreground)] md:flex"
          >
            <a
              href="#product"
              className="transition-colors hover:text-[var(--foreground)]"
            >
              محصول
            </a>
            <a
              href="#architecture"
              className="transition-colors hover:text-[var(--foreground)]"
            >
              ویژگی‌ها
            </a>
            <a
              href="#pricing"
              className="transition-colors hover:text-[var(--foreground)]"
            >
              تعرفه
            </a>
            <a
              href="#contact"
              className="transition-colors hover:text-[var(--foreground)]"
            >
              مشاوره
            </a>
          </nav>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="تغییر تم روشن و تیره"
              className="flex size-8.5 items-center justify-center rounded-full text-[var(--muted-foreground)] transition-colors hover:bg-[var(--muted)] hover:text-[var(--foreground)]"
            >
              {dark ? (
                <Sun className="size-4" strokeWidth={1.8} />
              ) : (
                <Moon className="size-4" strokeWidth={1.8} />
              )}
            </button>

            <a
              href={`${appUrl}/login`}
              className="hidden h-8.5 items-center rounded-full px-3.5 text-xs font-semibold text-[var(--foreground)] transition-colors hover:bg-[var(--muted)] sm:inline-flex"
            >
              ورود
            </a>

            <a
              href={`${appUrl}/register?mode=manager`}
              className="inline-flex h-8.5 items-center gap-1.5 rounded-full bg-[var(--primary)] px-4 text-xs font-semibold text-[var(--primary-foreground)] transition-all duration-300 hover:brightness-105"
            >
              <span>شروع رایگان</span>
            </a>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label={mobileMenuOpen ? "بستن منو" : "باز کردن منو"}
              aria-expanded={mobileMenuOpen}
              className="flex size-8.5 items-center justify-center rounded-full text-[var(--foreground)] hover:bg-[var(--muted)] md:hidden"
            >
              {mobileMenuOpen ? (
                <X className="size-4" />
              ) : (
                <Menu className="size-4" />
              )}
            </button>
          </div>
        </header>
      </div>

      {/* Mobile Full-Screen Staggered Drawer */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="fixed inset-0 z-30 flex flex-col justify-between bg-[var(--background)]/96 px-6 pb-10 pt-24 backdrop-blur-2xl md:hidden"
          >
            <nav className="flex flex-col gap-5 text-2xl font-bold">
              {[
                { href: "#product", label: "محصول" },
                { href: "#architecture", label: "ویژگی‌ها" },
                { href: "#pricing", label: "تعرفه" },
                { href: "#contact", label: "مشاوره" },
              ].map((item, idx) => (
                <motion.a
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    delay: 0.05 * idx,
                    duration: 0.4,
                    ease: [0.32, 0.72, 0, 1],
                  }}
                  className="border-b border-[var(--border)] pb-4"
                >
                  {item.label}
                </motion.a>
              ))}
            </nav>

            <div className="flex flex-col gap-3">
              <a
                href={`${appUrl}/register?mode=manager`}
                className="flex h-12 items-center justify-center rounded-full bg-[var(--primary)] text-sm font-bold text-[var(--primary-foreground)]"
              >
                شروع ۱۵ روز رایگان
              </a>
              <div className="grid grid-cols-2 gap-2.5">
                <a
                  href={`${appUrl}/login?role=manager`}
                  className="flex h-11 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--card)] text-xs font-semibold"
                >
                  ورود مدیر
                </a>
                <a
                  href={`${appUrl}/login?role=resident`}
                  className="flex h-11 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--card)] text-xs font-semibold"
                >
                  ورود ساکن
                </a>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <main id="top">
        {/* SCREEN 1: Editorial Architectural Hero */}
        <section className="mx-auto max-w-6xl px-4 pb-20 pt-14 sm:px-6 lg:pb-28 lg:pt-20">
          <div className="mx-auto max-w-3xl text-center">
            <div className="inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--card)] px-4 py-1.5 text-xs font-medium">
              <span className="size-1.5 rounded-full bg-[var(--primary)]" />
              <ShinyText text="سامانه مدیریت مالی و شارژ ساختمان" />
            </div>

            <BlurText
              as="h1"
              text="نظم مالی برای هر ساختمان."
              className="mt-7 text-4xl font-extrabold leading-[1.2] tracking-tight text-[var(--foreground)] sm:text-6xl lg:text-[4rem]"
            />

            <motion.p
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65, delay: 0.25, ease: [0.32, 0.72, 0, 1] }}
              className="mx-auto mt-6 max-w-xl text-sm leading-8 text-[var(--muted-foreground)] sm:text-base"
            >
              شارژ، صندوق و حساب هر واحد در یک پنل آرام و دقیق؛ برای آپارتمان‌های
              کوچک تا مجتمع‌های چندبلوکه، با ۱۵ روز آزمایش رایگان.
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65, delay: 0.35, ease: [0.32, 0.72, 0, 1] }}
              className="mt-10 flex items-center justify-center"
            >
              <BrickJoinButton href={`${appUrl}/register?mode=manager`} />
            </motion.div>
          </div>

          {/* Interactive Rising Architectural Skyline */}
          <HeroSkyline dark={dark} />
        </section>

        {/* SCREEN 2: Borderless Obsidian Immersion — Connected Concave-Fillet Showcase */}
        <section
          ref={productRef}
          id="product"
          className="relative bg-transparent py-28 text-[#eef3ef] lg:py-36"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            {/* Top Row: Heading on right (RTL start), Connected Raised Tab Shoulder on left (RTL end) */}
            <div className="flex flex-col md:flex-row md:items-end md:justify-between">
              <div className="max-w-xl pb-5 md:pb-6">
                <p className="text-xs font-semibold text-[#7bc0a1]">
                  طراحی‌شده برای مدیران دقیق
                </p>
                <motion.h2
                  style={{ color: adaptiveHeadingColor }}
                  className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl"
                >
                  مطابق روش مدیریت شما.
                </motion.h2>
              </div>

              {/* Connected Raised Tab Shoulder — symmetric 26px rounded corners + 24px concave quarter-circle fillet */}
              <div className="relative z-20 -mb-px self-stretch md:self-auto">
                <div
                  ref={tabListRef}
                  role="tablist"
                  aria-label="بخش‌های محصول"
                  className="relative grid grid-cols-2 items-center gap-1 rounded-t-[22px] border-x border-t border-white/10 bg-[#151e1a] p-2 md:flex md:h-[52px] md:flex-nowrap md:gap-1 md:rounded-t-[26px] md:p-2"
                >
                  {/* Clean 2px seam mask behind buttons so card's top border disappears under the tab */}
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute -bottom-px left-0 right-0 z-0 h-[3px] bg-[#151e1a]"
                  />

                  {/* Quarter-circle concave fillet (R=24px) at z-0 (BEHIND buttons & glow) with zero border overlap */}
                  <svg
                    aria-hidden="true"
                    width="25"
                    height="25"
                    viewBox="0 0 25 25"
                    className="pointer-events-none absolute -right-[25px] bottom-0 z-0 hidden md:block"
                  >
                    {/* Erase lower 24px of tab's border-r and 24px of card's border-t cleanly up to exact tangent points */}
                    <rect x="0" y="0.5" width="1.2" height="24.5" fill="#151e1a" />
                    <rect x="0" y="23.8" width="24.5" height="1.5" fill="#151e1a" />
                    <path
                      d="M 0 0.5 L 0.5 0.5 A 24 24 0 0 0 24.5 24.5 L 24.5 25 L 0 25 Z"
                      fill="#151e1a"
                    />
                    <path
                      d="M 0.5 0.5 A 24 24 0 0 0 24.5 24.5"
                      fill="none"
                      stroke="rgba(255, 255, 255, 0.10)"
                      strokeWidth="1"
                    />
                  </svg>

                  {/* Persistent gliding luminous capsule — smoothly slides across tabs in RTL & mobile */}
                  {pillRect.ready && (
                    <motion.span
                      aria-hidden="true"
                      initial={false}
                      animate={{
                        x: pillRect.x,
                        y: pillRect.y,
                        width: pillRect.width,
                        height: pillRect.height,
                      }}
                      transition={
                        pillAnimated
                          ? {
                              type: "spring",
                              stiffness: 155,
                              damping: 23,
                              mass: 0.9,
                            }
                          : { duration: 0 }
                      }
                      className="pointer-events-none absolute left-0 top-0 z-10 rounded-full bg-[#7bc0a1] shadow-[0_6px_24px_-4px_rgba(123,192,161,0.65)] will-change-transform"
                    />
                  )}

                  {PRODUCT_LENSES.map((item) => {
                    const active = item.key === activeLens;
                    return (
                      <button
                        key={item.key}
                        ref={(el) => {
                          tabButtonRefs.current[item.key] = el;
                        }}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setActiveLens(item.key)}
                        className={`relative z-20 flex h-9 items-center justify-center rounded-full px-4 text-xs font-semibold transition-colors duration-400 ${
                          active
                            ? "text-[#0d1914]"
                            : "text-white/65 hover:text-white"
                        }`}
                      >
                        <span className="relative z-10 whitespace-nowrap">
                          {item.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Unified Main Showcase Body (Zero seam, no top inset line) */}
            <div className="relative z-10 overflow-hidden rounded-b-[22px] border border-white/10 bg-[#151e1a] p-6 shadow-[0_28px_80px_-32px_rgba(0,0,0,0.65)] sm:p-10 md:rounded-[26px] md:rounded-tl-none">
              <AnimatePresence mode="wait">
                <motion.div
                  key={lens.key}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.32, ease: [0.32, 0.72, 0, 1] }}
                  className="grid items-center gap-10 lg:grid-cols-12"
                >
                  {/* Story Column (5 cols) */}
                  <div className="min-w-0 lg:col-span-5">
                    <h3 className="text-2xl font-bold leading-snug text-white">
                      {lens.headline}
                    </h3>
                    <p className="mt-4 text-sm leading-8 text-white/65">
                      {lens.caption}
                    </p>

                    <div className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-2">
                      {lens.highlights.map((h) => (
                        <div
                          key={h.label}
                          className="min-w-0 rounded-2xl border border-white/8 bg-white/[0.03] p-4"
                        >
                          <p className="text-[11px] text-white/50">{h.label}</p>
                          <p
                            className={`mt-1.5 text-sm font-bold tabular-nums ${
                              h.tone === "emerald"
                                ? "text-[#7bc0a1]"
                                : "text-white"
                            }`}
                          >
                            {h.value}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Visual App Surface Column (7 cols) */}
                  <div className="min-w-0 lg:col-span-7">
                    <div className="rounded-2xl border border-white/10 bg-[#0d1411] p-4 sm:p-6">
                      <div className="flex items-center justify-between border-b border-white/8 pb-4">
                        <div className="flex items-center gap-2">
                          <span className="size-2.5 rounded-full bg-white/15" />
                          <span className="size-2.5 rounded-full bg-white/15" />
                          <span className="size-2.5 rounded-full bg-white/15" />
                        </div>
                        <span className="text-[11px] font-medium text-white/45">
                          واحدبان · {lens.label}
                        </span>
                      </div>

                      <div className="mt-4 divide-y divide-white/8">
                        {lens.rows.map((row) => (
                          <div
                            key={row.title}
                            className="flex items-center justify-between gap-4 py-4"
                          >
                            <div className="min-w-0">
                              <p className="truncate text-sm font-semibold text-white">
                                {row.title}
                              </p>
                              <p className="mt-0.5 text-xs text-white/50">
                                {row.detail}
                              </p>
                            </div>
                            <div className="flex shrink-0 items-center gap-3">
                              <span className="text-sm font-bold tabular-nums text-[#96d3b6]">
                                {row.figure}
                              </span>
                              <span className="rounded-full border border-white/10 bg-white/[0.05] px-2.5 py-0.5 text-[11px] text-white/70">
                                {row.badge}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        </section>

        {/* SCREEN 3: Scroll-Driven Brick Glass-Elevator Building + Editorial Pillars */}
        <section
          ref={architectureRef}
          id="architecture"
          className="mx-auto max-w-6xl px-4 py-24 sm:px-6 lg:py-36"
        >
          <div className="grid items-start gap-12 lg:grid-cols-12">
            {/* Sticky Interactive Brick Glass-Elevator Building (Right side in RTL, 7 cols) */}
            <div className="lg:sticky lg:top-28 lg:col-span-7">
              <ElevatorBuilding
                dark={dark}
                activeFloor={elevatorFloor}
                onSelectFloor={(f) => setElevatorFloor(f)}
              />
            </div>

            {/* Editorial Pillars (Left side in RTL, 5 cols — activates sequentially as each crosses viewport center) */}
            <div className="lg:col-span-5">
              <p className="text-xs font-semibold text-[#7bc0a1] dark:text-[#7bc0a1]">
                ساخته‌شده برای آرامش مدیریت
              </p>
              <motion.h2
                style={{ color: adaptiveHeadingColor }}
                className="mt-3 text-3xl font-extrabold leading-snug tracking-tight sm:text-4xl"
              >
                کمتر درگیر عددها شوید.
              </motion.h2>

              <div className="mt-10 divide-y divide-[var(--border)]/70 border-y border-[var(--border)]/70">
                {[
                  {
                    floor: 3,
                    icon: Layers,
                    title: "چند ساختمان، یک پنل",
                    body: "برای هر ساختمان حساب، صندوق و اعضا کاملاً جداست و سوییچ بین آن‌ها آنی انجام می‌شود.",
                  },
                  {
                    floor: 2,
                    icon: Scale,
                    title: "مرز روشن مالک و ساکن",
                    body: "هزینه‌های عمرانی و جاری جداگانه ثبت می‌شوند تا هنگام تسویه و جابه‌جایی ابهامی نماند.",
                  },
                  {
                    floor: 1,
                    icon: Smartphone,
                    title: "ورود رایگان؛ پیامک اختیاری",
                    body: "ورود با رمز عبور همیشه رایگان است. در صورت نیاز می‌توانید ورود پیامکی و یادآوری کاوه‌نگار را فعال کنید.",
                  },
                  {
                    floor: 0,
                    icon: Wallet,
                    title: "اسناد آماده، هر لحظه",
                    body: "خروجی تمیز برای ارسال به واحدها یا بایگانی مجمع همیشه در دسترس است.",
                  },
                ].map((item, idx) => {
                  const active = elevatorFloor === item.floor;
                  return (
                    <button
                      key={item.title}
                      ref={(el) => {
                        floorRowRefs.current[idx] = el;
                      }}
                      type="button"
                      onMouseEnter={() => setElevatorFloor(item.floor)}
                      onClick={() => setElevatorFloor(item.floor)}
                      className={`flex w-full items-start gap-4 py-8 text-right transition-all duration-400 ${
                        active ? "opacity-100" : "opacity-45 hover:opacity-85"
                      }`}
                    >
                      <span
                        className={`mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-full transition-colors duration-300 ${
                          active
                            ? "bg-[var(--primary)] text-[var(--primary-foreground)] shadow-[0_4px_16px_-4px_color-mix(in_srgb,var(--primary)_60%,transparent)]"
                            : "bg-[var(--primary)]/12 text-[var(--primary)]"
                        }`}
                      >
                        <item.icon className="size-4" strokeWidth={1.8} />
                      </span>
                      <div>
                        <motion.h3
                          style={{ color: adaptiveHeadingColor }}
                          className="text-sm font-bold"
                        >
                          {item.title}
                        </motion.h3>
                        <motion.p
                          style={{ color: adaptiveMutedColor }}
                          className="mt-1.5 text-xs leading-7"
                        >
                          {item.body}
                        </motion.p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* SCREEN 4: Calm Editorial Pricing (Zero Calculators, Zero Clutter) */}
        <section
          id="pricing"
          className="border-t border-[var(--border)] bg-[var(--muted)]/35 py-24 lg:py-32"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="flex flex-col items-start justify-between gap-6 md:flex-row md:items-end">
              <div>
                <p className="text-xs font-semibold text-[var(--primary)]">
                  تعرفه شفاف
                </p>
                <h2 className="mt-2.5 text-3xl font-extrabold tracking-tight sm:text-4xl">
                  یک هزینه ثابت برای کل ساختمان.
                </h2>
                <p className="mt-3 text-sm text-[var(--muted-foreground)]">
                  پنل تمام ساکنان همیشه رایگان است و ۱۵ روز اول بدون نیاز به کارت بانکی باز است.
                </p>
              </div>

              {/* Monthly / Yearly Toggle */}
              <div className="inline-flex rounded-full border border-[var(--border)] bg-[var(--card)] p-1 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setCycle("yearly")}
                  className={`flex items-center gap-2 rounded-full px-4 py-2 transition-all duration-300 ${
                    cycle === "yearly"
                      ? "bg-[var(--primary)] text-[var(--primary-foreground)]"
                      : "text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
                  }`}
                >
                  <span>سالانه</span>
                  <span className="rounded-full bg-black/15 px-2.5 py-0.5 text-[10px]">
                    ۳۰٪ تخفیف
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setCycle("monthly")}
                  className={`rounded-full px-4 py-2 transition-all duration-300 ${
                    cycle === "monthly"
                      ? "bg-[var(--primary)] text-[var(--primary-foreground)]"
                      : "text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
                  }`}
                >
                  ماهانه
                </button>
              </div>
            </div>

            <div className="mt-12 grid gap-6 lg:grid-cols-3">
              {paidPlans.map((plan) => {
                const meta = PLAN_COPY[plan.code] ?? {
                  scope: plan.description ?? "",
                  bullets: plan.features.slice(0, 4),
                };
                const featured = Boolean(meta.featured);
                const monthlyToman = Math.ceil(
                  (cycle === "yearly"
                    ? plan.yearlyPriceRial / 12
                    : plan.monthlyPriceRial) / 10,
                );

                return (
                  <DoubleBezel
                    key={plan.code}
                    surface={featured ? "dark" : "light"}
                    innerClassName="flex flex-col justify-between p-7"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-lg font-extrabold">{plan.name}</h3>
                        {featured && (
                          <span className="rounded-full bg-[#7bc0a1]/15 px-3 py-0.5 text-[11px] font-semibold text-[#7bc0a1]">
                            پیشنهاد واحدبان
                          </span>
                        )}
                      </div>
                      <p
                        className={`mt-1.5 text-xs ${
                          featured ? "text-white/60" : "text-[var(--muted-foreground)]"
                        }`}
                      >
                        {meta.scope}
                      </p>

                      <div
                        className={`mt-7 border-b pb-6 ${
                          featured ? "border-white/10" : "border-[var(--border)]"
                        }`}
                      >
                        <div className="flex items-baseline gap-2">
                          <span className="text-4xl font-extrabold tracking-tight tabular-nums">
                            {formatPersianInt(monthlyToman)}
                          </span>
                          <span
                            className={`text-xs ${
                              featured
                                ? "text-white/55"
                                : "text-[var(--muted-foreground)]"
                            }`}
                          >
                            تومان / ماه
                          </span>
                        </div>
                        <p
                          className={`mt-2 text-[11px] tabular-nums ${
                            featured
                              ? "text-white/45"
                              : "text-[var(--muted-foreground)]"
                          }`}
                        >
                          {cycle === "yearly"
                            ? `پرداخت یک‌جای سالانه: ${formatToman(plan.yearlyPriceRial)}`
                            : `در صورت انتخاب سالانه: ${formatToman(plan.yearlyPriceRial)}`}
                        </p>
                      </div>

                      <ul className="mt-6 space-y-3 text-xs">
                        {meta.bullets.map((line) => (
                          <li key={line} className="flex items-center gap-2.5">
                            <Check
                              className={`size-4 shrink-0 ${
                                featured ? "text-[#7bc0a1]" : "text-[var(--primary)]"
                              }`}
                              strokeWidth={2}
                            />
                            <span className={featured ? "text-white/85" : ""}>
                              {line}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <a
                      href={`${appUrl}/register?mode=manager&plan=${plan.code}&cycle=${cycle}`}
                      className={`mt-8 inline-flex h-11 w-full items-center justify-center gap-2 rounded-full text-xs font-bold transition-all duration-300 ${
                        featured
                          ? "bg-[#7bc0a1] text-[#0d1914] hover:brightness-105"
                          : "border border-[var(--border)] bg-[var(--background)] text-[var(--foreground)] hover:border-[var(--primary)]/50"
                      }`}
                    >
                      <span>شروع ۱۵ روز رایگان</span>
                      <ArrowLeft className="size-3.5" />
                    </a>
                  </DoubleBezel>
                );
              })}
            </div>

            {/* Quiet Single-Line Add-on Note */}
            <div className="mt-8 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border)] bg-[var(--card)]/75 px-5 py-3.5 text-xs text-[var(--muted-foreground)]">
              <div className="flex items-center gap-2">
                <ShieldCheck className="size-4 text-[var(--primary)]" strokeWidth={1.8} />
                <span>
                  بسته اختیاری پیامک کاوه‌نگار (ورود پیامکی و یادآوری) از{" "}
                  <strong className="text-[var(--foreground)]">
                    {cheapestSmsPack
                      ? formatToman(cheapestSmsPack.priceRial)
                      : "۹۵٬۰۰۰ تومان"}
                  </strong>{" "}
                  بدون تاریخ انقضا.
                </span>
              </div>
              <span className="text-[var(--foreground)] font-medium">
                درگاه آنلاین و کارت‌به‌کارت
              </span>
            </div>
          </div>
        </section>

        {/* SCREEN 5: Editorial Closing Band + Minimal Consultation Form */}
        <section id="contact" className="mx-auto max-w-6xl px-4 py-20 sm:px-6 lg:py-28">
          <div className="arch-grid-dark overflow-hidden rounded-[2.25rem] bg-[#0e1512] p-7 text-[#eef3ef] sm:p-12 lg:p-16">
            <div className="grid items-center gap-12 lg:grid-cols-12">
              <div className="lg:col-span-6">
                <p className="text-xs font-semibold text-[#7bc0a1]">
                  راه‌اندازی در چند دقیقه
                </p>
                <h2 className="mt-3 text-3xl font-extrabold leading-tight tracking-tight text-white sm:text-4xl">
                  حساب ساختمان را از همین ماه شفاف کنید.
                </h2>
                <p className="mt-4 max-w-md text-sm leading-8 text-white/65">
                  مستقیم پنل ۱۵ روزه رایگان بسازید یا شماره خود را بگذارید تا برای
                  انتقال اطلاعات ساختمان کنارتان باشیم.
                </p>

                <div className="mt-8 flex flex-wrap items-center gap-3">
                  <MagneticPill
                    href={`${appUrl}/register?mode=manager`}
                    variant="light"
                    icon={<ArrowLeft className="size-4" strokeWidth={2} />}
                  >
                    ساخت پنل رایگان
                  </MagneticPill>
                  <a
                    href={`${appUrl}/login?role=resident`}
                    className="inline-flex h-12 items-center rounded-full border border-white/15 px-5 text-xs font-semibold text-white/85 transition-colors hover:border-white/35 hover:text-white"
                  >
                    ورود ساکنان
                  </a>
                </div>
              </div>

              <div className="lg:col-span-6">
                <DoubleBezel surface="dark" innerClassName="p-6 sm:p-7">
                  {submitted ? (
                    <div className="py-8 text-center">
                      <p className="text-base font-bold text-[#7bc0a1]">
                        پیام شما ثبت شد
                      </p>
                      <p className="mt-2 text-xs leading-7 text-white/70">
                        به زودی با شماره موبایل شما تماس می‌گیریم.
                      </p>
                      <button
                        type="button"
                        onClick={() => setSubmitted(false)}
                        className="mt-5 rounded-full border border-white/15 px-4 py-2 text-xs font-semibold text-white hover:bg-white/5"
                      >
                        ارسال پیام جدید
                      </button>
                    </div>
                  ) : (
                    <form
                      onSubmit={form.handleSubmit(onSubmitDemo)}
                      className="space-y-4"
                      noValidate
                    >
                      <div className="grid gap-3.5 sm:grid-cols-2">
                        <div>
                          <label
                            htmlFor="consult-name"
                            className="mb-1.5 block text-xs font-medium text-white/75"
                          >
                            نام
                          </label>
                          <input
                            id="consult-name"
                            {...form.register("contactName")}
                            placeholder="مثلاً سارا کریمی"
                            className="h-11 w-full rounded-xl border border-white/12 bg-white/[0.04] px-3.5 text-xs text-white placeholder:text-white/35 outline-none transition-colors focus:border-[#7bc0a1]"
                          />
                          <FieldErrorMessage
                            message={form.formState.errors.contactName?.message}
                          />
                        </div>
                        <div>
                          <label
                            htmlFor="consult-phone"
                            className="mb-1.5 block text-xs font-medium text-white/75"
                          >
                            شماره موبایل
                          </label>
                          <Controller
                            control={form.control}
                            name="contactPhone"
                            render={({ field }) => (
                              <PersianInput
                                id="consult-phone"
                                value={field.value}
                                onChange={field.onChange}
                                onBlur={field.onBlur}
                                inputMode="tel"
                                dir="ltr"
                                placeholder="۰۹۱۲۳۴۵۶۷۸۹"
                                className="h-11 w-full rounded-xl border border-white/12 bg-white/[0.04] px-3.5 text-left text-xs tabular-nums text-white placeholder:text-white/35 outline-none transition-colors focus:border-[#7bc0a1]"
                              />
                            )}
                          />
                          <FieldErrorMessage
                            message={form.formState.errors.contactPhone?.message}
                          />
                        </div>
                      </div>

                      <div>
                        <label
                          htmlFor="consult-msg"
                          className="mb-1.5 block text-xs font-medium text-white/75"
                        >
                          توضیح کوتاه
                        </label>
                        <textarea
                          id="consult-msg"
                          {...form.register("message")}
                          rows={2}
                          placeholder="تعداد واحد یا پرسش شما..."
                          className="w-full rounded-xl border border-white/12 bg-white/[0.04] p-3.5 text-xs text-white placeholder:text-white/35 outline-none transition-colors focus:border-[#7bc0a1]"
                        />
                        <FieldErrorMessage
                          message={form.formState.errors.message?.message}
                        />
                      </div>

                      <button
                        type="submit"
                        disabled={form.formState.isSubmitting}
                        className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-[#7bc0a1] text-xs font-bold text-[#0d1914] transition-all duration-300 hover:brightness-105 disabled:opacity-60"
                      >
                        <span>
                          {form.formState.isSubmitting
                            ? "در حال ارسال..."
                            : "درخواست تماس و مشاوره"}
                        </span>
                        <ArrowLeft className="size-3.5" />
                      </button>
                    </form>
                  )}
                </DoubleBezel>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Minimal Architectural Footer */}
      <footer className="border-t border-[var(--border)] py-10">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 px-4 sm:flex-row sm:items-center sm:px-6">
          <div className="flex items-center gap-3">
            <VahedbanLogo size={34} showShadow={false} />
            <span className="text-sm font-extrabold">واحدبان</span>
          </div>

          <div className="flex flex-wrap items-center gap-6 text-xs text-[var(--muted-foreground)]">
            <a
              href={`${appUrl}/login?role=manager`}
              className="transition-colors hover:text-[var(--foreground)]"
            >
              ورود مدیر
            </a>
            <a
              href={`${appUrl}/login?role=resident`}
              className="transition-colors hover:text-[var(--foreground)]"
            >
              ورود ساکن
            </a>
            <a
              href={`${appUrl}/register?mode=manager`}
              className="transition-colors hover:text-[var(--foreground)]"
            >
              ساخت پنل جدید
            </a>
            <Link
              href="/admin"
              className="transition-colors hover:text-[var(--foreground)]"
            >
              مدیریت کل
            </Link>
          </div>
        </div>
        <div className="mx-auto mt-6 max-w-6xl px-4 text-[11px] text-[var(--muted-foreground)]/70 sm:px-6">
          تمامی حقوق برای واحدبان محفوظ است.
        </div>
      </footer>
      </div>
    </motion.div>
  );
}
