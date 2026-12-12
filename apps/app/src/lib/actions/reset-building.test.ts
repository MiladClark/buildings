import { afterAll, beforeAll, beforeEach, expect, it, vi } from "vitest";
import { eq, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import * as s from "@/lib/db/schema";
import { resetKeys, type ResetOption } from "@/lib/building-reset";
import { removeChatImage } from "@/lib/chat-images";
import { invalidateBuildingCache } from "@/lib/cache/building";
import { resetBuildingData } from "./reset-building";

vi.mock("@/lib/db", async () => {
  const { PGlite } = await import("@electric-sql/pglite");
  const { drizzle } = await import("drizzle-orm/pglite");
  const schema = await import("@/lib/db/schema");
  const client = new PGlite();
  return { db: drizzle(client, { schema }), client };
});
vi.mock("@/lib/session", () => ({
  requireManager: async () => ({
    session: { user: { id: "manager" } },
    member: { buildingId: "a", id: "ma" },
  }),
}));
vi.mock("@/lib/chat-images", () => ({ removeChatImage: vi.fn() }));
vi.mock("@/lib/cache/building", () => ({ invalidateBuildingCache: vi.fn() }));

const client = (
  db as unknown as { $client: import("@electric-sql/pglite").PGlite }
).$client;
beforeAll(async () => {
  const { drizzle } = await import("drizzle-orm/pglite");
  const { migrate } = await import("drizzle-orm/pglite/migrator");
  await migrate(drizzle(client), {
    migrationsFolder: "../../packages/db/drizzle/postgresql",
  });
  await db
    .insert(s.saasPlan)
    .values({ code: "trial", name: "آزمایش" })
    .onConflictDoNothing();
});
afterAll(async () => {
  await client.close();
});

const request = (options: ResetOption[]) => ({
  buildingId: "a",
  confirmation: "حذف آزمایش",
  options,
});

beforeEach(async () => {
  vi.clearAllMocks();
  await db.execute(sql`TRUNCATE TABLE "user", building CASCADE`);
  await db.insert(s.user).values([
    { id: "manager", name: "مدیر", email: "m@test.local" },
    { id: "resident", name: "ساکن", email: "r@test.local" },
  ]);
  for (const id of ["a", "b"]) {
    const buildingId = id,
      unitId = id,
      periodId = id,
      categoryId = id;
    await db.insert(s.building).values({
      id,
      name: "آزمایش",
      openingBalanceRial: 500,
      bankAccount: "123",
      smsBalance: 10,
    });
    await db
      .insert(s.buildingSubscription)
      .values({ id, buildingId, planCode: "trial" });
    await db
      .insert(s.unit)
      .values({ id, buildingId, label: "۱", tenantName: "ساکن" });
    await db.insert(s.membership).values([
      { id: "m" + id, buildingId, role: "manager", userId: "manager", unitId },
      {
        id: "r" + id,
        buildingId,
        role: "resident",
        userId: "resident",
        unitId,
      },
    ]);
    await db.insert(s.expenseCategory).values({
      id,
      buildingId,
      name: "آب",
      slug: "water",
      allocationMethod: "per_unit",
      fixedMonthlyAmount: 200,
    });
    await db.insert(s.billingPeriod).values({
      id,
      buildingId,
      title: "دوره",
      periodType: "monthly",
      startDate: new Date(),
      endDate: new Date(),
    });
    await db.insert(s.unitInvoice).values({
      id,
      periodId,
      unitId,
      subtotalRial: 100,
      totalRial: 100,
      balanceRial: 100,
    });
    await db.insert(s.maintenanceTicket).values({
      id,
      buildingId,
      unitId,
      title: "شیر آب",
      createdBy: "resident",
    });
    const expense = {
      id,
      categoryId,
      expenseDate: new Date(),
      maintenanceTicketId: id,
      amountRial: 100,
    };
    await db.insert(s.expenseLine).values({ ...expense, periodId });
    await db.insert(s.standaloneExpense).values({
      ...expense,
      buildingId,
      linkedExpenseId: id,
      description: "آب",
    });
    await db.insert(s.expenseDisbursement).values({
      id,
      buildingId,
      standaloneExpenseId: id,
      amountRial: 100,
      payee: "آب",
      paidAt: new Date(),
      method: "cash",
    });
    await db.insert(s.payment).values({
      id,
      buildingId,
      unitId,
      periodId,
      categoryId,
      amountRial: 100,
      method: "cash",
      paidAt: new Date(),
    });
    await db.insert(s.paymentApplication).values({
      id,
      unitId,
      periodId,
      categoryId,
      paymentId: id,
      amountRial: 100,
    });
    await db.insert(s.paymentRequest).values({
      id,
      unitId,
      periodId,
      categoryId,
      amountRial: 100,
      userId: "resident",
    });
    await db.insert(s.chatMessage).values({
      id,
      buildingId,
      userId: "resident",
      imageKey: `${id}/${id}.webp`,
    });
    await db.insert(s.managementEvent).values({
      id,
      buildingId,
      entityType: "unit",
      entityId: id,
      label: "ثبت",
      action: "edit",
    });
  }
});

it("rejects incorrect confirmation, invalid scope, missing dependencies and a revoked manager", async () => {
  for (const input of [
    request([]),
    request(["units"]),
    request(["categories"]),
    request(["finance", "finance"]),
    { ...request(["finance"]), buildingId: "b" },
    { ...request(["finance"]), confirmation: "حذف" },
  ])
    expect((await resetBuildingData(input)).ok).toBe(false);
  await db
    .update(s.membership)
    .set({ role: "resident" })
    .where(eq(s.membership.id, "ma"));
  expect((await resetBuildingData(request(resetKeys))).ok).toBe(false);
  expect(await db.select().from(s.payment)).toHaveLength(2);
  expect(removeChatImage).not.toHaveBeenCalled();
  expect(invalidateBuildingCache).not.toHaveBeenCalled();
});

it("clears the selected ledger while retaining members, units, bank details and other buildings", async () => {
  expect((await resetBuildingData(request(["finance"]))).ok).toBe(true);
  for (const table of [
    s.payment,
    s.paymentApplication,
    s.paymentRequest,
    s.expenseLine,
    s.unitInvoice,
    s.standaloneExpense,
    s.expenseDisbursement,
    s.billingPeriod,
  ]) {
    expect(await db.select({ id: table.id }).from(table)).toEqual([
      { id: "b" },
    ]);
  }
  expect(
    await db.query.building.findFirst({ where: eq(s.building.id, "a") }),
  ).toMatchObject({ openingBalanceRial: 0, bankAccount: "123" });
  expect(
    await db.query.expenseCategory.findFirst({
      where: eq(s.expenseCategory.id, "a"),
    }),
  ).toMatchObject({ fixedMonthlyAmount: null });
  expect(await db.select().from(s.membership)).toHaveLength(4);
  expect(await db.select().from(s.unit)).toHaveLength(2);
  expect(await db.select().from(s.managementEvent)).toHaveLength(2);
  expect(invalidateBuildingCache).toHaveBeenCalledWith("a");
});

it("removes access and maintenance independently of units and receipts", async () => {
  expect(
    (await resetBuildingData(request(["accounts", "maintenance"]))).ok,
  ).toBe(true);
  expect(
    (await db.select().from(s.membership)).map((m) => m.id).sort(),
  ).toEqual(["ma", "mb", "rb"]);
  expect(await db.select().from(s.user)).toHaveLength(2);
  expect(await db.select().from(s.unit)).toHaveLength(2);
  expect(await db.select().from(s.payment)).toHaveLength(2);
  expect(
    await db.query.standaloneExpense.findFirst({
      where: eq(s.standaloneExpense.id, "a"),
    }),
  ).toMatchObject({ maintenanceTicketId: null });
});

it("resets all options for one building without deleting its managers or subscription", async () => {
  expect((await resetBuildingData(request(resetKeys))).ok).toBe(true);
  expect(await db.select().from(s.buildingSubscription)).toHaveLength(2);
  expect(
    await db.query.building.findFirst({ where: eq(s.building.id, "a") }),
  ).toMatchObject({ smsBalance: 10, bankAccount: null });
  expect(
    await db.query.membership.findMany({
      where: eq(s.membership.buildingId, "a"),
    }),
  ).toMatchObject([{ id: "ma", unitId: null }]);
  expect(
    await db.query.expenseCategory.findMany({
      where: eq(s.expenseCategory.buildingId, "a"),
    }),
  ).toHaveLength(6);
  for (const table of [
    s.unit,
    s.maintenanceTicket,
    s.managementEvent,
    s.chatMessage,
  ]) {
    expect(await db.select({ id: table.id }).from(table)).toEqual([
      { id: "b" },
    ]);
  }
  expect(removeChatImage).toHaveBeenCalledExactlyOnceWith("a/a.webp");
});

it("can remove personal details without touching accounts, units or the ledger", async () => {
  expect((await resetBuildingData(request(["occupants"]))).ok).toBe(true);
  expect(
    await db.query.unit.findFirst({ where: eq(s.unit.id, "a") }),
  ).toMatchObject({ tenantName: null });
  expect(
    await db.query.unit.findFirst({ where: eq(s.unit.id, "b") }),
  ).toMatchObject({ tenantName: "ساکن" });
  expect(await db.select().from(s.membership)).toHaveLength(4);
  expect(await db.select().from(s.billingPeriod)).toHaveLength(2);
});

it("does not delete a file belonging to another building even if its key was stored here", async () => {
  await db
    .update(s.chatMessage)
    .set({ imageKey: "b/b.webp" })
    .where(eq(s.chatMessage.id, "a"));
  const result = await resetBuildingData(request(["chat"]));
  expect(result.ok).toBe(true);
  expect(result.message).toContain("کامل نشد");
  expect(removeChatImage).not.toHaveBeenCalled();
});

it("rolls back earlier writes if a later deletion fails", async () => {
  await db.execute(
    sql`CREATE TABLE blocker (id text REFERENCES chat_message(id))`,
  );
  await db.execute(sql`INSERT INTO blocker VALUES ('a')`);
  await expect(resetBuildingData(request(resetKeys))).rejects.toThrow();
  expect(await db.select().from(s.payment)).toHaveLength(2);
  expect(await db.select().from(s.membership)).toHaveLength(4);
  expect(removeChatImage).not.toHaveBeenCalled();
});
