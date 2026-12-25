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
test("publication, enrollment, concurrent credits, redemption, consent, permissions", async () => {
  const register = async () => {
    await post("register", {
      email: id() + "@example.invalid",
      company: "QA",
      password: id(),
    });
    return (await get()).user.id;
  };
  const owner = await register(),
    merchant = cookie;
  await post("loyalty", {
    owner,
    requestId: id(),
    document: { version: 1, bg: "#ffffff", program: "points", layers: [] },
  });
  const rules = {
    unit: "stamps",
    rate: 5,
    threshold: 2,
    days: 30,
    vip: 5,
    reward: "QA",
    birthday: "",
    referral: "",
  };
  await op({ op: "publish", owner, rules, branch: "A" });
  const desk = await op({ op: "desk", owner });
  const publicId = desk.program.id,
    branch = desk.branches[0].id;
  cookie = "";
  const { card } = await op({
    op: "join",
    publicId,
    label: "QA",
    consent: false,
    birthday: "",
  });
  const customer = cookie;
  const sale = { op: "earn", request: id(), owner, card, branch, amount: 2 };
  await op(sale, 401);
  cookie = merchant;
  await op({ ...sale, amount: -1 }, 400);
  await op({ ...sale, branch: id() }, 403);
  const statuses = async (data) =>
    assert.deepEqual(
      (
        await Promise.all([
          POST(request(data)),
          POST(request({ ...data, request: id() })),
        ])
      )
        .map((r) => r.status)
        .sort(),
      [200, 409],
    );
  await statuses(sale);
  cookie = customer;
  const view = { op: "view", publicId },
    v = await op(view);
  assert.equal(v.member.stamps, 2);
  assert.equal(v.benefits.length, 1);
  cookie = merchant;
  const redemption = {
    op: "redeem",
    owner,
    card,
    branch,
    request: id(),
    benefit: v.benefits[0].id,
  };
  await statuses(redemption);
  const offer = {
    op: "campaign",
    owner,
    request: id(),
    segment: "all",
    message: "QA",
    days: 3,
  };
  assert.equal((await op(offer)).count, 0);
  cookie = customer;
  await op({ op: "consent", publicId, consent: true });
  cookie = merchant;
  assert.equal((await op({ ...offer, request: id() })).count, 1);
  const { code } = await op({ op: "invite", role: "cashier", owner });
  const employee = await register();
  await op({ op: "desk", owner }, 403);
  await op({ op: "lookup", owner, card }, 403);
  await op({ ...redemption, request: id() }, 403);
  await op({ op: "lookup", owner: employee, card }, 409);

  await op({ op: "accept", code });
  await op({ op: "accept", code }, 403);
  await op({ op: "lookup", owner, card });
  await op({ op: "branch", name: "B", owner }, 403);
  await op({ op: "central" }, 403);
  const removedCookie = cookie;

  cookie = merchant;
  await op({ op: "remove", owner, actor: employee });
  cookie = removedCookie;
  await op({ op: "lookup", owner, card }, 403);
  await op({ ...sale, request: id() }, 403);
  cookie = merchant;
  await post("revoke", { id: card });
  await op({ op: "lookup", owner, card }, 404);

  cookie = customer;
  assert.equal((await op(view)).member, undefined);
});
test("Stripe sandbox signature, duplicate delivery and live event rejection", async () => {
  const { POST: billing } = await jiti.import(
    "../src/app/api/billing/route.ts",
  );
  const { testGateway } = await jiti.import("../src/server/stripe.ts");
  const { query } = await jiti.import("../src/server/database.ts");
  process.env.STRIPE_SECRET_KEY = "sk_test_" + id();
  const secret = (process.env.STRIPE_TEST_WEBHOOK = id());
  const event = {
    id: id(),
    type: "invoice.paid",
    created: 1750000000,
    data: { object: { id: id(), amount_paid: 200 } },
  };
  const send = (livemode, valid = true) => {
    const payload = JSON.stringify({ ...event, livemode });
    const header = testGateway().webhooks.generateTestHeaderString({
      payload,
      secret: valid ? secret : id(),
    });
    return billing(
      new NextRequest(origin + "/api/billing", {
        method: "POST",
        headers: { "stripe-signature": header },
        body: payload,
      }),
    );
  };
  assert.equal((await send(false, false)).status, 400);
  assert.equal((await send(true)).status, 403);
  assert.equal((await send(false)).status, 200);
  assert.equal((await send(false)).status, 200);
  assert.equal(
    (await query('SELECT id FROM "BillingEvent" WHERE id=$1', [event.id]))
      .length,
    1,
  );
});
for (const unit of ["points", "cashback"])
  test(
    unit + " ledger, birthday, referrals, balance limits and restoration",
    async () => {
      cookie = "";
      await post("register", {
        email: id() + "@example.invalid",
        company: "QA",
        password: id(),
      });
      const owner = (await get()).user.id,
        merchant = cookie;
      const saved = { version: 1, bg: "#ffffff", program: unit, layers: [] };
      const revision = id();
      await post("loyalty", { owner, requestId: revision, document: saved });
      const restore = await GET(
        new NextRequest(
          origin + "/api/studio?loyalty=" + owner + "&revision=" + revision,
          { headers: { cookie } },
        ),
      );
      assert.deepEqual((await restore.json()).document, saved);
      const rules = {
        unit,
        threshold: 50,
        rate: 5,
        days: 10,
        reward: "QA",
        vip: 40,
        birthday: "Birthday",
        referral: "Referral",
      };
      await op({ op: "publish", owner, rules, branch: "HQ" });
      const info = await op({ op: "desk", owner }),
        publicId = info.program.id,
        branch = info.branches[0].id;
      cookie = "";
      const join = {
        op: "join",
        publicId,
        label: "QA",
        birthday: new Date().toISOString().slice(5, 10),
        consent: false,
      };
      const sponsor = await op(join),
        sponsorCookie = cookie;
      const view = { op: "view", publicId };
      assert.equal((await op(view)).benefits.length, 1);
      assert.equal((await op(view)).benefits.length, 1);
      cookie = "";
      const { card } = await op({
        ...join,
        birthday: "",
        referrer: sponsor.card,
      });
      const browser = cookie;
      cookie = merchant;
      const credit = {
        op: "earn",
        owner,
        branch,
        card,
        amount: unit === "points" ? 50 : 1000,
        request: id(),
      };
      await op(credit);
      await post("points", { id: card, reason: "QA", delta: 1 }, 409);
      const spend = { ...credit, request: id(), op: "spend", amount: 51 };
      await op(spend, 409);
      if (unit === "cashback") {
        await op({ ...spend, amount: 20 });
        await op({ ...spend, amount: 20 }, 409);
      }
      cookie = browser;
      const dashboard = await op(view);
      assert.equal(dashboard.member.points, unit === "points" ? 50 : 30);
      assert.equal(dashboard.member.lifetime, 50);
      assert.equal(dashboard.benefits.length, 1);
      cookie = sponsorCookie;
      assert.equal((await op(view)).benefits.length, 2);
    },
  );
