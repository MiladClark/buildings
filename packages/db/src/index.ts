import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import { sql } from "drizzle-orm";
import * as schema from "./schema";

export * from "./schema";
export * from "./types";
export { MIGRATIONS_DIR } from "./migrations";

export function createDb(connectionUrl?: string) {
  const url =
    connectionUrl ??
    process.env.DATABASE_URL ??
    "postgresql://vahedban:vahedban@localhost:5432/vahedban";
  if (!/^postgres(?:ql)?:\/\//.test(url)) {
    throw new Error("DATABASE_URL must be a PostgreSQL connection URL.");
  }
  const client = postgres(url, {
    max: 10,
    idle_timeout: 20,
    connect_timeout: 10,
  });
  const db = drizzle(client, { schema });
  const transact = db.transaction.bind(db);
  db.transaction = (callback, config) =>
    transact(async (tx) => {
      await tx.execute(sql`SELECT pg_advisory_xact_lock(8662301)`);
      return callback(tx);
    }, config);
  return { db, client };
}

const globalForDb = globalThis as unknown as {
  vahedbanDb?: ReturnType<typeof createDb>;
};

const singleton = globalForDb.vahedbanDb ?? createDb();
if (process.env.NODE_ENV !== "production") {
  globalForDb.vahedbanDb = singleton;
}

export const db = singleton.db;
export const sqlClient = singleton.client;
export { schema };
