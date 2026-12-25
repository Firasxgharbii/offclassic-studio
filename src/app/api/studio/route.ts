import { control } from "@/server/control";
import { handleClub } from "@/server/club";
import sharp from "sharp";
import { NextRequest, NextResponse } from "next/server";
import {
  scrypt,
  randomUUID,
  randomBytes,
  timingSafeEqual,
  createHash,
} from "node:crypto";
import { query } from "@/server/database";
import { input } from "@/server/validation";

type User = {
  id: string;
  email: string;
  company: string;
  phone: string;
  role: string;
};
const digest = (value: string) =>
  createHash("sha256").update(value).digest("hex");
const token = (req: NextRequest) =>
  digest(req.cookies.get("studio")?.value ?? "");
const reply = (data: object = {}, status = 200) =>
  NextResponse.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
const fail = (status: number) => reply({ error: status }, status);
async function current(req: NextRequest) {
  return (
    await query<User>(
      'SELECT a.id,a.company,a.phone,a.email,a.role FROM "Account" a JOIN "Session" s ON a.id=s.owner WHERE s.id=$1 AND expires>now()',
      [token(req)],
    )
  )[0];
}

export async function GET(req: NextRequest) {
  try {
    if (req.nextUrl.searchParams.has("library"))
      return reply({
        hidden: (
          await query<{ id: string }>(
            `SELECT id FROM "Control" WHERE id LIKE 'hide:%' AND value='true'`,
          )
        ).map((r) => r.id.slice(5)),
      });
    const catalog = await query('SELECT id,active,unit FROM "Product"');
    if (req.nextUrl.searchParams.has("catalog")) return reply({ catalog });
    const user = await current(req);
    if (!user) return reply({ catalog });
    if (req.nextUrl.searchParams.has("loyalty")) {
      const owner = req.nextUrl.searchParams.get("loyalty") || user.id;
      const teams = await query<{
        owner: string;
        role: string;
        company: string;
      }>(
        'SELECT m.owner,m.role,a.company FROM "LoyaltyMember" m JOIN "Account" a ON a.id=m.owner WHERE m.actor=$1',
        [user.id],
      );
      const role =
        owner === user.id
          ? "owner"
          : teams.find((m) => m.owner === owner)?.role;
      if (
        !role ||
        (await query('SELECT 1 FROM "ClubHold" WHERE owner=$1', [owner])).length
      )
        return fail(403);
      const [latest] = await query(
        'SELECT document,created FROM "LoyaltyRevision" WHERE owner=$1 ORDER BY created DESC LIMIT 1',
        [owner],
      );
      const cards = await query(
        'SELECT id,label,points,EXISTS(SELECT 1 FROM "Pass" WHERE card="Card".id) AS club FROM "Card" WHERE owner=$1 AND NOT revoked ORDER BY label LIMIT 100',
        [owner],
      );
      const days = Number(req.nextUrl.searchParams.get("days") ?? 30);
      if (![7, 30, 90].includes(days)) return fail(400);
      const params = [owner, days];
      const operations = `SELECT c.id AS card,c.label,e.delta,e.created,
        CASE WHEN e.reason='cashback' THEN 'cashback' ELSE 'points' END AS unit
        FROM "Entry" e JOIN "Card" c ON c.id=e.card
        WHERE c.owner=$1 AND e.created>=now()-$2::int*interval '1 day'
        UNION ALL
        SELECT c.id,c.label,(l.detail->>'delta')::int,l.created,'stamps'
        FROM "ClubLog" l JOIN "Card" c ON c.id=l.card AND c.owner=l.owner
        WHERE l.owner=$1 AND l.action='earn' AND l.detail->>'unit'='stamps'
          AND l.created>=now()-$2::int*interval '1 day'`;
      const activity = await query(
        `SELECT label,delta,created,unit FROM (${operations}) o ORDER BY created DESC LIMIT 8`,
        params,
      );
      const trend = await query(
        `SELECT floor(extract(epoch from (now()-issued))/86400)::int AS age,count(*) AS amount FROM "Card" WHERE owner=$1 AND issued>now()-$2::int*interval '1 day' GROUP BY 1`,
        params,
      );
      const [metrics] = await query(
        `WITH ops AS (${operations}), usage_by_card AS (
          SELECT card,count(*) visits FROM ops GROUP BY card
        ) SELECT count(*) AS active,count(*) FILTER(WHERE visits>1) AS repeat,
          (SELECT coalesce(sum(greatest(delta,0)),0) FROM ops WHERE unit='points') AS credited,
          (SELECT count(*) FROM ops WHERE delta<0) AS debits,
          (SELECT coalesce(sum(delta),0) FROM ops WHERE unit='stamps') AS stamps,
          (SELECT coalesce(sum(greatest(delta,0)),0) FROM ops WHERE unit='cashback') AS cashback
        FROM usage_by_card`, params,
      );
      const [rewards] = await query(
        `SELECT count(*) FILTER(WHERE b.used IS NULL AND b.expires>now() AND NOT c.revoked) AS available,
          count(*) FILTER(WHERE b.used>=now()-$2::int*interval '1 day') AS redeemed
          FROM "Benefit" b JOIN "Card" c ON c.id=b.card WHERE c.owner=$1`, params,
      );
      const [stampBalance] = await query(
        'SELECT coalesce(sum(p.stamps),0) AS balance FROM "Pass" p JOIN "Card" c ON c.id=p.card WHERE c.owner=$1 AND NOT c.revoked', [owner],
      );
      const versions = await query(
        'SELECT id,created FROM "LoyaltyRevision" WHERE owner=$1 ORDER BY created DESC LIMIT 12',
        [owner],
      );
      const revision = req.nextUrl.searchParams.get("revision");
      if (revision) {
        const [row] = await query(
          'SELECT document FROM "LoyaltyRevision" WHERE owner=$1 AND id=$2',
          [owner, revision],
        );
        return row ? reply(row) : fail(404);
      }
      const [stats] = await query(
        'SELECT count(*) AS total,coalesce(sum(points),0) AS balance FROM "Card" WHERE owner=$1 AND NOT revoked',
        [owner],
      );
      return reply({
        owner,
        role,
        latest,
        cards,
        stats,
        activity,
        trend,
        metrics,
        rewards,
        stampBalance,
        versions,
        teams: [
          { owner: user.id, company: user.company, role: "owner" },
          ...teams,
        ],
      });
    }
    const admin = user.role === "admin";
    const args = admin ? [] : [user.id];
    const filter = admin ? "" : " WHERE owner=$1";
    const quotes = await query(
      'SELECT q.*, (SELECT json_agg(h ORDER BY h.id DESC) FROM "History" h WHERE h.quote=q.id) AS history FROM "Quote" q' +
        filter +
        " ORDER BY created DESC LIMIT 100",
      args,
    );
    const orders = await query(
      'SELECT id,quote,stage,tracking,created FROM "Purchase"' +
        filter +
        " ORDER BY created DESC LIMIT 100",
      args,
    );
    const invoices = await query(
      'SELECT i.* FROM "Invoice" i JOIN "Purchase" p ON i.purchase=p.id' +
        filter +
        " ORDER BY i.created DESC LIMIT 100",
      args,
    );
    const subscriptions = await query(
      `SELECT id,owner,plan,status FROM "Subscription" WHERE "stripeRef" IS NULL AND status IN ('draft','reviewed','withdrawn') ` +
        (admin ? "" : "AND owner=$1"),
      args,
    );
    const designs = await query(
      'SELECT * FROM "Design" WHERE owner=$1 LIMIT 50',
      [user.id],
    );
    const cards = await query(
      'SELECT id,label,points,revoked,EXISTS(SELECT 1 FROM "Pass" WHERE card="Card".id) AS club FROM "Card" WHERE owner=$1 ORDER BY label',
      [user.id],
    );
    const entries = await query(
      'SELECT e.* FROM "Entry" e JOIN "Card" c ON e.card=c.id WHERE c.owner=$1 ORDER BY created DESC LIMIT 50',
      [user.id],
    );
    const management = admin
      ? {
          clients: await query(
            'SELECT id,company,email,phone FROM "Account" WHERE role=$1',
            ["client"],
          ),
          suppliers: await query('SELECT * FROM "Supplier"'),
          catalog: await query('SELECT * FROM "Product"'),
          stats: (
            await query(
              'SELECT (SELECT count(*) FROM "Quote") AS requests,(SELECT count(*) FROM "Purchase") AS orders,(SELECT count(*) FROM "Account" WHERE role=$1) AS clients',
              ["client"],
            )
          )[0],
        }
      : {};
    return reply({
      user,
      quotes,
      orders,
      invoices,
      subscriptions,
      designs,
      cards,
      entries,
      catalog,
      ...management,
    });
  } catch {
    return fail(503);
  }
}

