import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { eq, sql } from "drizzle-orm";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { serializeSignedCookie } from "better-call";
vi.mock("@/lib/db", async () => {
  const { PGlite } = await import("@electric-sql/pglite");
  const { drizzle } = await import("drizzle-orm/pglite");
  const schema = await import("@/lib/db/schema");
  const client = new PGlite();
  return { db: drizzle(client, { schema }), client };
});
import { db } from "@/lib/db";
import * as s from "@/lib/db/schema";
import {
  addBuildingAccount,
  changeBuildingRole,
  removeBuildingAccount,
  setManagedPassword,
  setManagerUnit,
} from "./management";
import {
  updateAccountProfile,
  setOwnAccountPassword,
  connectManagerResidentAccount,
} from "./profile";
import { residentConnection } from "@/lib/auth/resident-plugin";
const httpAuth = betterAuth({
  database: drizzleAdapter(db, {
    provider: "pg",
    schema: s,
    transaction: true,
  }),
  baseURL: "http://localhost:3300",
  advanced: { disableOriginCheck: false, disableCSRFCheck: false },
  secret: "local-test-secret-not-for-real-deployments",
  emailAndPassword: { enabled: true },
  rateLimit: { enabled: false },
  plugins: [residentConnection()],
});
const now = () => new Date();
let managerHash: string, otherHash: string;
beforeAll(async () => {
  const { client } = (await import("@/lib/db")) as unknown as {
    client: import("@electric-sql/pglite").PGlite;
  };
  const { drizzle } = await import("drizzle-orm/pglite");
  const { migrate } = await import("drizzle-orm/pglite/migrator");
  await migrate(drizzle(client), { migrationsFolder: "../../packages/db/drizzle/postgresql" });
  const { password } = await httpAuth.$context;
  managerHash = await password.hash("Manager-test-1405!");
  otherHash = await password.hash("Resident-test-1405!");
});
afterAll(async () => {
  const { client } = (await import("@/lib/db")) as unknown as {
    client: import("@electric-sql/pglite").PGlite;
  };
  await client.close();
});
beforeEach(async () => {
  await db.execute(sql`TRUNCATE TABLE "user", building CASCADE`);
  await db.insert(s.building).values([
    { id: "building", name: "آزمایش" },
    { id: "foreign", name: "دیگر" },
  ]);
  await db.insert(s.unit).values([
    { id: "one", buildingId: "building", label: "۱" },
    { id: "two", buildingId: "building", label: "۲" },
    { id: "foreign-unit", buildingId: "foreign", label: "۱" },
  ]);
  await db
    .insert(s.user)
    .values({ id: "manager", name: "مدیر", email: "manager@test.local" });
  await db.insert(s.membership).values({
    id: "manager-member",
    userId: "manager",
    buildingId: "building",
    role: "manager",
  });
  await db.insert(s.account).values({
    id: "manager-credential",
    userId: "manager",
    accountId: "manager",
    providerId: "credential",
    password: managerHash,
    createdAt: now(),
    updatedAt: now(),
  });
  await loginSession("manager");
});
async function loginSession(userId: string) {
  await db.insert(s.session).values({
    id: `${userId}-session`,
    userId,
    token: `${userId}-token`,
    expiresAt: new Date(Date.now() + 3600000),
    createdAt: now(),
    updatedAt: now(),
  });
}
async function resident(
  active = false,
  buildingId = "building",
  role: "manager" | "resident" = "resident",
) {
  await db.insert(s.user).values({
    id: "resident",
    name: "همسایه",
    phone: "09123456789",
    email: "09123456789@residents.internal",
  });
  await db.insert(s.membership).values({
    id: "resident-member",
    userId: "resident",
    buildingId,
    unitId: buildingId === "foreign" ? "foreign-unit" : "one",
    role,
  });
  if (active) {
    await db.insert(s.account).values({
      id: "resident-credential",
      userId: "resident",
      accountId: "resident",
      providerId: "credential",
      password: otherHash,
      createdAt: now(),
      updatedAt: now(),
    });
    await loginSession("resident");
  }
}
const add = (input: Partial<Parameters<typeof addBuildingAccount>[2]> = {}) =>
  db.transaction((tx) =>
    addBuildingAccount(tx, "manager", {
      phone: "09123456789",
      name: "مدیر دوم",
      role: "manager",
      unitId: null,
      passwordHash: otherHash,
      ...input,
    }),
  );
