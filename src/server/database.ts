import { PGlite } from "@electric-sql/pglite";
import { Pool } from "pg";
import { readFileSync, mkdirSync } from "node:fs";

async function open() {
  if (process.env.DATABASE_URL)
    return new Pool({ connectionString: process.env.DATABASE_URL, max: 6 });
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
