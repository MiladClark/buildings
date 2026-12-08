import { randomUUID } from "node:crypto";
import { eq, notInArray } from "drizzle-orm";
import {
  building,
  buildingSubscription,
  db,
  paymentGatewayConfig,
  saasPlan,
  smsPackage,
  smsProviderConfig,
  type GatewayProvider,
  type PlanCode,
} from "@vahedban/db";

export const DEFAULT_SAAS_PLANS: {
  code: PlanCode;
  name: string;
  description: string;
  maxUnits: number | null;
  maxBuildings: number | null;
  monthlyPriceRial: number;
  yearlyPriceRial: number;
  trialDays: number;
  features: string[];
  sortOrder: number;
}[] = [
  {
    code: "trial",
    name: "آزمایشی ۱۵ روزه",
    description: "تست کامل و رایگان بدون نیاز به کارت بانکی",
    maxUnits: 50,
    maxBuildings: 1,
    monthlyPriceRial: 0,
    yearlyPriceRial: 0,
    trialDays: 15,
    features: [
      "۱۵ روز دسترسی کامل به تمام امکانات حرفه‌ای",
      "تولید فوری فاکتور PDF، تصویر و اکسل",
      "پنل رایگان و نامحدود برای ساکنان",
      "ورود با شماره موبایل و رمز عبور رایگان",
    ],
    sortOrder: 0,
  },
  {
    code: "starter",
    name: "شروع",
    description: "مناسب آپارتمان‌های کوچک و جمع‌وجور تا ۱۲ واحد",
    maxUnits: 12,
    maxBuildings: 1,
    monthlyPriceRial: 590_000, // ۵۹٬۰۰۰ تومان
    yearlyPriceRial: 4_900_000, // ۴۹۰٬۰۰۰ تومان
    trialDays: 15,
    features: [
      "تا ۱۲ واحد فعال در ۱ ساختمان",
      "محاسبه خودکار بدون اعشار (گرد به بالا)",
      "صدور فیش PDF، تصویر و اکسل پیش از نهایی‌سازی",
      "صندوق ساختمان، مانده اولیه و تفکیک مالک/ساکن",
      "ورود با رمز عبور رایگان + امکان خرید بسته پیامک",
    ],
    sortOrder: 1,
  },
  {
    code: "pro",
    name: "حرفه‌ای",
    description: "انتخاب هوشمند مجتمع‌های متوسط و مدیران دقیق",
    maxUnits: 40,
    maxBuildings: 3,
    monthlyPriceRial: 1_190_000, // ۱۱۹٬۰۰۰ تومان
    yearlyPriceRial: 9_900_000, // ۹۹۰٬۰۰۰ تومان
    trialDays: 15,
    features: [
      "تا ۴۰ واحد و مدیریت هم‌زمان تا ۳ ساختمان",
      "مدل ترکیبی متراژ و نفرات + ضریب طبقه و کاربری",
      "جریمه دیرکرد و تخفیف خوش‌حسابی خودکار",
      "قرائت کنتور فرعی، نظرسنجی آنلاین و مفاصاحساب",
      "پشتیبانی اولویت‌دار + امکان فعال‌سازی ورود پیامکی",
    ],
    sortOrder: 2,
  },
  {
    code: "tower",
    name: "برج و سازمان",
    description: "ویژه برج‌ها، شهرک‌ها و شرکت‌های مدیریت ساختمان",
    maxUnits: null,
    maxBuildings: null,
    monthlyPriceRial: 2_290_000, // ۲۲۹٬۰۰۰ تومان
    yearlyPriceRial: 18_900_000, // ۱٬۸۹۰٬۰۰۰ تومان
    trialDays: 15,
    features: [
      "واحد نامحدود و ساختمان نامحدود (سوییچر آنی)",
      "مدیریت چندبلوکه با تفکیک هزینه هر بلوک",
      "مدیریت پارکینگ، پلاک خودرو، انباری و رزرو مشاعات",
      "گزارش تجمیعی و خروجی جامع حسابداری",
      "پشتیبانی اختصاصی و مشاوره راه‌اندازی",
    ],
    sortOrder: 3,
  },
  {
    code: "vip_lifetime",
    name: "ویژه (مادام‌العمر)",
    description: "دسترسی کامل و دائمی بدون محدودیت زمانی",
    maxUnits: null,
    maxBuildings: null,
    monthlyPriceRial: 0,
    yearlyPriceRial: 0,
    trialDays: 0,
    features: ["تمامی امکانات پلتفرم بدون محدودیت"],
    sortOrder: 99,
  },
];