const change = (
  id: string,
  role: "manager" | "resident",
  unitId: string | null = "one",
  hash?: string,
  actor = "manager",
) =>
  db.transaction((tx) => changeBuildingRole(tx, actor, id, role, unitId, hash));
const profile = async (
  input: Partial<Parameters<typeof updateAccountProfile>[3]> = {},
) =>
  db.transaction((tx) =>
    updateAccountProfile(tx, "manager", "manager-session", {
      name: "مدیر اصلی",
      phone: "09123456789",
      ...input,
    }),
  );
async function signIn(email: string, password: string) {
  return httpAuth.handler(
    new Request("http://localhost:3300/api/auth/sign-in/email", {
      method: "POST",
      headers: {
        origin: "http://localhost:3300",
        "content-type": "application/json",
      },
      body: JSON.stringify({ email, password }),
    }),
  );
}
describe("direct building account roles", () => {
  it("attaches a phone to an email account while granting manager access", async () => {
    await resident(true);
    await db
      .update(s.user)
      .set({ phone: null, email: "resident@test.local" })
      .where(eq(s.user.id, "resident"));
    await db.transaction((tx) =>
      changeBuildingRole(
        tx,
        "manager",
        "resident-member",
        "manager",
        "one",
        undefined,
        "+۹۸۹۱۲۳۴۵۶۷۸۹",
      ),
    );
    expect(
      await db.query.user.findFirst({ where: eq(s.user.phone, "09123456789") }),
    ).toMatchObject({ id: "resident", email: "resident@test.local" });
    expect(
      (await signIn("resident@test.local", "Resident-test-1405!")).status,
    ).toBe(200);
    await expect(
      db.transaction((tx) =>
        changeBuildingRole(
          tx,
          "manager",
          "manager-member",
          "manager",
          null,
          undefined,
          "09123456789",
        ),
      ),
    ).rejects.toThrow("حساب دیگری");
  });
  it("creates a manager with ordinary password login and no activation flow", async () => {
    const id = await add();
    const result = await signIn(
      "09123456789@residents.internal",
      "Resident-test-1405!",
    );
    expect(result.status).toBe(200);
    expect((await result.json()).user.id).toBe(id);
    expect(
      await db.query.membership.findFirst({
        where: eq(s.membership.userId, id),
      }),
    ).toMatchObject({ role: "manager", buildingId: "building" });
  });
  it("keeps the resident shell registration path available", async () => {
    const id = await add({
      role: "resident",
      unitId: "one",
      passwordHash: undefined,
    });
    expect(
      await db.query.membership.findFirst({
        where: eq(s.membership.userId, id),
      }),
    ).toMatchObject({ role: "resident", unitId: "one" });
    expect(
      await db.query.account.findFirst({ where: eq(s.account.userId, id) }),
    ).toBeUndefined();
  });
  it.each([false, true])(
    "rejects a second account for an assigned unit (active: %s)",
    async (active) => {
      await resident(active);
      await expect(
        add({ phone: "09121111111", role: "resident", unitId: "one" }),
      ).rejects.toThrow("برای این واحد قبلاً حساب ساخته شده");
      expect(await db.select().from(s.user)).toHaveLength(2);
      const id = await add({
        phone: "09121111111",
        role: "resident",
        unitId: "two",
      });
      expect(
        await db.query.membership.findFirst({
          where: eq(s.membership.userId, id),
        }),
      ).toMatchObject({ role: "resident", unitId: "two" });
    },
  );
  it("counts a manager's assigned unit as occupied for new accounts", async () => {
    await db
      .update(s.membership)
      .set({ unitId: "one" })
      .where(eq(s.membership.id, "manager-member"));
    await expect(add({ role: "resident", unitId: "one" })).rejects.toThrow(
      "برای این واحد قبلاً حساب ساخته شده",
    );
    expect(await db.select().from(s.user)).toHaveLength(1);
  });
  it("promotes an existing active number without a duplicate user or password reset", async () => {
    await resident(true);
    expect(await add({ passwordHash: managerHash })).toBe("resident");
    expect(await db.select().from(s.user)).toHaveLength(2);
    expect(
      await db.query.account.findFirst({
        where: eq(s.account.id, "resident-credential"),
      }),
    ).toMatchObject({ password: otherHash });
    expect(
      await db.query.membership.findFirst({
        where: eq(s.membership.id, "resident-member"),
      }),
    ).toMatchObject({ role: "manager", unitId: "one" });
    expect(
      (await signIn("09123456789@residents.internal", "Resident-test-1405!"))
        .status,
    ).toBe(200);
  });
  it("requires a password before granting an unused shell administrator access", async () => {
    await expect(add({ passwordHash: undefined })).rejects.toThrow("رمز");
    expect(await db.select().from(s.user)).toHaveLength(1);
    await resident();
    await expect(change("resident-member", "manager")).rejects.toThrow("رمز");
    expect(
      await db.query.membership.findFirst({
        where: eq(s.membership.id, "resident-member"),
      }),
    ).toMatchObject({ role: "resident" });
    await change("resident-member", "manager", "one", otherHash);
    expect(
      (await signIn("09123456789@residents.internal", "Resident-test-1405!"))
        .status,
    ).toBe(200);
  });
  it("demotes another manager immediately and revokes their sessions", async () => {
    await resident(true, "building", "manager");
    await change("resident-member", "resident");
    expect(
      await db.query.session.findFirst({
        where: eq(s.session.userId, "resident"),
      }),
    ).toBeUndefined();
    expect(
      await db.query.account.findFirst({
        where: eq(s.account.userId, "resident"),
      }),
    ).toBeDefined();
    expect(
      await db.query.membership.findFirst({
        where: eq(s.membership.userId, "resident"),
      }),
    ).toMatchObject({ role: "resident", unitId: "one" });
  });
  it("protects the last manager and the current manager's own access", async () => {
    await expect(change("manager-member", "resident")).rejects.toThrow(
      "آخرین مدیر",
    );
    await resident(true, "building", "manager");
    await expect(change("manager-member", "resident")).rejects.toThrow(
      "خودتان",
    );
  });
  it("denies foreign buildings, invalid roles and resident actors", async () => {
    await resident(true, "foreign");
    await expect(change("resident-member", "manager")).rejects.toThrow(
      "پیدا نشد",
    );
    await expect(add()).rejects.toThrow("ساختمان دیگری");
    await expect(
      change("manager-member", "manager", null, undefined, "resident"),
    ).rejects.toThrow("دسترسی");
    await expect(add({ role: "superadmin" as "manager" })).rejects.toThrow(
      "معتبر",
    );
    await expect(
      add({ phone: "09121111111", unitId: "foreign-unit" }),
    ).rejects.toThrow("واحد");
  });
  it("sets another account's password without deleting Google or financial identity", async () => {
    await resident(true);
    await db.insert(s.account).values({
      id: "resident-google",
      userId: "resident",
      providerId: "google",
      accountId: "google-sub",
      createdAt: now(),
      updatedAt: now(),
    });
    await db.transaction((tx) =>
      setManagedPassword(tx, "manager", "resident-member", managerHash),
    );
    expect(
      await db.query.account.findFirst({
        where: eq(s.account.id, "resident-google"),
      }),
    ).toBeDefined();
    expect(
      await db.query.session.findFirst({
        where: eq(s.session.userId, "resident"),
      }),
    ).toBeUndefined();
    expect(
      (await signIn("09123456789@residents.internal", "Manager-test-1405!"))
        .status,
    ).toBe(200);
    await expect(
      db.transaction((tx) =>
        setManagedPassword(tx, "manager", "manager-member", otherHash),
      ),
    ).rejects.toThrow("خودتان");
  });
  it("does not silently demote a manager from the add-account form", async () => {
    await resident(true, "building", "manager");
    await expect(add({ role: "resident", unitId: "one" })).rejects.toThrow(
      "نقش و دسترسی",
    );
  });
});
describe("building account deletion", () => {
  const remove = (id = "resident-member", actor = "manager") =>
    db.transaction((tx) => removeBuildingAccount(tx, actor, id));

  it.each([false, true])(
    "removes a resident's access and releases their phone (active: %s)",
    async (active) => {
      await resident(active);
      if (active)
        await db.insert(s.account).values({
          id: "resident-google",
          userId: "resident",
          providerId: "google",
          accountId: "google-sub",
          createdAt: now(),
          updatedAt: now(),
        });
      await db.insert(s.pushSubscription).values({
        id: "device",
        userId: "resident",
        buildingId: "building",
        endpoint: "https://push.example/device",
        keys: { p256dh: "key", auth: "auth" },
        deviceName: "تلفن",
      });
      await remove();
      expect(
        await db.query.membership.findFirst({
          where: eq(s.membership.userId, "resident"),
        }),
      ).toBeUndefined();
      expect(
        await db.query.account.findFirst({
          where: eq(s.account.userId, "resident"),
        }),
      ).toBeUndefined();
      expect(
        await db.query.session.findFirst({
          where: eq(s.session.userId, "resident"),
        }),
      ).toBeUndefined();
      expect(await db.query.pushSubscription.findFirst()).toBeUndefined();
      expect(
        await db.query.user.findFirst({ where: eq(s.user.id, "resident") }),
      ).toMatchObject({ name: "همسایه", phone: null, emailVerified: false });
      expect(
        (await signIn("09123456789@residents.internal", "Resident-test-1405!"))
          .status,
      ).not.toBe(200);
      const replacement = await add({ role: "resident", unitId: "one" });
      expect(replacement).not.toBe("resident");
      expect(
        await db.query.user.findFirst({
          where: eq(s.user.phone, "09123456789"),
        }),
      ).toMatchObject({ id: replacement });
    },
  );

  it("preserves receipts, payment requests, maintenance and audit authorship", async () => {
    await resident(true);
    await db.insert(s.payment).values({
      id: "receipt",
      buildingId: "building",
      unitId: "one",
      amountRial: 1000,
      method: "cash",
      paidAt: now(),
      recordedByUserId: "resident",
    });
    await db.insert(s.paymentRequest).values({
      id: "request",
      unitId: "one",
      userId: "resident",
      amountRial: 1000,
    });
    await db.insert(s.maintenanceTicket).values({
      id: "ticket",
      buildingId: "building",
      unitId: "one",
      createdBy: "resident",
      title: "رسیدگی",
    });
    await remove();
    expect(await db.query.payment.findFirst()).toMatchObject({
      amountRial: 1000,
      recordedByUserId: "resident",
    });
    expect(await db.query.paymentRequest.findFirst()).toMatchObject({
      amountRial: 1000,
      userId: "resident",
    });
    expect(await db.query.maintenanceTicket.findFirst()).toMatchObject({
      createdBy: "resident",
    });
    expect(
      await db.query.unit.findFirst({ where: eq(s.unit.id, "one") }),
    ).toBeDefined();
    expect(await db.query.managementEvent.findFirst()).toMatchObject({
      action: "delete",
      actorId: "manager",
      entityId: "resident-member",
    });
  });

  it("protects the last manager and requires another manager's login for self deletion", async () => {
    await expect(remove("manager-member")).rejects.toThrow("آخرین مدیر");
    await resident(true, "building", "manager");
    await expect(remove("manager-member")).rejects.toThrow(
      "با حساب مدیر دیگری وارد شوید",
    );
    // After signing in as the second manager, the original account can be removed.
    await remove("manager-member", "resident");
    expect(
      await db.query.membership.findFirst({
        where: eq(s.membership.userId, "manager"),
      }),
    ).toBeUndefined();
    expect(await db.query.membership.findFirst()).toMatchObject({
      userId: "resident",
      role: "manager",
    });
    expect(
      await db.query.session.findFirst({
        where: eq(s.session.userId, "manager"),
      }),
    ).toBeUndefined();
    await expect(remove("resident-member", "resident")).rejects.toThrow(
      "آخرین مدیر",
    );
  });

  it("deletes another active manager and rejects foreign buildings and resident actors", async () => {
    await resident(true, "building", "manager");
    await remove();
    expect(await db.query.membership.findFirst()).toMatchObject({
      userId: "manager",
      role: "manager",
    });
    await db.execute(sql`DELETE FROM "user" WHERE id = 'resident'`);
    await resident(true, "foreign");
    await expect(remove()).rejects.toThrow("پیدا نشد");
    await expect(remove("manager-member", "resident")).rejects.toThrow(
      "دسترسی مدیریت",
    );
    expect(
      await db.query.account.findFirst({
        where: eq(s.account.userId, "resident"),
      }),
    ).toBeDefined();
  });

  it("preserves the identity and credentials used by another building", async () => {
    await resident(true);
    await db.insert(s.membership).values({
      id: "other-member",
      userId: "resident",
      buildingId: "foreign",
      unitId: "foreign-unit",
      role: "resident",
    });
    await remove();
    expect(
      await db.query.membership.findFirst({
        where: eq(s.membership.userId, "resident"),
      }),
    ).toMatchObject({ id: "other-member" });
    expect(
      await db.query.user.findFirst({ where: eq(s.user.id, "resident") }),
    ).toMatchObject({ phone: "09123456789" });
    expect(
      (await signIn("09123456789@residents.internal", "Resident-test-1405!"))
        .status,
    ).toBe(200);
  });
});

