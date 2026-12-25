import { query } from "../src/server/database.ts";
import { draft, testGateway } from "../src/server/stripe.ts";
import assert from "node:assert/strict";
import test from "node:test";
delete process.env.DATABASE_URL;
delete process.env.STRIPE_SECRET_KEY;
process.env.STUDIO_LOCAL = "1";
process.env.STUDIO_TEST = "1";
test("Embedded PostgreSQL migration, constraints and isolation", async () => {
  assert.deepEqual(await query('SELECT id FROM "Account"'), []);
  await assert.rejects(
    query('INSERT INTO "Session" VALUES ($1,$2,now())', ["s", "missing"]),
  );
});
test("Stripe disabled without sandbox credentials", () => {
  assert.throws(testGateway);
  assert.throws(() => draft({ cents: -1 }));
  assert.equal(
    draft({ id: "demo", cents: 100, deposit: true }).metadata.kind,
    "deposit",
  );
});

test("Upgrade keeps previous requests and accounts for existing drafts", async () => {
  const { PGlite } = await import("@electric-sql/pglite");
  const { readFileSync } = await import("node:fs");
  const db = new PGlite("memory://");
  try {
    const migrate = (name) =>
      db.exec(
        readFileSync("prisma/migrations/" + name + "/migration.sql", "utf8"),
      );
    await migrate("001_studio");
    await db.exec(`
      INSERT INTO "Quote"(id,company,email,details,items) VALUES ('q','A','test@example.invalid','test','[]');
      INSERT INTO "Purchase"(id,quote) VALUES ('p','q');
      INSERT INTO "Invoice"(id,purchase,cents,deposit) VALUES ('i','p',150,true);
    `);
    await migrate("002_workflow");
    assert.deepEqual(
      (
        await db.query(
          'SELECT drafted::integer,revision,consent FROM "Purchase" p JOIN "Quote" q ON p.quote=q.id',
        )
      ).rows,
      [{ drafted: 150, revision: 0, consent: null }],
    );
  } finally {
    await db.close();
  }
});
