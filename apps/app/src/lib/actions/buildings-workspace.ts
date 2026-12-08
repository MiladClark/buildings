"use server";

import { randomUUID } from "node:crypto";
import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import {
  defaultBuildingFeatureFlags,
  managementPresets,
  type BuildingFeatureFlags,
  type ManagementPreset,
} from "@vahedban/db";
import { canonicalMobile, isSuperAdminPhone } from "@vahedban/auth";
import { createBuildingTrial } from "@vahedban/payments";

import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import {
  building,
  expenseCategory,
  membership,
  unit,
  user,
} from "@/lib/db/schema";
import {
  ACTIVE_BUILDING_COOKIE,
  requireManager,
  requireSession,
} from "@/lib/session";
import { invalidateBuildingCache } from "@/lib/cache/building";

export async function switchActiveBuilding(buildingId: string) {
  const session = await requireSession();
  const member = await db.query.membership.findFirst({
    where: and(
      eq(membership.userId, session.user.id),
      eq(membership.buildingId, buildingId),
    ),
  });
  if (!member) {
    throw new Error("دسترسی به این ساختمان ندارید.");
  }
  const jar = await cookies();
  jar.set(ACTIVE_BUILDING_COOKIE, buildingId, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });
  revalidatePath("/", "layout");
  return { ok: true, role: member.role };
}

function presetCategories(buildingId: string, preset: ManagementPreset) {
  const base = [
    {
      id: randomUUID(),
      buildingId,
      name: "آب ساختمان",
      slug: "water",
      kind: "variable" as const,
      allocationMethod: "per_person" as const,
      payerRole: "resident" as const,
      includeEmptyUnits: false,
      sortOrder: 1,
    },
    {
      id: randomUUID(),
      buildingId,
      name: "برق مشاعات",
      slug: "common-electricity",
      kind: "variable" as const,
      allocationMethod:
        preset === "mixed_area_person"
          ? ("mixed_area_person" as const)
          : ("per_unit" as const),
      payerRole: "resident" as const,
      includeEmptyUnits: true,
      sortOrder: 2,
    },
    {
      id: randomUUID(),
      buildingId,
      name: "نظافت و سرایداری",
      slug: "cleaning",
      kind: "variable" as const,
      allocationMethod: "per_unit" as const,
      payerRole: "resident" as const,
      includeEmptyUnits: true,
      sortOrder: 3,
    },
    {
      id: randomUUID(),
      buildingId,
      name: "آسانسور و سرویس دوره‌ای",
      slug: "elevator",
      kind: "variable" as const,
      allocationMethod:
        preset === "floor_weight"
          ? ("weighted" as const)
          : ("per_unit" as const),
      payerRole: "resident" as const,
      includeEmptyUnits: true,
      sortOrder: 4,
    },
    {
      id: randomUUID(),
      buildingId,
      name: "تعمیرات اساسی و عمرانی",
      slug: "repairs",
      kind: "variable" as const,
      allocationMethod:
        preset === "mixed_area_person" || preset === "multi_block"
          ? ("per_area" as const)
          : ("per_unit" as const),
      payerRole: "owner" as const,
      includeEmptyUnits: true,
      sortOrder: 5,
    },
    {
      id: randomUUID(),
      buildingId,
      name: "گاز اختصاصی",
      slug: "gas",
      kind: "variable" as const,
      allocationMethod: "excluded" as const,
      payerRole: "resident" as const,
      includeEmptyUnits: false,
      sortOrder: 6,
    },
  ];
  return base;
}

function presetFeatureFlags(preset: ManagementPreset): BuildingFeatureFlags {
  return {
    ...defaultBuildingFeatureFlags,
    multiBlockEnabled: preset === "multi_block",
    parkingEnabled: preset === "multi_block" || preset === "floor_weight",
    mixedAreaPercent: 70,
    mixedPersonPercent: 30,
  };
}

const createBuildingSchema = z.object({
  name: z.string().trim().min(2, "نام ساختمان حداقل ۲ حرف باشد.").max(120),
  city: z.string().trim().max(80).optional(),
  address: z.string().trim().max(300).optional(),
  unitCount: z.number().int().min(0).max(200).default(0),
  defaultAreaSqm: z.number().int().min(10).max(10000).optional(),
  managementPreset: z.enum(managementPresets).default("fund_hybrid"),
});