describe("manager's own resident panel", () => {
  const link = async (password = "Resident-test-1405!") => {
    const context = await httpAuth.$context;
    return db.transaction((tx) =>
      connectManagerResidentAccount(
        tx,
        "manager",
        "manager-session",
        { phone: "+۹۸ ۹۱۲ ۳۴۵ ۶۷۸۹", password },
        context.password.verify,
      ),
    );
  };
  const chooseUnit = (unitId: string | null, actor = "manager") =>
    db.transaction((tx) => setManagerUnit(tx, actor, unitId));

  it("saves the manager's own unit without changing role or credentials", async () => {
    await chooseUnit("one");
    expect(await db.query.membership.findFirst()).toMatchObject({
      role: "manager",
      unitId: "one",
    });
    expect(await db.query.account.findFirst()).toMatchObject({
      password: managerHash,
    });
    await chooseUnit(null);
    expect(await db.query.membership.findFirst()).toMatchObject({
      role: "manager",
      unitId: null,
    });
    await expect(chooseUnit("foreign-unit")).rejects.toThrow("همین ساختمان");
    await resident(true);
    await chooseUnit("one");
    await expect(chooseUnit("one", "resident")).rejects.toThrow(
      "دسترسی مدیریت",
    );
  });

  it.each([false, true])(
    "uses an existing unit account's ledger without creating or merging identities (active: %s)",
    async (active) => {
      await resident(active);
      await db.insert(s.payment).values({
        id: "shared-receipt",
        buildingId: "building",
        unitId: "one",
        amountRial: 2500,
        method: "cash",
        paidAt: now(),
        recordedByUserId: "resident",
      });
      await chooseUnit("one");
      const members = await db.select().from(s.membership);
      expect(members).toHaveLength(2);
      expect(members.find((m) => m.userId === "manager")).toMatchObject({
        role: "manager",
        unitId: "one",
      });
      expect(members.find((m) => m.userId === "resident")).toMatchObject({
        role: "resident",
        unitId: "one",
      });
      expect(await db.query.payment.findFirst()).toMatchObject({
        unitId: "one",
        amountRial: 2500,
        recordedByUserId: "resident",
      });
      if (active)
        expect(
          (
            await signIn(
              "09123456789@residents.internal",
              "Resident-test-1405!",
            )
          ).status,
        ).toBe(200);
      await chooseUnit("two");
      await chooseUnit(null);
      expect(
        await db.query.membership.findFirst({
          where: eq(s.membership.userId, "resident"),
        }),
      ).toMatchObject({ unitId: "one" });
      await db
        .update(s.unit)
        .set({ deletedAt: now() })
        .where(eq(s.unit.id, "two"));
      await expect(chooseUnit("two")).rejects.toThrow("واحد معتبر");
    },
  );

  it("connects both owned accounts, preserving email, unit, history and the manager's password", async () => {
    await resident(true);
    await db.insert(s.paymentRequest).values({
      id: "prior-payment",
      userId: "resident",
      unitId: "one",
      amountRial: 1000,
    });
    await db.insert(s.appNotification).values({
      id: "prior-notice",
      userId: "resident",
      title: "پرداخت",
      body: "ثبت شد",
    });
    await db.insert(s.account).values({
      id: "resident-google",
      userId: "resident",
      providerId: "google",
      accountId: "resident-google-sub",
      createdAt: now(),
      updatedAt: now(),
    });
    await link();
    expect(await db.select().from(s.user)).toHaveLength(1);
    expect(await db.query.user.findFirst()).toMatchObject({
      id: "manager",
      email: "manager@test.local",
      phone: "09123456789",
    });
    expect(await db.query.membership.findFirst()).toMatchObject({
      userId: "manager",
      role: "manager",
      unitId: "one",
    });
    expect(await db.query.paymentRequest.findFirst()).toMatchObject({
      userId: "manager",
      unitId: "one",
      amountRial: 1000,
    });
    expect(await db.query.appNotification.findFirst()).toMatchObject({
      userId: "manager",
    });
    expect(
      await db.query.account.findFirst({
        where: eq(s.account.id, "resident-google"),
      }),
    ).toMatchObject({ userId: "manager" });
    expect(
      await db.query.session.findFirst({
        where: eq(s.session.id, "resident-session"),
      }),
    ).toBeUndefined();
    expect(
      await db.query.session.findFirst({
        where: eq(s.session.id, "manager-session"),
      }),
    ).toBeDefined();
    expect(
      (await signIn("manager@test.local", "Manager-test-1405!")).status,
    ).toBe(200);
    const byPhone = await db.query.user.findFirst({
      where: eq(s.user.phone, "09123456789"),
    });
    expect((await signIn(byPhone!.email, "Manager-test-1405!")).status).toBe(
      200,
    );
    expect(
      JSON.stringify(await db.select().from(s.managementEvent)),
    ).not.toContain("Resident-test-1405!");
  });

  it("lets a Google-only manager keep using the verified resident password for phone login", async () => {
    await db.delete(s.account).where(eq(s.account.userId, "manager"));
    await db.insert(s.account).values({
      id: "manager-google",
      userId: "manager",
      providerId: "google",
      accountId: "manager-google-sub",
      createdAt: now(),
      updatedAt: now(),
    });
    await resident(true);
    await link();
    expect(
      (await signIn("manager@test.local", "Resident-test-1405!")).status,
    ).toBe(200);
    expect(
      await db.query.account.findFirst({
        where: eq(s.account.id, "manager-google"),
      }),
    ).toBeDefined();
  });

  it("connects an unused resident shell without requesting a password", async () => {
    await resident();
    await link("");
    expect(await db.select().from(s.user)).toHaveLength(1);
    expect(await db.query.membership.findFirst()).toMatchObject({
      userId: "manager",
      role: "manager",
      unitId: "one",
    });
  });

  it("does not alter either account when the resident password is incorrect", async () => {
    await resident(true);
    await expect(link("incorrect-password")).rejects.toThrow("شماره یا رمز");
    expect(await db.select().from(s.user)).toHaveLength(2);
    expect(
      await db.query.account.findFirst({
        where: eq(s.account.id, "resident-credential"),
      }),
    ).toMatchObject({ userId: "resident", password: otherHash });
    expect(
      await db.query.session.findFirst({
        where: eq(s.session.id, "resident-session"),
      }),
    ).toBeDefined();
  });

  it.each([
    "foreign",
    "manager",
    "different-unit",
    "deleted-unit",
    "expired-session",
  ])("rejects an invalid connection: %s", async (kind) => {
    await resident(
      true,
      kind === "foreign" ? "foreign" : "building",
      kind === "manager" ? "manager" : "resident",
    );
    if (kind === "different-unit") await chooseUnit("two");
    if (kind === "deleted-unit")
      await db
        .update(s.unit)
        .set({ deletedAt: now() })
        .where(eq(s.unit.id, "one"));
    if (kind === "expired-session")
      await db
        .update(s.session)
        .set({ expiresAt: new Date(0) })
        .where(eq(s.session.id, "manager-session"));
    await expect(link()).rejects.toThrow();
    expect(await db.select().from(s.user)).toHaveLength(2);
  });

  async function postConnection(
    cookie?: string,
    origin = "http://localhost:3300",
    handler = httpAuth.handler,
  ) {
    return handler(
      new Request("http://localhost:3300/api/auth/resident/connect-manager", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: origin,
          ...(cookie ? { Cookie: cookie } : {}),
          "x-forwarded-for": "192.0.2.39",
        },
        body: JSON.stringify({
          phone: "09123456789",
          password: "wrong-password",
        }),
      }),
    );
  }
  async function managerCookie() {
    return (
      await serializeSignedCookie(
        "better-auth.session_token",
        "manager-token",
        httpAuth.options.secret!,
      )
    ).split(";")[0];
  }
  it("connects through the auth endpoint and keeps the current manager session valid", async () => {
    await resident(true);
    const cookie = await managerCookie();
    const response = await httpAuth.handler(
      new Request("http://localhost:3300/api/auth/resident/connect-manager", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: "http://localhost:3300",
          Cookie: cookie,
        },
        body: JSON.stringify({
          phone: "+۹۸ ۹۱۲ ۳۴۵ ۶۷۸۹",
          password: "Resident-test-1405!",
        }),
      }),
    );
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true });
    const sessionResponse = await httpAuth.handler(
      new Request("http://localhost:3300/api/auth/get-session", {
        headers: { Cookie: cookie },
      }),
    );
    expect(await sessionResponse.json()).toMatchObject({
      user: { id: "manager", email: "manager@test.local" },
      session: { id: "manager-session" },
    });
    expect(await db.query.membership.findFirst()).toMatchObject({
      role: "manager",
      unitId: "one",
    });
  });
  it("protects the connection endpoint with a signed session, same origin and rate limit", async () => {
    await resident(true);
    expect((await postConnection()).status).toBe(401);
    expect(
      (await postConnection(await managerCookie(), "https://attacker.example"))
        .status,
    ).toBe(403);
    const limited = betterAuth({
      ...httpAuth.options,
      rateLimit: { enabled: true, window: 60, max: 1000 },
    });
    for (let attempt = 0; attempt < 6; attempt++)
      expect(
        (
          await postConnection(
            await managerCookie(),
            undefined,
            limited.handler,
          )
        ).status,
      ).toBe(attempt < 5 ? 400 : 429);
    expect(await db.select().from(s.user)).toHaveLength(2);
  });
});

