import { z } from "zod";
import { randomUUID, randomBytes, scrypt } from "node:crypto";
import { atomic } from "./database";
import { NextResponse } from "next/server";
import { names } from "@/lib/loyalty/model";
const id = z.uuid(),
  count = z.int().min(0).max(100000000),
  tier = z.string().trim().min(1).max(60);
export const plan = z.strictObject({
  monthly: count,
  annual: count,
  currency: z
    .string()
    .regex(/^[a-zA-Z]{3}$/)
    .toLowerCase(),
  trial: z.int().min(0).max(730),
  limits: z.strictObject({
    clients: count,
    cards: count,
    branches: count,
    staff: count,
    campaigns: count,
  }),
});
const views = {
  businesses: `SELECT a.id,a.company,h.owner IS NOT NULL suspended,t.tier,t.state,t.until_at,(SELECT count(*) FROM "Card" WHERE owner=a.id) cards FROM "Account" a LEFT JOIN "ClubHold" h ON h.owner=a.id LEFT JOIN "Contract" t ON t.owner=a.id WHERE a.role='client' ORDER BY a.company,a.id`,
  branches: `SELECT b.id,b.name,a.company,b.owner,(SELECT count(*) FROM "ClubLog" WHERE owner=b.owner AND branch=b.id) operations FROM "Branch" b JOIN "Account" a ON a.id=b.owner ORDER BY a.company,b.id`,
  people: `SELECT a.id,a.company,a.email,a.role,(SELECT count(*) FROM "Session" WHERE owner=a.id AND expires>now()) sessions FROM "Account" a ORDER BY a.created DESC,a.id`,
  cards: `SELECT c.id,c.owner,a.company,c.points,c.revoked,c.issued FROM "Card" c JOIN "Account" a ON a.id=c.owner ORDER BY c.issued DESC,c.id`,
  contracts: `SELECT a.company,t.owner,t.tier,t.state,t.until_at,t.subscription FROM "Contract" t JOIN "Account" a ON a.id=t.owner ORDER BY a.company,t.owner`,
  issues: 'SELECT * FROM "Incident" ORDER BY closed,created DESC,id',
  log: 'SELECT id,created,owner,actor,action,branch,detail FROM "ClubLog" ORDER BY created DESC,id',
  queue:
    'SELECT card,provider,attempt,error,due FROM "WalletJob" ORDER BY attempt DESC,due,card,provider',
};
const schema = z.discriminatedUnion("control", [
  z.strictObject({ control: z.literal("manageBusiness"), owner: id }),
  z.strictObject({ control: z.literal("createBusiness"), company: z.string().trim().min(2).max(80), email: z.email().trim().toLowerCase().max(254), password: z.string().min(12).max(128) }),
  z.strictObject({
    control: z.literal("list"),
    view: z.enum(
      Object.keys(views) as [keyof typeof views, ...(keyof typeof views)[]],
    ),
    page: z.int().min(0).max(100000),
  }),
  z.strictObject({ control: z.literal("tier"), tier, config: plan }),
  z.strictObject({
    control: z.literal("assign"),
    owner: id,
    tier,
    trial: z.int().min(0).max(730),
  }),
  z.strictObject({
    control: z.literal("incident"),
    summary: z.string().trim().min(1).max(300),
  }),
  z.strictObject({ control: z.literal("resolve"), id }),
  z.strictObject({ control: z.literal("sessions"), owner: id }),
  z.strictObject({ control: z.literal("revoke"), owner: id, card: id }),
  z.strictObject({
    control: z.literal("rename"),
    owner: id,
    id,
    name: z.string().trim().min(1).max(90),
  }),
  z.strictObject({
    control: z.literal("retry"),
    card: id,
    provider: z.enum(["apple", "google"]),
  }),
  z.strictObject({
    control: z.literal("policy"),
    name: z.enum(["requirePlan", "pauseCampaigns"]),
    value: z.boolean(),
  }),
  z.strictObject({
    control: z.literal("template"),
    name: z.string().refine((x) => names.includes(x)),
    value: z.boolean(),
  }),
]);
const json = (data: object, status = 200) =>
  NextResponse.json(data, {
    status,
    headers: { "Cache-Control": "private,no-store" },
  });