const derive = (password: string, salt: string) =>
  new Promise<Buffer>((resolve, reject) =>
    scrypt(
      password,
      salt,
      64,
      { N: 32768, r: 8, p: 3, maxmem: 67108864 },
      (err, key) => (err ? reject(err) : resolve(key)),
    ),
  );
const buckets = new Map<string, number>();
let reset = 0;
function allow(key: string, limit: number) {
  if (Date.now() > reset) {
    buckets.clear();
    reset = Date.now() + 60000;
  }
  const count = (buckets.get(key) ?? 0) + 1;
  buckets.set(key, count);
  return count <= limit;
}
export async function POST(req: NextRequest) {
  const origin = process.env.STUDIO_ORIGIN ?? "http://localhost:3000";
  if (
    req.headers.get("origin") !== origin ||
    req.headers.get("content-type")?.split(";")[0] !== "application/json"
  )
    return fail(403);
  const client =
    process.env.TRUST_LOCAL_PROXY === "1" ? req.headers.get("x-real-ip") : null;
  if (
    !allow(
      "traffic:" +
        digest(client || req.cookies.get("studio")?.value || "anonymous"),
      180,
    )
  )
    return fail(429);
  const limit = 3000000;
  if (Number(req.headers.get("content-length")) > limit) return fail(413);
  const reader = req.body?.getReader();
  if (!reader) return fail(400);
  const chunks: Uint8Array[] = [];
  let length = 0;
  let value: unknown;
  try {
    while (true) {
      const part = await reader.read();
      if (part.done) break;
      length += part.value.length;
      if (length > limit) {
        await reader.cancel();
        return fail(413);
      }
      chunks.push(part.value);
    }
    value = JSON.parse(Buffer.concat(chunks).toString());
  } catch {
    return fail(400);
  }
  if (value && typeof value === "object" && "control" in value)
    return control(value, await current(req));
  if (value && typeof value === "object" && "op" in value) {
    try {
      return await handleClub(req, value, await current(req));
    } catch {
      return fail(503);
    }
  }
  const parsed = input.safeParse(value);
  if (!parsed.success) return fail(400);
  const data = parsed.data;
  const id = randomUUID();
  try {
    if (data.action === "register" || data.action === "login") {
      if (
        !allow("auth:" + (client ?? "local"), 30) ||
        !allow(digest(data.email), 8)
      )
        return fail(429);
      const register = data.action === "register";
      const existing = (
        await query<{ id: string; hash: string }>(
          'SELECT id,hash FROM "Account" WHERE email=$1',
          [data.email],
        )
      )[0];
      const salt =
        register || !existing
          ? randomBytes(16).toString("hex")
          : existing.hash.split(":")[0];
      const hash = await derive(data.password, salt);
      if (register) {
        if (existing) return fail(409);
        await query(
          'INSERT INTO "Account"(id,email,company,hash) VALUES ($1,$2,$3,$4)',
          [id, data.email, data.company, salt + ":" + hash.toString("hex")],
        );
      } else if (
        !existing ||
        !timingSafeEqual(hash, Buffer.from(existing.hash.split(":")[1], "hex"))
      )
        return fail(401);
      const secret = randomBytes(32).toString("hex");
      await query(
        "INSERT INTO \"Session\"(id,owner,expires) VALUES ($1,$2,now()+interval '8 hours')",
        [digest(secret), register ? id : existing.id],
      );
      const res = reply();
      res.cookies.set("studio", secret, {
        httpOnly: true,
        sameSite: "strict",
        secure: origin.startsWith("https:"),
        maxAge: 28800,
        path: "/",
      });
      return res;
    }
    if (data.action === "logout") {
      await query('DELETE FROM "Session" WHERE id=$1', [token(req)]);
      const res = reply();
      res.cookies.delete("studio");
      return res;
    }
    const user = await current(req);
    if (data.action === "design" && !user) return fail(401);
    if (data.action === "quote" || data.action === "design") {
      const lines = data.action === "quote" ? data.items : [data.item];
      for (const line of lines) {
        if (!line.logo) continue;
        try {
          const bytes = Buffer.from(line.logo.split(",")[1], "base64");
          const image = sharp(bytes, {
            limitInputPixels: 160 * 160,
            failOn: "warning",
          });
          const meta = await image.metadata();
          if (meta.format !== "png" || meta.width > 160 || meta.height > 160)
            return fail(400);
          line.logo =
            "data:image/png;base64," +
            (await image.png().toBuffer()).toString("base64");
        } catch {
          return fail(400);
        }
      }
    }
    if (data.action === "quote") {
      if (!allow("quotes", 30) || !allow("quote" + digest(data.email), 6))
        return fail(429);
      const saved = await query(
        'INSERT INTO "Quote"(id,owner,company,email,items,details,consent) SELECT $1,$2,$3,$4,$5,$6,now() WHERE NOT EXISTS (SELECT 1 FROM "Product" WHERE NOT active AND id=ANY($7::text[])) RETURNING id',
        [
          id,
          user?.id ?? null,
          data.company,
          data.email,
          JSON.stringify(data.items),
          data.details,
          data.items.map((i) => i.id),
        ],
      );
      return saved.length ? reply({ id }, 201) : fail(409);
    }
    if (!user) return fail(401);
    if (
      ["card", "points", "loyalty"].includes(data.action) &&
      (
        await query('SELECT 1 FROM "ClubHold" WHERE owner=$1', [
          data.action === "loyalty" ? data.owner : user.id,
        ])
      ).length
    )
      return fail(403);
    switch (data.action) {
      case "subscription":
        await query(
          'INSERT INTO "Subscription"(id,owner,plan) VALUES ($1,$2,$3)',
          [id, user.id, data.plan],
        );
        break;
      case "withdraw": {
        const changed = await query(
          `UPDATE "Subscription" SET status='withdrawn' WHERE id=$1 AND owner=$2 AND "stripeRef" IS NULL AND status IN ('draft','reviewed') RETURNING id`,
          [data.id, user.id],
        );
        if (!changed.length) return fail(409);
        break;
      }
      case "revoke": {
        const rows = await query(
          'UPDATE "Card" SET revoked=true,nfc=NULL WHERE owner=$1 AND id=$2 AND NOT revoked RETURNING id',
          [user.id, data.id],
        );
        if (!rows.length) return fail(409);
        break;
      }
      case "decide": {
        const rows = await query(
          `UPDATE "Quote" SET stage=$3 WHERE owner=$1 AND id=$2 AND stage='priced' AND revision=$4 AND cents IS NOT NULL RETURNING id`,
          [
            user.id,
            data.id,
            data.accept ? "accepted" : "declined",
            data.revision,
          ],
        );
        if (!rows.length) return fail(409);
        break;
      }
      case "loyalty": {
        if (!allow("save" + user.id, 12)) return fail(429);
        if (
          data.owner !== user.id &&
          !(
            await query(
              `SELECT 1 FROM "LoyaltyMember" WHERE owner=$1 AND actor=$2 AND role='manager'`,
              [data.owner, user.id],
            )
          ).length
        )
          return fail(403);
        for (const l of data.document.layers) {
          if (!l.src) continue;
          try {
            const img = sharp(Buffer.from(l.src.slice(22), "base64"), {
              limitInputPixels: 2000000,
              failOn: "warning",
            });
            const meta = await img.metadata();
            if (meta.format !== "png" || (meta.pages ?? 1) > 1)
              return fail(400);
            l.src =
              "data:image/png;base64," +
              (await img.png().toBuffer()).toString("base64");
            if (l.src.length > 1500000) return fail(413);
          } catch {
            return fail(400);
          }
        }
        const json = JSON.stringify(data.document);
        if (Buffer.byteLength(json) > 2900000) return fail(413);
        const rows = await query(
          `INSERT INTO "LoyaltyRevision"(id,owner,actor,document)
          SELECT $1,$2,$3,$4::jsonb WHERE $2::text=$3::text OR EXISTS(SELECT 1 FROM "LoyaltyMember" WHERE owner=$2 AND actor=$3 AND role='manager')
          ON CONFLICT DO NOTHING RETURNING id`,
          [data.requestId, data.owner, user.id, json],
        );
        return rows.length ? reply({ id: data.requestId }) : fail(409);
      }
      case "profile":
        await query('UPDATE "Account" SET company=$2,phone=$3 WHERE id=$1', [
          user.id,
          data.company,
          data.phone,
        ]);
        break;
      case "design":
        await query('INSERT INTO "Design" VALUES ($1,$2,$3)', [
          id,
          user.id,
          JSON.stringify(data.item),
        ]);
        break;
      case "card":
        await query('INSERT INTO "Card"(id,owner,label) VALUES ($1,$2,$3)', [
          id,
          user.id,
          data.label,
        ]);
        break;
      case "points": {
        const entry = data.requestId ?? id;
        const rows = await query(
          'WITH changed AS (UPDATE "Card" SET points=points+$3 WHERE owner=$1 AND id=$2 AND NOT revoked AND NOT EXISTS (SELECT 1 FROM "Pass" WHERE card=$2) AND NOT EXISTS (SELECT 1 FROM "Entry" WHERE id=$4) AND points::bigint+$3 BETWEEN 0 AND 2147483647 RETURNING id) INSERT INTO "Entry"(id,card,delta,reason) SELECT $4,id,$3,$5 FROM changed RETURNING id',
          [user.id, data.id, data.delta, entry, data.reason],
        );
        if (!rows.length) return fail(409);
        break;
      }
      default: {
        if (user.role !== "admin") return fail(403);
        let rows;
        switch (data.action) {
          case "review":
            rows = await query(
              `UPDATE "Subscription" SET status='reviewed' WHERE id=$1 AND status='draft' AND "stripeRef" IS NULL RETURNING id`,
              [data.id],
            );
            break;
          case "offer":
            rows = await query(
              `UPDATE "Quote" SET stage='priced',cents=$2,revision=revision+1 WHERE id=$1 AND owner IS NOT NULL AND stage IN ('new','contacted','priced') AND revision=$3 AND NOT EXISTS (SELECT 1 FROM "Purchase" WHERE quote=$1) RETURNING id`,
              [data.id, data.cents, data.revision],
            );
            break;
          case "lead":
            rows = await query(
              `UPDATE "Quote" SET stage=$2 WHERE id=$1 AND stage IN ('new','contacted') RETURNING id`,
              [data.id, data.stage],
            );
            break;
          case "client":
            rows = await query(
              'UPDATE "Account" SET company=$2 WHERE id=$1 AND role=$3 RETURNING id',
              [data.id, data.company, "client"],
            );
            break;
          case "supplier":
            rows = await query(
              'INSERT INTO "Supplier" VALUES ($1,$2,$3) ON CONFLICT(id) DO UPDATE SET company=$2,email=$3 RETURNING id',
              [data.id ?? id, data.company, data.email],
            );
            break;
          case "product":
            rows = await query(
              'INSERT INTO "Product"(id,active,supplier,unit) VALUES ($1,$2,$3,$4) ON CONFLICT(id) DO UPDATE SET active=$2,supplier=$3,unit=$4 RETURNING id',
              [data.id, data.active, data.supplier, data.unit],
            );
            break;
          case "order":
            rows = await query(
              'INSERT INTO "Purchase"(id,quote,owner,supplier) SELECT $1,id,owner,$3 FROM "Quote" WHERE id=$2 AND stage=$4 ON CONFLICT(quote) DO NOTHING RETURNING id',
              [id, data.id, data.supplier, "accepted"],
            );
            break;
          case "track":
            rows = await query(
              `UPDATE "Purchase" SET stage=$2,tracking=$3 WHERE id=$1 AND (stage=$2 OR (stage='confirmed' AND $2='production') OR (stage='production' AND $2='shipped') OR (stage='shipped' AND $2='delivered')) RETURNING id`,
              [data.id, data.stage, data.tracking],
            );
            break;
          case "invoice":
            rows = await query(
              `WITH reserved AS (
                UPDATE "Purchase" p SET drafted=p.drafted+$3::integer FROM "Quote" q
                WHERE p.id=$2 AND q.id=p.quote AND p.drafted+$3::integer<=q.cents
                RETURNING p.id
              ) INSERT INTO "Invoice"(id,purchase,cents,deposit) SELECT $1,id,$3,$4 FROM reserved RETURNING id`,
              [id, data.id, data.cents, data.deposit],
            );
            break;
        }
        if (!rows.length) return fail(409);
      }
    }
    return reply({ id });
  } catch (e) {
    const code = (e as { code?: string }).code;
    if (code === "P4002") return fail(402);
    if (code === "P4003") return fail(403);
    return fail(503);
  }
}
