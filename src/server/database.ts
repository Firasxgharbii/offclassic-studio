import { PGlite } from "@electric-sql/pglite";
import { Pool } from "pg";
import { readFileSync, mkdirSync } from "node:fs";

async function open() {
  if (process.env.DATABASE_URL) {
    const max = Number(process.env.DB_POOL_MAX ?? 6);
    if (!Number.isInteger(max) || max < 1 || max > 50)
      throw Error("Invalid DB_POOL_MAX");
    const db = new Pool({
      connectionString: process.env.DATABASE_URL,
      max,
      connectionTimeoutMillis: 5000,
      idleTimeoutMillis: 30000,
      statement_timeout: 15000,
      idle_in_transaction_session_timeout: 15000,
    });
    db.on("error", () =>
      console.error(JSON.stringify({ event: "postgres_idle_client_error" })),
    );
    return db;
  }
  if (process.env.STUDIO_LOCAL !== "1")
    throw Error("Missing database configuration");
  mkdirSync(".local", { recursive: true, mode: 0o700 });
  const db = new PGlite(
    process.env.STUDIO_TEST === "1" ? "memory://" : ".local/studio",
  );
  const result = await db.query<{ existing: string | null }>(
    "SELECT to_regclass('public.\"Account\"') AS existing",
  );
  if (!result.rows[0].existing) {
    await db.exec(
      readFileSync("prisma/migrations/001_studio/migration.sql", "utf8"),
    );
  }
  const workflow = await db.query<{ existing: string | null }>(
    "SELECT to_regclass('public.\"History\"') AS existing",
  );
  if (!workflow.rows[0].existing)
    await db.exec(
      readFileSync("prisma/migrations/002_workflow/migration.sql", "utf8"),
    );
  const loyalty = await db.query(
    "SELECT 1 FROM information_schema.tables WHERE table_schema='public' AND table_name='LoyaltyRevision'",
  );
  if (!loyalty.rows.length)
    await db.exec(
      readFileSync("prisma/migrations/003_loyalty/migration.sql", "utf8"),
    );
  if (
    !(
      await db.query(
        "SELECT 1 FROM information_schema.columns WHERE table_name='Card' AND column_name='issued'",
      )
    ).rows.length
  )
    await db.exec(
      readFileSync("prisma/migrations/004_metrics/migration.sql", "utf8"),
    );
  if (
    !(
      await db.query(
        "SELECT 1 FROM information_schema.tables WHERE table_name='Club'",
      )
    ).rows.length
  )
    await db.exec(
      readFileSync("prisma/migrations/005_club/migration.sql", "utf8"),
    );
  if (
    !(
      await db.query(
        "SELECT 1 FROM information_schema.tables WHERE table_name='PassDevice'",
      )
    ).rows.length
  )
    await db.exec(
      readFileSync("prisma/migrations/006_wallet/migration.sql", "utf8"),
    );
  if (
    !(
      await db.query(
        "SELECT 1 FROM information_schema.tables WHERE table_schema='public' AND table_name='Tier'",
      )
    ).rows.length
  )
    await db.exec(
      readFileSync("prisma/migrations/007_operations/migration.sql", "utf8"),
    );
  return db;
}
const state = globalThis as typeof globalThis & {
  studio?: ReturnType<typeof open>;
};
export async function query<T extends object = Record<string, unknown>>(
  sql: string,
  params: unknown[] = [],
) {
  const db = await (state.studio ??= open());
  if (db instanceof Pool) return (await db.query<T>(sql, params)).rows;
  return (await db.query<T>(sql, params)).rows;
}

export type Run = <T extends object = Record<string, unknown>>(
  sql: string,
  params?: unknown[],
) => Promise<T[]>;
export async function atomic<T>(fn: (run: Run) => Promise<T>) {
  const db = await (state.studio ??= open());
  if (!(db instanceof Pool))
    return db.transaction((tx) =>
      fn(
        async (sql, params = []) => (await tx.query(sql, params)).rows as never,
      ),
    );
  const c = await db.connect();
  try {
    await c.query("BEGIN");
    const result = await fn(
      async (sql, params = []) => (await c.query(sql, params)).rows,
    );
    await c.query("COMMIT");
    return result;
  } catch (err) {
    await c.query("ROLLBACK");
    throw err;
  } finally {
    c.release();
  }
}