export const DEFAULT_SMS_PACKAGES = [
  {
    id: "sms-200",
    name: "بسته ۲۰۰ پیامک",
    smsCount: 200,
    priceRial: 950_000, // ۹۵٬۰۰۰ تومان
    sortOrder: 1,
  },
  {
    id: "sms-500",
    name: "بسته ۵۰۰ پیامک",
    smsCount: 500,
    priceRial: 2_100_000, // ۲۱۰٬۰۰۰ تومان
    sortOrder: 2,
  },
  {
    id: "sms-2000",
    name: "بسته ۲٬۰۰۰ پیامک",
    smsCount: 2000,
    priceRial: 7_600_000, // ۷۶۰٬۰۰۰ تومان
    sortOrder: 3,
  },
  {
    id: "sms-5000",
    name: "بسته ۵٬۰۰۰ پیامک",
    smsCount: 5000,
    priceRial: 17_500_000, // ۱٬۷۵۰٬۰۰۰ تومان
    sortOrder: 4,
  },
];

export const DEFAULT_GATEWAYS: {
  provider: GatewayProvider;
  displayName: string;
  enabled: boolean;
  sandbox: boolean;
  sortOrder: number;
}[] = [
  {
    provider: "zarinpal",
    displayName: "درگاه زرین‌پال",
    enabled: false,
    sandbox: true,
    sortOrder: 1,
  },
  {
    provider: "zibal",
    displayName: "درگاه زیبال",
    enabled: false,
    sandbox: true,
    sortOrder: 2,
  },
  {
    provider: "payping",
    displayName: "درگاه پی‌پینگ",
    enabled: false,
    sandbox: true,
    sortOrder: 3,
  },
  {
    provider: "card_to_card",
    displayName: "کارت‌به‌کارت (آپلود فیش)",
    enabled: true,
    sandbox: false,
    sortOrder: 4,
  },
  {
    provider: "mock",
    displayName: "پرداخت آزمایشی (تست آنی)",
    enabled: true,
    sandbox: true,
    sortOrder: 5,
  },
];

/** Idempotently seeds plans, SMS packages, gateways, and Kavenegar defaults. */
export async function ensureSaasSeedData() {
  for (const plan of DEFAULT_SAAS_PLANS) {
    await db
      .insert(saasPlan)
      .values({
        ...plan,
        active: plan.code !== "vip_lifetime",
      })
      .onConflictDoNothing();
  }
  for (const pack of DEFAULT_SMS_PACKAGES) {
    await db.insert(smsPackage).values(pack).onConflictDoNothing();
  }
  for (const gw of DEFAULT_GATEWAYS) {
    await db.insert(paymentGatewayConfig).values(gw).onConflictDoNothing();
  }
  await db
    .insert(smsProviderConfig)
    .values({
      id: "kavenegar",
      enabled: true,
      mode: "demo",
      baseUrl: "https://api.kavenegar.com/v1",
      otpTemplate: "appverify",
      timeoutMs: 15000,
      pricePerSmsRial: 500,
    })
    .onConflictDoNothing();
}

/** Ensures any pre-existing buildings without a subscription receive VIP lifetime access. */
export async function ensureExistingBuildingsHaveVip() {
  await ensureSaasSeedData();
  const subs = await db
    .select({ buildingId: buildingSubscription.buildingId })
    .from(buildingSubscription);
  const covered = subs.map((s) => s.buildingId);
  const missing = covered.length
    ? await db
        .select({ id: building.id })
        .from(building)
        .where(notInArray(building.id, covered))
    : await db.select({ id: building.id }).from(building);

  for (const b of missing) {
    await db
      .insert(buildingSubscription)
      .values({
        id: randomUUID(),
        buildingId: b.id,
        planCode: "vip_lifetime",
        status: "active",
        billingCycle: "lifetime",
        startsAt: new Date(),
        endsAt: null,
        notes: "ساختمان موجود پیش از راه‌اندازی SaaS (دسترسی دائمی)",
      })
      .onConflictDoNothing();
  }
}

export async function getActivePlans() {
  await ensureSaasSeedData();
  return db
    .select()
    .from(saasPlan)
    .where(eq(saasPlan.active, true))
    .orderBy(saasPlan.sortOrder);
}
