import { z } from "zod";
import { createHash, randomBytes, randomUUID as uuid } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { atomic, type Run } from "./database";
const hash = (s: string) => createHash("sha256").update(s).digest("hex");
const id = z.uuid(),
  label = z.string().trim().min(1).max(90);
const rules = z.strictObject({
  unit: z.enum(["points", "stamps", "cashback"]),
  rate: z.int().min(1).max(100),
  threshold: z.int().min(1).max(1000000),
  days: z.int().min(1).max(730),
  reward: label,
  vip: z.int().min(1).max(1000000),
  birthday: z.string().trim().max(80),
  referral: z.string().trim().max(80),
});
const club = z.strictObject({ owner: id });
const visit = z.strictObject({ publicId: id });
const sale = club.extend({ card: id, branch: id, request: id });
const schema = z.discriminatedUnion("op", [
  visit.extend({ op: z.literal("view") }),
  visit.extend({
    op: z.literal("join"),
    label,
    consent: z.boolean(),
    birthday: z
      .string()
      .refine((v) => !v || z.iso.date().safeParse("2000-" + v).success),
    referrer: id.optional(),
  }),
  visit.extend({ op: z.literal("consent"), consent: z.boolean() }),
  club.extend({ op: z.literal("publish"), rules, branch: label }),
  club.extend({ op: z.literal("branch"), name: label }),
  club.extend({ op: z.literal("desk") }),
  club.extend({
    op: z.literal("invite"),
    role: z.enum(["admin", "manager", "cashier"]),
  }),
  club.extend({ op: z.literal("remove"), actor: id }),
  z.strictObject({
    op: z.literal("accept"),
    code: z.string().regex(/^[a-f0-9]{64}$/),
  }),
  club.extend({ op: z.literal("lookup"), card: id }),
  sale.extend({ op: z.literal("earn"), amount: z.int().min(1).max(100000) }),
  sale.extend({ op: z.literal("redeem"), benefit: id }),
  sale.extend({ op: z.literal("spend"), amount: z.int().min(1).max(100000) }),
  club.extend({
    op: z.literal("campaign"),
    message: label,
    segment: z.enum(["all", "vip", "inactive", "birthday"]),
    days: z.int().min(1).max(365),
    request: id,
  }),
  z.strictObject({ op: z.literal("central") }),
  club.extend({ op: z.literal("hold"), suspended: z.boolean() }),
]);
type Rules = z.infer<typeof rules>;
type Actor = { id: string; role: string };
function deny(code: number): never {
  throw new Error(String(code));
}
const reply = (value: object, status = 200) =>
  NextResponse.json(value, {
    status,
    headers: { "Cache-Control": "private,no-store" },
  });
