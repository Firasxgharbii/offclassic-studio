import sharp from "sharp";
import { createJiti } from "jiti";
import { NextRequest } from "next/server.js";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
delete process.env.DATABASE_URL;
process.env.STUDIO_LOCAL = "1";
process.env.STUDIO_TEST = "1";
const origin = (process.env.STUDIO_ORIGIN = "http://localhost:3000");
const jiti = createJiti(import.meta.url, {
  alias: { "@": process.cwd() + "/src" },
  moduleCache: true,
  fsCache: false,
});
const { GET, POST } = await jiti.import("../src/app/api/studio/route.ts");
const { query } = await jiti.import("../src/server/database.ts");
const { itemFor } = await jiti.import("../src/catalog.ts");
let cookie = "";
function request(data, source = origin) {
  return new NextRequest(origin + "/api/studio", {
    method: data ? "POST" : "GET",
    headers: { cookie, origin: source, "content-type": "application/json" },
    body: JSON.stringify(data),
  });
}
async function post(action, fields = {}, status = 200) {
  const res = await POST(request({ action, ...fields }));
  assert.equal(res.status, status, action);
  if (res.cookies.has("studio"))
    cookie = "studio=" + res.cookies.get("studio").value;
  return res.json();
}
async function get() {
  return (await GET(request())).json();
}
test("accounts, authentication, isolation, quotes, CRM, loyalty and invoices", async () => {
  const first = {
    email: "one@example.invalid",
    company: "A",
    password: randomUUID(),
  };
  assert.equal(
    (await POST(request({ action: "logout" }, "https://example.invalid")))
      .status,
    403,
  );
  await post("register", { ...first, role: "admin" }, 400);
  await post("profile", { company: "B", phone: "" }, 401);
  await post("register", first);
  const account = (await get()).user;
  const overview = await GET(
    new NextRequest(origin + "/api/studio?loyalty=&days=30", {
      headers: { cookie },
    }),
  );
  assert.equal(overview.status, 200);
  assert.equal(Number((await overview.json()).metrics.active), 0);
  assert.equal(account.role, "client");
  const revision = {
    owner: account.id,
    requestId: randomUUID(),
    document: { version: 1, bg: "#ffffff", program: "points", layers: [] },
  };
  await post("loyalty", revision);
  await post("loyalty", revision, 409);
  await post("loyalty", { ...revision, document: {} }, 400);
  assert.equal(account.hash, undefined);
  const item = itemFor("wear0");
  const png = await sharp({
    create: { width: 160, height: 40, channels: 4, background: "#fff" },
  })
    .png()
    .toBuffer();
  item.logo = "data:image/png;base64," + png.toString("base64");
  await post("design", { item });
  assert.ok(
    (await get()).designs[0].item.logo.startsWith("data:image/png;base64,"),
  );
  const quote = {
    company: "A",
    email: first.email,
    items: [item],
    details: "Local test",
    consent: true,
  };
  await post("quote", { ...quote, items: [{ ...item, qty: 0 }] }, 400);
  await post("quote", { ...quote, consent: false }, 400);
  await post(
    "design",
    { item: { ...item, logo: "data:image/png;base64,iVBORw0KGgoAAAAA" } },
    400,
  );
  const { id } = await post("quote", quote, 201);
  const subscription = await post("subscription", { plan: "Monthly" });
  await post("review", subscription, 403);
  const card = (await post("card", { label: "Member" })).id;
  const points = { id: card, reason: "Reward", delta: 20 };
  const credit = { ...points, requestId: randomUUID() };
  await post("points", credit);
  await post("points", credit, 409);
  await post("points", { ...points, delta: -21 }, 409);
  await post("points", { ...points, delta: -5 });
  assert.equal((await get()).cards[0].points, 15);
  const report = await (
    await GET(
      new NextRequest(origin + "/api/studio?loyalty=&days=7", {
        headers: { cookie },
      }),
    )
  ).json();
  assert.deepEqual(
    ["active", "repeat", "credited", "debits"].map((k) =>
      Number(report.metrics[k]),
    ),
    [1, 1, 20, 1],
  );
  assert.equal(Number(report.trend[0].amount), 1);
  await post("order", { id, supplier: null }, 403);
  await post("logout");
  assert.equal((await get()).user, undefined);
  await post("register", { ...first, email: "two@example.invalid" });
  const second = await get();
  const other = { ...revision, requestId: randomUUID() };
  assert.equal(
    (
      await GET(
        new NextRequest(origin + "/api/studio?loyalty=" + account.id, {
          headers: { cookie },
        }),
      )
    ).status,
    403,
  );
  await post("loyalty", other, 403);
  await query('INSERT INTO "LoyaltyMember" VALUES ($1,$2,$3)', [
    account.id,
    second.user.id,
    "employee",
  ]);
  await post("loyalty", other, 403);
  await query('UPDATE "LoyaltyMember" SET role=$1 WHERE actor=$2', [
    "manager",
    second.user.id,
  ]);
  await post("loyalty", other);

  assert.equal(
    second.quotes.length + second.designs.length + second.cards.length,
    0,
  );
  await post("points", points, 409);
  assert.deepEqual(second.subscriptions, []);
  await post("withdraw", subscription, 409);
  await post("revoke", { id: card }, 409);
  await query('UPDATE "Account" SET role=$1 WHERE id=$2', [
    "admin",
    second.user.id,
  ]);
  await post("lead", { id, stage: "priced" }, 400);
  await post("offer", { id, cents: 500, revision: 0 });
  await post("offer", { id, cents: 600, revision: 1 });
  const decision = { id, accept: true, revision: 2 };
  await post("decide", decision, 409);
  await post("order", { id, supplier: null }, 409);
  await post("review", subscription);
  const adminCookie = cookie;
  await post("login", { email: first.email, password: first.password });
  await post("decide", { ...decision, revision: 1 }, 409);
  await post("decide", decision);
  await post("decide", decision, 409);
  await post("revoke", { id: card });
  await post("points", points, 409);
  await post("logout");
  cookie = adminCookie;
  await post("offer", { id, cents: 700, revision: 2 }, 409);
  const supplier = (
    await post("supplier", { company: "Local", email: "local@example.invalid" })
  ).id;
  await post("product", { id: item.id, active: false, supplier, unit: 60 });
  await post("quote", quote, 409);
  await post("order", { id, supplier });
  await post("order", { id, supplier }, 409);
  const order = (await get()).orders[0];
  await post("track", { id: order.id, stage: "delivered", tracking: "" }, 409);
  await post("track", { id: order.id, stage: "production", tracking: "TEST" });
  await post("invoice", { id: order.id, cents: 200, deposit: true });
  await post("invoice", { id: order.id, cents: 401, deposit: false }, 409);
  await post("logout");
  await post("login", { email: first.email, password: first.password });
  const data = await get();
  assert.equal(data.subscriptions[0].status, "reviewed");
  await post("withdraw", subscription);
  assert.equal(data.orders[0].stage, "production");
  assert.equal(data.invoices[0].cents, 200);
  assert.equal(data.quotes[0].stage, "accepted");
  assert.equal(data.quotes[0].history.length, 4);
  assert.equal(data.cards[0].revoked, true);
  assert.equal(data.catalog[0].unit, 60);
  assert.equal(data.clients, undefined);
});