describe("one identity for email and mobile", () => {
  it("saves the normalized phone without a password prompt or changing the email identity", async () => {
    await profile({ phone: "+۹۸۹۱۲۳۴۵۶۷۸۹" });
    expect(
      await db.query.user.findFirst({ where: eq(s.user.id, "manager") }),
    ).toMatchObject({ phone: "09123456789", email: "manager@test.local" });
    expect(
      (await signIn("manager@test.local", "Manager-test-1405!")).status,
    ).toBe(200);
  });
  it("connects an unused shell and preserves all historical references", async () => {
    await resident();
    await db.insert(s.paymentRequest).values({
      id: "request",
      userId: "resident",
      unitId: "one",
      amountRial: 1000,
    });
    await db.insert(s.chatMessage).values({
      id: "chat",
      userId: "resident",
      buildingId: "building",
      body: "سابقه",
    });
    await db.insert(s.maintenanceTicket).values({
      id: "ticket",
      createdBy: "resident",
      buildingId: "building",
      title: "درخواست",
    });
    await db.insert(s.payment).values({
      id: "receipt",
      buildingId: "building",
      unitId: "one",
      amountRial: 1000,
      method: "cash",
      paidAt: now(),
      recordedByUserId: "resident",
    });
    await db.insert(s.expenseCategory).values({
      id: "category",
      buildingId: "building",
      name: "نظافت",
      slug: "cleaning",
      allocationMethod: "per_unit",
    });
    await db.insert(s.standaloneExpense).values({
      id: "cost",
      buildingId: "building",
      categoryId: "category",
      amountRial: 1000,
      description: "هزینه",
      expenseDate: now(),
    });
    await db.insert(s.expenseDisbursement).values({
      id: "outlay",
      buildingId: "building",
      standaloneExpenseId: "cost",
      amountRial: 1000,
      payee: "فروشنده",
      paidAt: now(),
      method: "cash",
      recordedByUserId: "resident",
    });
    await profile();
    expect(
      await db.query.user.findFirst({ where: eq(s.user.id, "resident") }),
    ).toBeUndefined();
    expect(await db.query.membership.findFirst()).toMatchObject({
      userId: "manager",
      role: "manager",
      unitId: "one",
    });
    expect(await db.query.paymentRequest.findFirst()).toMatchObject({
      id: "request",
      userId: "manager",
    });
    expect(await db.query.payment.findFirst()).toMatchObject({
      id: "receipt",
      amountRial: 1000,
      recordedByUserId: "manager",
    });
    expect(await db.query.expenseDisbursement.findFirst()).toMatchObject({
      id: "outlay",
      amountRial: 1000,
      recordedByUserId: "manager",
    });
    expect(await db.query.chatMessage.findFirst()).toMatchObject({
      userId: "manager",
      body: "سابقه",
    });
    expect(await db.query.maintenanceTicket.findFirst()).toMatchObject({
      createdBy: "manager",
    });
  });
  it("keeps active identities separate and grants management through the role control", async () => {
    await resident(true);
    await expect(profile()).rejects.toThrow("حساب فعال جدا");
    expect(await db.select().from(s.user)).toHaveLength(2);
    await change("resident-member", "manager");
    const person = await db.query.user.findFirst({
      where: eq(s.user.phone, "09123456789"),
    });
    expect(person?.id).toBe("resident");
    expect((await signIn(person!.email, "Resident-test-1405!")).status).toBe(
      200,
    );
    expect(
      await db.query.membership.findFirst({
        where: eq(s.membership.userId, person!.id),
      }),
    ).toMatchObject({ role: "manager" });
    const logs = await db.select().from(s.managementEvent);
    expect(JSON.stringify(logs)).not.toContain(managerHash);
    expect(JSON.stringify(logs)).not.toContain("Manager-test-1405!");
  });
  it("does not merge someone else's building, another manager, or a different unit", async () => {
    await resident(true, "foreign");
    await expect(profile()).rejects.toThrow("حساب دیگری");
    await db
      .update(s.membership)
      .set({ buildingId: "building", unitId: "one", role: "manager" })
      .where(eq(s.membership.id, "resident-member"));
    await expect(profile()).rejects.toThrow("حساب دیگری");
    await db
      .update(s.membership)
      .set({ role: "resident" })
      .where(eq(s.membership.id, "resident-member"));
    await db
      .update(s.membership)
      .set({ unitId: "two" })
      .where(eq(s.membership.id, "manager-member"));
    await expect(profile()).rejects.toThrow("حساب دیگری");
  });
  it("rejects expired sessions but allows a signed-in Google account to save its phone", async () => {
    await db
      .update(s.session)
      .set({ expiresAt: new Date(0) })
      .where(eq(s.session.id, "manager-session"));
    await expect(profile()).rejects.toThrow("دوباره وارد");
    await db
      .update(s.session)
      .set({
        expiresAt: new Date(Date.now() + 3600000),
        createdAt: new Date(Date.now() - 3600000),
      })
      .where(eq(s.session.id, "manager-session"));
    await db.delete(s.account).where(eq(s.account.userId, "manager"));
    await expect(profile()).resolves.toBe("building");
  });
  it("replaces the own password without an old-password field and retains this login", async () => {
    await db.transaction((tx) =>
      setOwnAccountPassword(tx, "manager", "manager-session", otherHash),
    );
    expect(
      (await signIn("manager@test.local", "Resident-test-1405!")).status,
    ).toBe(200);
    expect(
      (await signIn("manager@test.local", "Manager-test-1405!")).status,
    ).toBe(401);
    expect(
      await db.query.session.findFirst({
        where: eq(s.session.id, "manager-session"),
      }),
    ).toBeDefined();
    expect(
      JSON.stringify(await db.select().from(s.managementEvent)),
    ).not.toContain(otherHash);
  });
});