async function grant(
  run: Run,
  card: string,
  source: string,
  label: string,
  days: number,
) {
  await run(
    `INSERT INTO "Benefit"(id,card,source,label,expires) VALUES($1,$2,$3,$4,now()+$5::int*interval '1 day') ON CONFLICT(card,source) DO NOTHING`,
    [uuid(), card, source, label, days],
  );
}
async function available(run: Run, card: string) {
  return run(
    'SELECT id,label,expires FROM "Benefit" WHERE card=$1 AND used IS NULL AND expires>now() ORDER BY expires',
    [card],
  );
}
export async function handleClub(
  req: NextRequest,
  value: unknown,
  user?: Actor,
) {
  const parsed = schema.safeParse(value);
  if (!parsed.success) return reply({}, 400);
  const d = parsed.data;
  try {
    return await atomic(async (run) => {
      const actor = user?.id ?? "public";
      async function log(
        owner: string,
        detail: object = {},
        card: string | null = null,
        branch: string | null = null,
        key: string = uuid(),
      ) {
        await run(
          'INSERT INTO "ClubLog"(id,owner,actor,action,card,branch,detail) VALUES ($1,$2,$3,$4,$5,$6,$7)',
          [key, owner, actor, d.op, card, branch, JSON.stringify(detail)],
        );
      }
      if ("publicId" in d) {
        const [program] = await run<{
          owner: string;
          rules: Rules;
          document: object;
          company: string;
        }>(
          `SELECT p.owner,p.rules,r.document,a.company FROM "Club" p JOIN "Account" a ON a.id=p.owner JOIN "LoyaltyRevision" r ON p.revision=r.id AND r.owner=p.owner WHERE p.id=$1 AND NOT EXISTS(SELECT 1 FROM "ClubHold" WHERE owner=p.owner) FOR SHARE OF p`,
          [d.publicId],
        );
        if (!program) deny(404);
        const { owner, rules, company, document } = program;
        const name = "oc-" + d.publicId;
        const [member] = await run<{
          id: string;
          points: number;
          label: string;
          consent: boolean;
          birthday: string;
          lifetime: number;
          stamps: number;
        }>(
          `SELECT c.id,c.points,c.label,p.consent,p.birthday,p.lifetime,p.stamps FROM "Card" c JOIN "Pass" p ON p.card=c.id WHERE c.owner=$1 AND p.secret=$2 AND NOT c.revoked AND p.expires>now()`,
          [owner, hash(req.cookies.get(name)?.value ?? "")],
        );
        if (d.op === "join") {
          if (member) deny(409);
          if (
            d.referrer &&
            !(
              await run(
                'SELECT id FROM "Card" JOIN "Pass" ON card=id WHERE owner=$1 AND id=$2 AND NOT revoked',
                [owner, d.referrer],
              )
            ).length
          )
            deny(400);
          const card = uuid(),
            secret = randomBytes(32).toString("hex");
          await run('INSERT INTO "Card"(owner,id,label) VALUES ($1,$2,$3)', [
            owner,
            card,
            d.label,
          ]);
          await run(
            'INSERT INTO "Pass"(card,secret,consent,birthday,referrer) VALUES($1,$2,$3,$4,$5)',
            [card, hash(secret), d.consent, d.birthday, d.referrer ?? null],
          );
          await log(owner, { consent: d.consent }, card);
          const res = reply({ card });
          res.cookies.set(name, secret, {
            httpOnly: true,
            sameSite: "lax",
            secure: process.env.STUDIO_ORIGIN?.startsWith("https:") ?? false,
            path: "/api/studio",
            maxAge: 15552000,
          });
          return res;
        }
        if (d.op === "consent") {
          if (!member) deny(401);
          await run('UPDATE "Pass" SET consent=$2 WHERE card=$1', [
            member.id,
            d.consent,
          ]);
          await log(owner, { consent: d.consent }, member.id);
          return reply({});
        }
        if (!member) return reply({ company, rules, document });
        const today = new Date().toISOString();
        if (rules.birthday && member.birthday === today.slice(5, 10))
          await grant(
            run,
            member.id,
            "birthday-" + today.slice(0, 4),
            rules.birthday,
            rules.days,
          );
        const history = await run(
          'SELECT delta,created FROM "Entry" WHERE card=$1 ORDER BY created DESC LIMIT 50',
          [member.id],
        );
        const events = await run(
          'SELECT action,detail,created FROM "ClubLog" WHERE card=$1 ORDER BY created DESC LIMIT 50',
          [member.id],
        );
        return reply({
          company,
          rules,
          document,
          member,
          apple: !!(
            process.env.APPLE_PASS_ID &&
            process.env.APPLE_TEAM_ID &&
            process.env.APPLE_CERT &&
            process.env.APPLE_KEY &&
            process.env.APPLE_WWDR &&
            process.env.APPLE_PASS_SECRET &&
            process.env.STUDIO_ORIGIN?.startsWith("https://")
          ),
          google: !!(
            process.env.GOOGLE_SERVICE_EMAIL &&
            process.env.GOOGLE_ISSUER_ID &&
            process.env.GOOGLE_KEY_FILE &&
            process.env.STUDIO_ORIGIN?.startsWith("https://")
          ),
          history,
          events,
          benefits: await available(run, member.id),
        });
      }
      if (!user) deny(401);
      if (d.op === "central" || d.op === "hold") {
        if (user.role !== "admin") deny(403);
        if (d.op === "central")
          return reply({
            accounts: await run(
              `SELECT a.id,a.company,h.owner IS NOT NULL AS suspended,(SELECT count(*) FROM "Card" WHERE owner=a.id) AS cards FROM "Account" a LEFT JOIN "ClubHold" h ON h.owner=a.id WHERE a.role='client' ORDER BY company LIMIT 200`,
            ),
            events: await run(
              'SELECT action,actor,owner,created FROM "ClubLog" ORDER BY created DESC LIMIT 50',
            ),
          });
        if (d.suspended)
          await run(
            'INSERT INTO "ClubHold" VALUES($1) ON CONFLICT DO NOTHING',
            [d.owner],
          );
        else await run('DELETE FROM "ClubHold" WHERE owner=$1', [d.owner]);
        await log(d.owner, { suspended: d.suspended });
        return reply({});
      }
      if (d.op === "accept") {
        const [invite] = await run<{ owner: string; role: string }>(
          'DELETE FROM "ClubInvite" WHERE id=$1 AND expires>now() RETURNING owner,role',
          [hash(d.code)],
        );
        if (!invite || invite.owner === actor) deny(403);
        await run('INSERT INTO "LoyaltyMember" VALUES($1,$2,$3)', [
          invite.owner,
          actor,
          invite.role === "cashier" ? "employee" : "manager",
        ]);
        await run('INSERT INTO "ClubAccess" VALUES($1,$2,$3)', [
          invite.owner,
          actor,
          invite.role,
        ]);
        await log(invite.owner, { role: invite.role });
        return reply({});
      }
      const owner = d.owner;
      if (
        (await run('SELECT 1 FROM "ClubHold" WHERE owner=$1', [owner])).length
      )
        deny(403);
      const role =
        owner === actor
          ? "owner"
          : (
              await run<{ role: string }>(
                'SELECT coalesce(a.role,m.role) role FROM "LoyaltyMember" m LEFT JOIN "ClubAccess" a USING(owner,actor) WHERE m.owner=$1 AND m.actor=$2 FOR SHARE OF m',
                [owner, actor],
              )
            )[0]?.role;
      if (!role) deny(403);
      const lead = ["owner", "admin"].includes(role);
      const [program] = await run<{ id: string; rules: Rules }>(
        'SELECT id,rules FROM "Club" WHERE owner=$1 FOR SHARE',
        [owner],
      );
      if (d.op === "desk") {
        const branches = await run(
          'SELECT b.id,b.name,count(l.id) operations FROM "Branch" b LEFT JOIN "ClubLog" l ON l.branch=b.id AND l.owner=b.owner WHERE b.owner=$1 GROUP BY b.id ORDER BY name',
          [owner],
        );
        const staff = lead
          ? await run(
              'SELECT m.actor,a.company,coalesce(x.role,m.role) role FROM "LoyaltyMember" m JOIN "Account" a ON m.actor=a.id LEFT JOIN "ClubAccess" x ON m.owner=x.owner AND m.actor=x.actor WHERE m.owner=$1',
              [owner],
            )
          : [];
        const events = lead
          ? await run(
              'SELECT action,actor,branch,created,detail FROM "ClubLog" WHERE owner=$1 ORDER BY created DESC LIMIT 60',
              [owner],
            )
          : [];
        return reply({
          role,
          branches,
          staff,
          program,
          events,
          plans:
            role === "owner"
              ? await run('SELECT id,config FROM "Tier" ORDER BY id')
              : [],
          contract:
            role === "owner"
              ? (
                  await run(
                    'SELECT tier,state,until_at FROM "Contract" WHERE owner=$1',
                    [owner],
                  )
                )[0]
              : undefined,
          billing:
            role === "owner" &&
            process.env.STRIPE_SECRET_KEY?.startsWith("sk_test_") &&
            !!process.env.STRIPE_TEST_WEBHOOK &&
            !!process.env.STUDIO_ORIGIN,
          central: user.role === "admin",
        });
      }
      if (d.op === "invite" || d.op === "remove") {
        if (role !== "owner") deny(403);
        if (d.op === "remove") {
          await run('DELETE FROM "LoyaltyMember" WHERE owner=$1 AND actor=$2', [
            owner,
            d.actor,
          ]);
          await log(owner, { actor: d.actor });
          return reply({});
        }
        const code = randomBytes(32).toString("hex");
        await run(
          `INSERT INTO "ClubInvite" VALUES($1,$2,$3,now()+interval '48 hours')`,
          [hash(code), owner, d.role],
        );
        await log(owner, { role: d.role });
        return reply({ code });
      }
      if (d.op === "branch" || d.op === "publish") {
        if (!lead) deny(403);
        const name = d.op === "branch" ? d.name : d.branch;
        await run(
          'INSERT INTO "Branch" VALUES($1,$2,$3) ON CONFLICT(owner,name) DO NOTHING',
          [uuid(), owner, name],
        );
        if (d.op === "branch") {
          await log(owner, { name });
          return reply({});
        }
        if (program && program.rules.unit !== d.rules.unit) deny(409);
        const [revision] = await run(
          'SELECT id FROM "LoyaltyRevision" WHERE owner=$1 ORDER BY created DESC LIMIT 1',
          [owner],
        );
        if (!revision) deny(409);
        await run(
          'INSERT INTO "Club" VALUES($1,$2,$3,$4) ON CONFLICT(owner) DO UPDATE SET rules=excluded.rules,revision=excluded.revision',
          [owner, uuid(), revision.id, JSON.stringify(d.rules)],
        );
        await log(owner, { revision: revision.id, rules: d.rules });
        return reply({});
      }
      if (!program) deny(409);
      const r = program.rules;
      if (d.op === "campaign") {
        if (
          (
            await run(
              `SELECT 1 FROM "Control" WHERE id='pauseCampaigns' AND value='true'`,
            )
          ).length
        )
          deny(403);
        if (!lead) deny(403);
        const issued = await run(
          `INSERT INTO "Benefit"(id,card,source,label,expires)
 SELECT gen_random_uuid()::text,c.id,$2,$3,now()+$4::int*interval '1 day' FROM "Pass" p JOIN "Card" c ON p.card=c.id
 WHERE c.owner=$1 AND NOT revoked AND p.consent AND ($5='all' OR ($5='vip' AND p.lifetime>=$6) OR ($5='birthday' AND p.birthday=to_char(now(),'MM-DD')) OR ($5='inactive' AND c.issued<now()-interval '30 days' AND NOT EXISTS(SELECT 1 FROM "Entry" WHERE card=c.id AND created>now()-interval '30 days'))) RETURNING card`,
          [owner, d.request, d.message, d.days, d.segment, r.vip],
        );
        await log(
          owner,
          { message: d.message, segment: d.segment, count: issued.length },
          null,
          null,
          d.request,
        );
        return reply({ count: issued.length });
      }
      const [card] = await run<{
        points: number;
        label: string;
        stamps: number;
        lifetime: number;
        referrer: string | null;
      }>(
        `SELECT c.label,c.points,p.stamps,p.lifetime,p.referrer FROM "Card" c JOIN "Pass" p ON p.card=c.id WHERE c.id=$1 AND c.owner=$2 AND NOT revoked FOR UPDATE OF c,p`,
        [d.card, owner],
      );
      if (!card) deny(404);
      if (d.op === "lookup")
        return reply({ card, benefits: await available(run, d.card) });
      if (
        !(
          await run('SELECT 1 FROM "Branch" WHERE owner=$1 AND id=$2', [
            owner,
            d.branch,
          ])
        ).length
      )
        deny(403);
      if (d.op === "redeem") {
        const [benefit] = await run(
          'UPDATE "Benefit" SET used=now() WHERE card=$1 AND id=$2 AND used IS NULL AND expires>now() RETURNING label',
          [d.card, d.benefit],
        );
        if (!benefit) deny(409);
        await log(owner, { label: benefit.label }, d.card, d.branch, d.request);
        return reply({});
      }
      if (d.op === "spend" && (r.unit !== "cashback" || card.points < d.amount))
        deny(409);
      const delta =
        d.op === "spend"
          ? -d.amount
          : r.unit === "cashback"
            ? Math.floor((d.amount * r.rate) / 100)
            : d.amount;
      if (!delta || delta > 10000) deny(400);
      if (
        d.op === "earn" &&
        (
          await run(
            `SELECT 1 FROM "ClubLog" WHERE card=$1 AND action='earn' AND created>clock_timestamp()-interval '5 seconds'`,
            [d.card],
          )
        ).length
      )
        deny(409);
      await log(owner, { delta, unit: r.unit }, d.card, d.branch, d.request);
      if (r.unit !== "stamps") {
        await run('UPDATE "Card" SET points=points+$2 WHERE id=$1', [
          d.card,
          delta,
        ]);
        await run(
          'INSERT INTO "Entry"(id,card,delta,reason) VALUES($1,$2,$3,$4)',
          [d.request, d.card, delta, r.unit],
        );
      }
      if (delta > 0) {
        const earned =
          Math.floor((card.lifetime + delta) / r.threshold) -
          Math.floor(card.lifetime / r.threshold);
        if (earned > 50) deny(400);
        await run(
          'UPDATE "Pass" SET lifetime=lifetime+$2,stamps=stamps+$3 WHERE card=$1',
          [d.card, delta, r.unit === "stamps" ? delta : 0],
        );
        for (let i = 0; i < earned; i++)
          await grant(run, d.card, d.request + "-" + i, r.reward, r.days);
        if (card.lifetime === 0 && card.referrer && r.referral)
          await grant(run, card.referrer, "ref-" + d.card, r.referral, r.days);
      }
      return reply({});
    });
  } catch (err) {
    const e = err as Error & { code?: string };
    return reply(
      {},
      ["400", "401", "403", "404", "409"].includes(e.message)
        ? Number(e.message)
        : e.code === "P4002"
          ? 402
          : e.code === "P4003"
            ? 403
            : e.code === "23505"
              ? 409
              : 503,
    );
  }
}