export async function createBuildingWorkspace(
  raw: z.input<typeof createBuildingSchema>,
) {
  const session = await requireSession();
  const parsed = createBuildingSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      ok: false as const,
      message: parsed.error.issues[0]?.message ?? "اطلاعات ساختمان معتبر نیست.",
    };
  }
  const input = parsed.data;
  const buildingId = randomUUID();

  await db.transaction(async (tx) => {
    await tx.insert(building).values({
      id: buildingId,
      name: input.name,
      city: input.city || null,
      address: input.address || null,
      totalUnitsEstimate: input.unitCount || null,
      managementPreset: input.managementPreset,
      featureFlags: presetFeatureFlags(input.managementPreset),
      perUnitIncludeEmpty: true,
      fundIncludeEmpty: true,
    });

    await tx.insert(membership).values({
      id: randomUUID(),
      userId: session.user.id,
      buildingId,
      role: "manager",
    });

    await tx
      .insert(expenseCategory)
      .values(presetCategories(buildingId, input.managementPreset));

    if (input.unitCount > 0) {
      const unitsToCreate = Array.from({ length: input.unitCount }, (_, i) => ({
        id: randomUUID(),
        buildingId,
        label: String(i + 1),
        floor: Math.floor(i / 2) + 1,
        status: "occupied" as const,
        occupantCount: 2,
        areaSqm: input.defaultAreaSqm ?? null,
        sortOrder: i + 1,
      }));
      await tx.insert(unit).values(unitsToCreate);
    }
  });

  await createBuildingTrial(buildingId, 15);

  const jar = await cookies();
  jar.set(ACTIVE_BUILDING_COOKIE, buildingId, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });

  revalidatePath("/", "layout");
  return { ok: true as const, buildingId };
}

const managerSignupSchema = z.object({
  name: z.string().trim().min(2, "نام و نام خانوادگی را وارد کنید.").max(120),
  phone: z.string().trim(),
  password: z
    .string()
    .min(8, "رمز عبور باید حداقل ۸ کاراکتر باشد.")
    .max(128),
  buildingName: z.string().trim().min(2, "نام ساختمان را وارد کنید.").max(120),
  city: z.string().trim().max(80).optional(),
  unitCount: z.number().int().min(1, "تعداد واحد حداقل ۱ باشد.").max(200),
  managementPreset: z.enum(managementPresets).default("fund_hybrid"),
});

export async function registerManagerWithBuilding(
  raw: z.input<typeof managerSignupSchema>,
) {
  const parsed = managerSignupSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      ok: false as const,
      message: parsed.error.issues[0]?.message ?? "اطلاعات واردشده معتبر نیست.",
    };
  }
  const input = parsed.data;
  const phone = canonicalMobile(input.phone);
  if (!/^09\d{9}$/.test(phone)) {
    return {
      ok: false as const,
      message: "شماره موبایل معتبر نیست (مثلاً ۰۹۱۲۳۴۵۶۷۸۹).",
    };
  }

  const existing = await db.query.user.findFirst({
    where: eq(user.phone, phone),
  });
  if (existing) {
    return {
      ok: false as const,
      message: "این شماره موبایل قبلاً ثبت شده است. لطفاً وارد حساب خود شوید.",
    };
  }

  const email = `m_${phone}@vahedban.local`;
  let userId: string;
  try {
    const res = await auth.api.signUpEmail({
      body: {
        name: input.name,
        email,
        password: input.password,
      },
    });
    userId = res.user.id;
  } catch (err) {
    return {
      ok: false as const,
      message:
        err instanceof Error ? err.message : "ثبت‌نام انجام نشد. دوباره تلاش کنید.",
    };
  }

  const buildingId = randomUUID();
  await db.transaction(async (tx) => {
    await tx
      .update(user)
      .set({
        phone,
        isSuperAdmin: isSuperAdminPhone(phone),
      })
      .where(eq(user.id, userId));

    await tx.insert(building).values({
      id: buildingId,
      name: input.buildingName,
      city: input.city || null,
      totalUnitsEstimate: input.unitCount,
      managementPreset: input.managementPreset,
      featureFlags: presetFeatureFlags(input.managementPreset),
      perUnitIncludeEmpty: true,
      fundIncludeEmpty: true,
    });

    await tx.insert(membership).values({
      id: randomUUID(),
      userId,
      buildingId,
      role: "manager",
    });

    await tx
      .insert(expenseCategory)
      .values(presetCategories(buildingId, input.managementPreset));

    const initialUnits = Array.from(
      { length: Math.min(input.unitCount, 50) },
      (_, i) => ({
        id: randomUUID(),
        buildingId,
        label: String(i + 1),
        floor: Math.floor(i / 2) + 1,
        status: "occupied" as const,
        occupantCount: 2,
        sortOrder: i + 1,
      }),
    );
    if (initialUnits.length) {
      await tx.insert(unit).values(initialUnits);
    }
  });

  await createBuildingTrial(buildingId, 15);

  const jar = await cookies();
  jar.set(ACTIVE_BUILDING_COOKIE, buildingId, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });

  revalidatePath("/", "layout");
  return { ok: true as const, buildingId };
}

export async function updateBuildingManagementSettings(input: {
  managementPreset: ManagementPreset;
  featureFlags: BuildingFeatureFlags;
}) {
  const { member } = await requireManager();
  if (
    input.featureFlags.mixedAreaPercent + input.featureFlags.mixedPersonPercent !==
    100
  ) {
    throw new Error("جمع درصد متراژ و نفرات در روش ترکیبی باید دقیقاً ۱۰۰٪ باشد.");
  }
  await db
    .update(building)
    .set({
      managementPreset: input.managementPreset,
      featureFlags: input.featureFlags,
    })
    .where(eq(building.id, member.buildingId));

  await invalidateBuildingCache(member.buildingId);
  revalidatePath("/manager", "layout");
  return { ok: true as const };
}
