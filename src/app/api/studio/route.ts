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
    const catalog = await query('SELECT id,active FROM "Product"');
    if (req.nextUrl.searchParams.has("catalog")) return reply({ catalog });
    const user = await current(req);
    if (!user) return reply({ catalog });
    const admin = user.role === "admin";
    const args = admin ? [] : [user.id];
    const filter = admin ? "" : " WHERE owner=$1";
    const quotes = await query(
      'SELECT * FROM "Quote"' + filter + " ORDER BY created DESC LIMIT 100",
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
    const designs = await query(
      'SELECT * FROM "Design" WHERE owner=$1 LIMIT 50',
      [user.id],
    );
    const cards = await query(
      'SELECT id,label,points FROM "Card" WHERE owner=$1 ORDER BY label',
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
  if (!allow("global", 180)) return fail(429);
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
  const parsed = input.safeParse(value);
  if (!parsed.success) return fail(400);
  const data = parsed.data;
  const id = randomUUID();
  try {
    if (data.action === "register" || data.action === "login") {
      if (!allow("auth", 30) || !allow(digest(data.email), 8)) return fail(429);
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
    if (data.action === "quote") {
      if (!allow("quotes", 30) || !allow("quote" + digest(data.email), 6))
        return fail(429);
      const saved = await query(
        'INSERT INTO "Quote"(id,owner,company,email,items,details) SELECT $1,$2,$3,$4,$5,$6 WHERE NOT EXISTS (SELECT 1 FROM "Product" WHERE NOT active AND id=ANY($7::text[])) RETURNING id',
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
    switch (data.action) {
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
        const rows = await query(
          'WITH changed AS (UPDATE "Card" SET points=points+$3 WHERE owner=$1 AND id=$2 AND points+$3>=0 RETURNING id) INSERT INTO "Entry"(id,card,delta,reason) SELECT $4,id,$3,$5 FROM changed RETURNING id',
          [user.id, data.id, data.delta, id, data.reason],
        );
        if (!rows.length) return fail(409);
        break;
      }
      default: {
        if (user.role !== "admin") return fail(403);
        let rows;
        switch (data.action) {
          case "lead":
            rows = await query(
              'UPDATE "Quote" SET stage=$2 WHERE id=$1 RETURNING id',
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
              'INSERT INTO "Product" VALUES ($1,$2,$3) ON CONFLICT(id) DO UPDATE SET active=$2,supplier=$3 RETURNING id',
              [data.id, data.active, data.supplier],
            );
            break;
          case "order":
            rows = await query(
              'INSERT INTO "Purchase"(id,quote,owner,supplier) SELECT $1,id,owner,$3 FROM "Quote" WHERE id=$2 ON CONFLICT(quote) DO NOTHING RETURNING id',
              [id, data.id, data.supplier],
            );
            break;
          case "track":
            rows = await query(
              'UPDATE "Purchase" SET stage=$2,tracking=$3 WHERE id=$1 RETURNING id',
              [data.id, data.stage, data.tracking],
            );
            break;
          case "invoice":
            rows = await query(
              'INSERT INTO "Invoice"(id,purchase,cents,deposit) VALUES ($1,$2,$3,$4) RETURNING id',
              [id, data.id, data.cents, data.deposit],
            );
            break;
        }
        if (!rows.length) return fail(409);
      }
    }
    return reply({ id });
  } catch {
    return fail(503);
  }
}