export async function control(
  input: unknown,
  user?: { id: string; role: string },
) {
  if (user?.role !== "admin") return json({}, 403);
  const parsed = schema.safeParse(input);
  if (!parsed.success) return json({}, 400);
  const d = parsed.data;
  try {
    if (d.control === "createBusiness") {
      const owner = randomUUID();
      const salt = randomBytes(16).toString("hex");
      const key = await new Promise<Buffer>((resolve, reject) => scrypt(d.password, salt, 64, { N: 32768, r: 8, p: 3, maxmem: 67108864 }, (err, key) => err ? reject(err) : resolve(key)));
      return await atomic(async (run) => {
        const rows = await run(`INSERT INTO "Account"(id,email,company,hash,role) VALUES($1,$2,$3,$4,'client') ON CONFLICT(email) DO NOTHING RETURNING id`, [owner,d.email,d.company,salt+":"+key.toString("hex")]);
        if (!rows.length) return json({},409);
        await run('INSERT INTO "ClubLog"(id,owner,actor,action,detail) VALUES($1,$2,$3,$4,$5)', [randomUUID(),owner,user.id,"admin.createBusiness",JSON.stringify({company:d.company})]);
        return json({ok:true,owner});
      });
    }
    return await atomic(async (run) => {
      if (d.control === "list") {
        const rows = await run(views[d.view] + " LIMIT 26 OFFSET $1", [
          25 * d.page,
        ]);
        const env = process.env;
        const [metrics] = await run(
          `SELECT (SELECT count(*) FROM "Account" WHERE role='client') businesses,(SELECT count(*) FROM "Card" WHERE NOT revoked) cards,(SELECT count(*) FROM "WalletJob" WHERE attempt>=8) failures,(SELECT count(*) FROM "Incident" WHERE NOT closed) incidents`,
        );
        const revenue = await run(
          `SELECT currency,sum(paid) amount FROM (SELECT DISTINCT ON(resource) details->>'currency' currency,(details->>'paid')::bigint paid FROM "BillingEvent" WHERE kind='invoice.paid' AND details ? 'currency' ORDER BY resource,created DESC) invoices GROUP BY currency`,
        );
        return json({
          rows: rows.slice(0, 25),
          more: rows.length > 25,
          metrics,
          revenue,
          plans: await run('SELECT * FROM "Tier" ORDER BY id'),
          settings: Object.fromEntries(
            (await run('SELECT * FROM "Control"')).map((r) => [r.id, r.value]),
          ),
          diagnostics: {
            Apple: !!(
              env.APPLE_PASS_ID &&
              env.APPLE_TEAM_ID &&
              env.APPLE_CERT &&
              env.APPLE_WWDR &&
              env.APPLE_KEY &&
              env.APPLE_PASS_SECRET &&
              env.APPLE_PASS_SECRET.length >= 32 &&
              env.STUDIO_ORIGIN?.startsWith("https://")
            ),
            Google: !!(
              env.GOOGLE_ISSUER_ID &&
              env.GOOGLE_KEY_FILE &&
              env.GOOGLE_SERVICE_EMAIL &&
              env.STUDIO_ORIGIN?.startsWith("https://")
            ),
            Stripe: !!(
              env.STRIPE_SECRET_KEY?.startsWith("sk_test_") &&
              env.STRIPE_TEST_WEBHOOK &&
              env.STUDIO_ORIGIN
            ),
          },
        });
      }
      if (d.control === "manageBusiness") {
        const eligible = await run(`SELECT id FROM "Account" WHERE id=$1 AND role='client' AND NOT EXISTS (SELECT 1 FROM "ClubHold" WHERE owner=$1)`, [d.owner]);
        if (!eligible.length) return json({}, 403);
        const existing = await run<{role:string}>(`SELECT role FROM "LoyaltyMember" WHERE owner=$1 AND actor=$2`, [d.owner,user.id]);
        if (existing.length && existing[0].role !== "manager") return json({},409);
        await run(`INSERT INTO "LoyaltyMember"(owner,actor,role) VALUES($1,$2,'manager') ON CONFLICT(owner,actor) DO NOTHING`, [d.owner,user.id]);
        await run(`INSERT INTO "ClubAccess"(owner,actor,role) VALUES($1,$2,'admin') ON CONFLICT(owner,actor) DO NOTHING`, [d.owner,user.id]);
        await run('INSERT INTO "ClubLog"(id,owner,actor,action,detail) VALUES($1,$2,$3,$4,$5)', [randomUUID(),d.owner,user.id,"admin.manageBusiness",JSON.stringify({role:"manager"})]);
        return json({ok:true});
      }
      let rows;
      switch (d.control) {
        case "tier":
          rows = await run(
            'INSERT INTO "Tier" VALUES($1,$2) ON CONFLICT(id) DO UPDATE SET config=excluded.config RETURNING id',
            [d.tier, JSON.stringify(d.config)],
          );
          break;
        case "assign":
          rows = await run(
            `INSERT INTO "Contract"(owner,tier,state,until_at) SELECT id,$2,CASE WHEN $3::int>0 THEN 'trialing' ELSE 'active' END,CASE WHEN $3::int>0 THEN now()+$3::int*interval '1 day' END FROM "Account" WHERE id=$1 AND role='client' ON CONFLICT(owner) DO UPDATE SET tier=excluded.tier,state=excluded.state,until_at=excluded.until_at WHERE "Contract".subscription IS NULL RETURNING owner`,
            [d.owner, d.tier, d.trial],
          );
          break;
        case "sessions":
          rows = await run(
            'DELETE FROM "Session" WHERE owner=$1 RETURNING owner',
            [d.owner],
          );
          break;
        case "incident":
          rows = await run(
            'INSERT INTO "Incident"(id,summary) VALUES($1,$2) RETURNING id',
            [randomUUID(), d.summary],
          );
          break;
        case "resolve":
          rows = await run(
            'UPDATE "Incident" SET closed=true WHERE id=$1 AND NOT closed RETURNING id',
            [d.id],
          );
          break;
        case "rename":
          rows = await run(
            'UPDATE "Branch" SET name=$3 WHERE id=$1 AND owner=$2 RETURNING id',
            [d.id, d.owner, d.name],
          );
          break;
        case "revoke":
          rows = await run(
            'UPDATE "Card" SET revoked=true,nfc=null WHERE id=$1 AND owner=$2 AND NOT revoked RETURNING id',
            [d.card, d.owner],
          );
          break;
        case "retry":
          rows = await run(
            'UPDATE "WalletJob" SET error=null,attempt=0,due=now(),lease=null WHERE card=$1 AND provider=$2 AND attempt>=8 AND (lease IS NULL OR lease<now()) RETURNING card',
            [d.card, d.provider],
          );
          break;
        default:
          rows = await run(
            'INSERT INTO "Control" VALUES($1,$2) ON CONFLICT(id) DO UPDATE SET value=excluded.value RETURNING id',
            [
              d.control === "template" ? "hide:" + d.name : d.name,
              JSON.stringify(d.value),
            ],
          );
      }
      if (!rows.length) return json({}, 409);
      await run(
        'INSERT INTO "ClubLog"(id,owner,actor,action,detail) VALUES($1,$2,$3,$4,$5)',
        [
          randomUUID(),
          "owner" in d ? d.owner : user.id,
          user.id,
          "admin." + d.control,
          JSON.stringify(d),
        ],
      );
      return json({ ok: true });
    });
  } catch {
    return json({}, 409);
  }
}
