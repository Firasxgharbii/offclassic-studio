import { testGateway } from "@/server/stripe";
import { plan } from "@/server/control";
import { atomic, query } from "@/server/database";
import { NextRequest, NextResponse } from "next/server";
import { createHash } from "node:crypto";
import { z } from "zod";
const json = (d: object, status = 200) =>
  NextResponse.json(d, { status, headers: { "Cache-Control": "no-store" } });
export async function POST(req: NextRequest) {
  const signature = req.headers.get("stripe-signature");
  const origin = process.env.STUDIO_ORIGIN;
  if (Number(req.headers.get("content-length")) > 512000) return json({}, 413);
  const reader = req.body?.getReader();
  if (!reader) return json({}, 400);
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const part = await reader.read();
      if (part.done) break;
      size += part.value.byteLength;
      if (size > 512000) {
        await reader.cancel();
        return json({}, 413);
      }
      chunks.push(part.value);
    }
  } catch {
    return json({}, 400);
  }
  const raw = Buffer.concat(chunks);
  if (signature) {
    const key = process.env.STRIPE_TEST_WEBHOOK;
    if (!key) return json({}, 503);
    let event;
    try {
      event = testGateway().webhooks.constructEvent(raw, signature, key);
    } catch {
      return json({}, 400);
    }
    if (event.livemode) return json({}, 403);
    if (
      [
        "checkout.session.completed",
        "customer.subscription.created",
        "customer.subscription.updated",
        "customer.subscription.deleted",
        "invoice.paid",
        "invoice.payment_failed",
        "invoice.finalized",
      ].includes(event.type)
    ) {
      const o = event.data.object as unknown as {
        id: string;
        metadata?: { owner?: string; tier?: string };
        status?: string;
        customer?: string;
        amount_paid?: number;
        currency?: string;
        subscription?: string;
        trial_end?: number;
        parent?: { subscription_details?: { subscription?: string } };
      };
      const subscription = event.type.startsWith("customer.subscription.")
        ? o.id
        : (o.subscription ?? o.parent?.subscription_details?.subscription);
      const owner = o.metadata?.owner,
        tier = o.metadata?.tier;
      const state =
        event.type === "customer.subscription.deleted"
          ? "canceled"
          : event.type === "invoice.paid"
            ? "active"
            : event.type === "invoice.payment_failed"
              ? "past_due"
              : o.status;
      const version =
        event.created * 10 +
        (state === "canceled"
          ? 9
          : state === "past_due"
            ? 7
            : state === "active"
              ? 6
              : 4);
      try {
        await atomic(async (run) => {
          const inserted = await run(
            'INSERT INTO "BillingEvent" VALUES($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING RETURNING id',
            [
              event.id,
              event.type,
              o.id,
              event.created,
              JSON.stringify({
                owner,
                tier,
                subscription,
                customer: o.customer,
                status: state,
                paid: o.amount_paid,
                currency: o.currency,
                version,
              }),
            ],
          );
          if (!inserted.length || !subscription) return;
          if (
            event.type.startsWith("customer.subscription.") &&
            owner &&
            tier &&
            o.customer &&
            state
          ) {
            await run(
              `INSERT INTO "Contract"(owner,tier,state,until_at,customer,subscription,version) SELECT a.id,t.id,$3,to_timestamp($4),$5,$6,$7 FROM "Account" a JOIN "Tier" t ON t.id=$2 WHERE a.id=$1
      ON CONFLICT(owner) DO UPDATE SET tier=excluded.tier,state=excluded.state,until_at=excluded.until_at,customer=excluded.customer,subscription=excluded.subscription,version=excluded.version
      WHERE "Contract".version<excluded.version AND ("Contract".subscription IS NULL OR ("Contract".subscription=excluded.subscription AND "Contract".state<>'canceled') OR ("Contract".state='canceled' AND "Contract".subscription<>excluded.subscription AND $8))`,
              [
                owner,
                tier,
                state,
                state === "trialing" ? (o.trial_end ?? null) : null,
                o.customer,
                subscription,
                version,
                event.type === "customer.subscription.created",
              ],
            );
          }
          await run(
            `UPDATE "Contract" c SET state=x.status,version=x.version,until_at=null FROM (SELECT details->>'status' status,(details->>'version')::bigint version FROM "BillingEvent" WHERE details->>'subscription'=$1 AND kind IN ('invoice.paid','invoice.payment_failed') ORDER BY 2 DESC LIMIT 1)x WHERE c.subscription=$1 AND c.version<x.version AND c.state NOT IN ('canceled','trialing')`,
            [subscription],
          );
        });
      } catch {
        return json({}, 503);
      }
    }
    return json({ received: true });
  }
  if (!origin || req.headers.get("origin") !== origin) return json({}, 403);
  const parsed = z
    .strictObject({
      mode: z.enum(["monthly", "annual", "portal"]),
      en: z.boolean(),
      tier: z.string().min(1).max(60).optional(),
      request: z.uuid(),
    })
    .safeParse(
      await Promise.resolve()
        .then(() => JSON.parse(raw.toString()))
        .catch(() => null),
    );
  if (!parsed.success) return json({}, 400);
  const [session] = await query<{ owner: string }>(
    'SELECT owner FROM "Session" WHERE id=$1 AND expires>now() AND NOT EXISTS(SELECT 1 FROM "ClubHold" h WHERE h.owner="Session".owner)',
    [
      createHash("sha256")
        .update(req.cookies.get("studio")?.value ?? "")
        .digest("hex"),
    ],
  );
  if (!session) return json({}, 401);
  const { owner } = session,
    { mode, en } = parsed.data;
  const url = origin + (en ? "/en" : "") + "/loyalty-studio";
  try {
    const stripe = testGateway();
    const [record] = await query<{ customer: string }>(
      `SELECT details->>'customer' AS customer FROM "BillingEvent" WHERE kind='checkout.session.completed' AND details->>'owner'=$1 ORDER BY created DESC LIMIT 1`,
      [owner],
    );
    if (mode === "portal") {
      if (!record?.customer) return json({}, 409);
      return json({
        url: (
          await stripe.billingPortal.sessions.create({
            customer: record.customer,
            return_url: url,
          })
        ).url,
      });
    }
    const tier = parsed.data.tier;
    const existing = await query(
      `SELECT 1 FROM "Contract" WHERE owner=$1 AND subscription IS NOT NULL AND state NOT IN ('canceled','incomplete_expired')`,
      [owner],
    );
    if (existing.length) return json({}, 409);
    const rows = await query('SELECT id,config FROM "Tier"');
    const chosen = rows.find((t) => t.id === tier);
    const config = chosen ? plan.parse(chosen.config) : undefined;
    if (rows.length && !config) return json({}, 400);
    const price =
      mode === "monthly"
        ? process.env.STRIPE_TEST_MONTHLY
        : process.env.STRIPE_TEST_ANNUAL;
    if (!price && !config) return json({}, 503);
    const days =
      config?.trial ??
      z.coerce
        .number()
        .int()
        .min(0)
        .max(730)
        .parse(process.env.STRIPE_TRIAL_DAYS || 0);
    const metadata = { owner, ...(config && tier ? { tier } : {}) };
    const checkout = await stripe.checkout.sessions.create(
      {
        mode: "subscription",
        customer: record?.customer,
        metadata,
        subscription_data: {
          metadata,
          trial_period_days: !record && days ? days : undefined,
        },
        line_items: config
          ? [
              {
                price_data: {
                  currency: config.currency,
                  unit_amount: config[mode],
                  product_data: { name: tier! },
                  recurring: {
                    interval: mode === "monthly" ? "month" : "year",
                  },
                },
                quantity: 1,
              },
            ]
          : [{ price, quantity: 1 }],
        success_url: url,
        cancel_url: url,
      },
      { idempotencyKey: owner + "-" + parsed.data.request },
    );
    return json({ url: checkout.url });
  } catch {
    return json({}, 503);
  }
}
