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
