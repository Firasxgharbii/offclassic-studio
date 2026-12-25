import { NextRequest } from "next/server";
import { createHash } from "node:crypto";
import { mkdir } from "node:fs/promises";
import { query } from "@/server/database";
import { passFor, apple, google, auth } from "@/server/passes";
const headers = { "Cache-Control": "private,no-store" };
async function handle(req: NextRequest) {
  try {
    const path = req.nextUrl.pathname.split("/wallet/")[1]?.split("/") ?? [];
    const [version, kind, a, b, c, d] = path;
    const fail = (status = 403) => new Response(null, { status, headers });
    if (
      version === "v1" &&
      kind === "devices" &&
      b === "registrations" &&
      c === process.env.APPLE_PASS_ID &&
      a?.length <= 128
    ) {
      if (!d && req.method === "GET") {
        const rows = await query<{ card: string }>(
          'SELECT card FROM "PassDevice" WHERE device=$1',
          [a],
        );
        return rows.length
          ? Response.json(
              {
                lastUpdated: String(Date.now()),
                serialNumbers: rows.map((r) => r.card),
              },
              { headers },
            )
          : fail(204);
      }
      if (!d || req.headers.get("authorization") !== "ApplePass " + auth(d))
        return fail(401);
      if (req.method === "DELETE") {
        await query('DELETE FROM "PassDevice" WHERE device=$1 AND card=$2', [
          a,
          d,
        ]);
        await query(
          `DELETE FROM "WalletTarget" WHERE card=$1 AND provider='apple' AND NOT EXISTS(SELECT 1 FROM "PassDevice" WHERE card=$1)`,
          [d],
        );
        return fail(200);
      }
      if (
        req.method !== "POST" ||
        Number(req.headers.get("content-length") ?? 4097) > 4096
      )
        return fail(400);
      const { pushToken } = await req.json();
      if (
        typeof pushToken !== "string" ||
        !/^[0-9a-f]{32,256}$/i.test(pushToken)
      )
        return fail(400);
      const [row] = await query(
        'INSERT INTO "PassDevice" VALUES ($1,$2,$3) ON CONFLICT(device,card) DO UPDATE SET token=$3 RETURNING (xmax=0) AS fresh',
        [a, d, pushToken],
      );
      await query(
        `INSERT INTO "WalletTarget" VALUES($1,'apple') ON CONFLICT DO NOTHING`,
        [d],
      );
      return fail(row.fresh ? 201 : 200);
    }
    const update =
      version === "v1" && kind === "passes" && a === process.env.APPLE_PASS_ID;
    let id = b;
    if (update) {
      if (
        req.method !== "GET" ||
        !b ||
        req.headers.get("authorization") !== "ApplePass " + auth(b)
      )
        return fail(401);
    } else {
      if (
        req.method !== "POST" ||
        !process.env.STUDIO_ORIGIN ||
        req.headers.get("origin") !== process.env.STUDIO_ORIGIN ||
        !["apple", "google"].includes(version)
      )
        return fail();
      const secret = req.cookies.get("oc-" + kind)?.value;
      if (!secret) return fail();
      const [row] = await query<{ card: string }>(
        `SELECT p.card FROM "Pass" p JOIN "Card" c ON c.id=p.card JOIN "Club" l ON c.owner=l.owner WHERE l.id=$1 AND p.secret=$2 AND p.expires>now()`,
        [kind, createHash("sha256").update(secret).digest("hex")],
      );
      if (!row) return fail();
      id = row.card;
    }
    const pass = await passFor(id);
    if (!pass || (!update && pass.revoked)) return fail();
    if (version === "google") {
      const url = await google(pass);
      if (url)
        await query(
          `INSERT INTO "WalletTarget" VALUES($1,'google') ON CONFLICT DO NOTHING`,
          [id],
        );
      return url ? Response.redirect(url, 303) : fail();
    }
    await mkdir(".local", { recursive: true, mode: 0o700 });
    return new Response(new Uint8Array(await apple(pass)), {
      headers: {
        ...headers,
        "Content-Type": "application/vnd.apple.pkpass",
        "Content-Disposition": "attachment; filename=OffClassic.pkpass",
        "Last-Modified": new Date().toUTCString(),
      },
    });
  } catch {
    return new Response(null, { status: 503, headers });
  }
}
export { handle as GET, handle as POST, handle as DELETE };
