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
const id = randomUUID;
async function op(data, status = 200) {
  const res = await POST(request(data));
  assert.equal(res.status, status, data.op);
  if (res.cookies.getAll().length)
    cookie = res.cookies
      .getAll()
      .map((c) => c.name + "=" + c.value)
      .join("; ");
  return res.json();
}
const { query } = await jiti.import("../src/server/database.ts");
const { processJob } = await jiti.import("../src/server/jobs.ts");
const { POST: billing } = await jiti.import("../src/app/api/billing/route.ts");
const { testGateway } = await jiti.import("../src/server/stripe.ts");
async function register() {
  await post("register", {
    email: id() + "@example.invalid",
    company: "QA",
    password: id(),
  });
  return (await get()).user.id;
}
test("scoped administration, capacity rollback, delivery retry, subscription ordering", async () => {
  const admin = await register(),
    root = cookie;
  const list = { control: "list", view: "businesses", page: 0 };
  await op(list, 403);
  await query('UPDATE "Account" SET role=$2 WHERE id=$1', [admin, "admin"]);
  const owner = await register(),
    member = cookie;
  await op(list, 403);
  await post("loyalty", {
    owner,
    requestId: id(),
    document: { version: 1, bg: "#ffffff", program: "points", layers: [] },
  });
  cookie = root;
  assert.equal(
    (await POST(request(list, "http://example.invalid"))).status,
    403,
  );
  assert.equal((await op(list)).rows.length, 1);
  const tier = "QA",
    config = {
      monthly: 100,
      annual: 1000,
      currency: "CAD",
      trial: 5,
      limits: { clients: 1, cards: 2, branches: 1, staff: 0, campaigns: 0 },
    };
  await op({ control: "tier", tier, config });
  await op({ control: "assign", owner, tier, trial: 5 });
  await op({ control: "policy", name: "requirePlan", value: true });
  cookie = member;
  await op({
    op: "publish",
    owner,
    branch: "B",
    rules: {
      unit: "points",
      rate: 5,
      threshold: 1,
      days: 30,
      vip: 1,
      reward: "QA",
      birthday: "",
      referral: "",
    },
  });
  await op({ op: "branch", owner, name: "Extra" }, 402);
  const desk = await op({ op: "desk", owner });
  const join = {
    op: "join",
    publicId: desk.program.id,
    label: "QA",
    birthday: "",
    consent: true,
  };
  cookie = "";
  const { card } = await op(join);
  cookie = "";
  await op(join, 402);
  cookie = member;
  assert.equal((await get()).cards.length, 1);
  await post("card", { label: "L" });
  await post("card", { label: "Overflow" }, 402);
  await op(
    {
      op: "campaign",
      owner,
      request: id(),
      segment: "all",
      message: "QA",
      days: 5,
    },
    402,
  );
  assert.equal((await query('SELECT * FROM "Benefit"')).length, 0);
  const { code } = await op({ op: "invite", owner, role: "manager" });
  cookie = root;
  await op({ op: "accept", code }, 402);
  await query('INSERT INTO "WalletTarget" VALUES($1,$2)', [card, "google"]);
  cookie = member;
  await op({
    op: "earn",
    amount: 1,
    branch: desk.branches[0].id,
    owner,
    card,
    request: id(),
  });
  const jobs = () => query('SELECT * FROM "WalletJob"');
  assert.equal((await jobs()).length, 1);
  await processJob(async () => {
    throw Error("offline");
  });
  assert.equal((await jobs())[0].attempt, 1);
  assert.equal(await processJob(async () => {}), false);
  await query('UPDATE "WalletJob" SET due=now()');
  await processJob(async () => {
    await query('UPDATE "Card" SET label=$1 WHERE id=$2', ["QA2", card]);
  });
  assert.equal((await jobs()).length, 1);
  await processJob(async () => {});
  assert.equal((await jobs()).length, 0);
  process.env.STRIPE_SECRET_KEY = "sk_test_" + id();
  const secret = (process.env.STRIPE_TEST_WEBHOOK = id());
  async function stripe(type, created, status) {
    const payload = JSON.stringify({
      id: id(),
      type,
      created,
      livemode: false,
      data: {
        object: {
          id: type.startsWith("invoice") ? "in_QA" : "sub_QA",
          customer: "cus_QA",
          subscription: "sub_QA",
          currency: "cad",
          amount_paid: 100,
          status,
          metadata: { owner, tier },
        },
      },
    });
    const signature = testGateway().webhooks.generateTestHeaderString({
      payload,
      secret,
    });
    assert.equal(
      (
        await billing(
          new NextRequest(origin + "/api/billing", {
            method: "POST",
            headers: { "stripe-signature": signature },
            body: payload,
          }),
        )
      ).status,
      200,
    );
  }
  const state = async () =>
    (await query('SELECT state FROM "Contract" WHERE owner=$1', [owner]))[0]
      .state;
  await stripe("customer.subscription.created", 10, "active");
  assert.equal(await state(), "active");
  await stripe("invoice.payment_failed", 11, "open");
  assert.equal(await state(), "past_due");
  await stripe("invoice.paid", 12, "paid");
  assert.equal(await state(), "active");
  await stripe("customer.subscription.deleted", 13, "canceled");
  await stripe("invoice.paid", 14, "paid");
  assert.equal(await state(), "canceled");
  cookie = root;
  assert.equal((await op(list)).revenue[0].amount.toString(), "100");
  await op({ control: "sessions", owner });
  cookie = member;
  await op({ op: "desk", owner }, 401);
});
test("origin, session expiry, strict image format and throttling", async () => {
  cookie = "";
  const { templates } = await jiti.import("../src/lib/loyalty/model.ts");
  const owner = await register();
  const item = templates(true)[0];
  const image = {
    ...item.layers[0],
    kind: "image",
    src: "https://example.invalid/asset.png",
  };
  for (const src of [image.src, "data:image/png;base64,iVBORw0KGgoAAA=="]) {
    await post(
      "loyalty",
      {
        owner,
        document: { ...item, layers: [{ ...image, src }] },
        requestId: id(),
      },
      400,
    );
  }
  const label = "<b>QA</b> ' &";
  await post("profile", { company: label, phone: "" });
  assert.equal((await get()).user.company, label);
  await query(
    "UPDATE \"Session\" SET expires=now()-interval '1 day' WHERE owner=$1",
    [owner],
  );
  await op({ op: "desk", owner }, 401);
  const invalid = { op: "view", publicId: "invalid" };
  let blocked = false;
  for (let i = 0; i < 185; i++) {
    if ((await POST(request(invalid))).status === 429) {
      blocked = true;
      break;
    }
  }
  assert.ok(blocked);
});

test("offline diagnostic rejects live mode and never echoes paths or values", async () => {
  const { diagnose } = await import("./diagnose.mjs");
  const marker = id();
  const checks = diagnose({
    STUDIO_ORIGIN: "https://example.invalid",
    STRIPE_SECRET_KEY: "sk_live_" + marker,
    GOOGLE_KEY_FILE: "/invalid/" + marker,
    APPLE_KEY: marker,
  });
  assert.equal(checks.find((c) => c.code === "SANDBOX_KEY").ok, false);
  assert.equal(checks.find((c) => c.code === "HTTPS_ORIGIN").ok, true);
  assert.equal(JSON.stringify(checks).includes(marker), false);
});
