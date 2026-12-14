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
  assert.equal(account.role, "client");
  assert.equal(account.hash, undefined);
  const item = itemFor("wear0");
  await post("design", { item });
  const quote = {
    company: "A",
    email: first.email,
    items: [item],
    details: "Local test",
  };
  await post("quote", { ...quote, items: [{ ...item, qty: 0 }] }, 400);
  const { id } = await post("quote", quote, 201);
  const card = (await post("card", { label: "Member" })).id;
  const points = { id: card, reason: "Reward", delta: 20 };
  await post("points", points);
  await post("points", { ...points, delta: -21 }, 409);
  await post("points", { ...points, delta: -5 });
  assert.equal((await get()).cards[0].points, 15);
  await post("order", { id, supplier: null }, 403);
  await post("logout");
  assert.equal((await get()).user, undefined);
  await post("register", { ...first, email: "two@example.invalid" });
  const second = await get();
  assert.equal(
    second.quotes.length + second.designs.length + second.cards.length,
    0,
  );
  await post("points", points, 409);
  await query('UPDATE "Account" SET role=$1 WHERE id=$2', [
    "admin",
    second.user.id,
  ]);
  await post("lead", { id, stage: "priced" });
  const supplier = (
    await post("supplier", { company: "Local", email: "local@example.invalid" })
  ).id;
  await post("product", { id: item.id, active: false, supplier });
  await post("quote", quote, 409);
  await post("order", { id, supplier });
  await post("order", { id, supplier }, 409);
  const order = (await get()).orders[0];
  await post("track", { id: order.id, stage: "production", tracking: "TEST" });
  await post("invoice", { id: order.id, cents: 200, deposit: true });
  await post("logout");
  await post("login", { email: first.email, password: first.password });
  const data = await get();
  assert.equal(data.orders[0].stage, "production");
  assert.equal(data.invoices[0].cents, 200);
  assert.equal(data.quotes[0].stage, "priced");
  assert.equal(data.clients, undefined);
});
