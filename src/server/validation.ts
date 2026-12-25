import { design } from "@/lib/loyalty/model";
import { z } from "zod";
import { colors, products, sizes } from "@/catalog";

const text = (max: number) => z.string().trim().min(1).max(max);
const email = z.email().max(254).toLowerCase();
const id = z.uuid();
const sku = z.string().refine((key) => products.some((p) => p.id === key));
const item = z
  .strictObject({
    id: sku,
    qty: z.int().min(1).max(10000),
    size: z.enum(["", ...sizes]),
    color: z.enum(colors),
    x: z.int().min(25).max(75),
    y: z.int().min(30).max(70),
    scale: z.int().min(5).max(40),
    logo: z
      .string()
      .max(140000)
      .regex(/^(?:data:image\/png;base64,iVBORw0KGgo[A-Za-z0-9+/]+=*|)$/),
  })
  .refine((i) => i.id.startsWith("wear") === Boolean(i.size));
const credentials = { email, password: z.string().min(12).max(128) };
const company = text(80);
export const input = z.discriminatedUnion("action", [
  z.strictObject({
    action: z.literal("loyalty"),
    owner: id,
    document: design,
    requestId: id,
  }),
  z.strictObject({ action: z.literal("register"), ...credentials, company }),
  z.strictObject({ action: z.literal("login"), ...credentials }),
  z.strictObject({ action: z.literal("logout") }),
  z.strictObject({
    action: z.literal("profile"),
    company,
    phone: z.string().trim().max(30),
  }),
  z.strictObject({
    action: z.literal("quote"),
    company,
    email,
    consent: z.literal(true),
    items: z.array(item).min(1).max(20),
    details: text(1000),
  }),
  z.strictObject({ action: z.literal("subscription"), plan: text(100) }),
  z.strictObject({ action: z.literal("withdraw"), id }),
  z.strictObject({ action: z.literal("review"), id }),
  z.strictObject({ action: z.literal("revoke"), id }),
  z.strictObject({
    action: z.literal("decide"),
    id,
    revision: z.int().positive(),
    accept: z.boolean(),
  }),
  z.strictObject({
    action: z.literal("offer"),
    id,
    revision: z.int().nonnegative(),
    cents: z.int().positive().max(99999999),
  }),
  z.strictObject({ action: z.literal("design"), item }),
  z.strictObject({ action: z.literal("card"), label: text(60) }),
  z.strictObject({
    action: z.literal("points"),
    requestId: id.optional(),
    id,
    delta: z.int().min(-10000).max(10000).refine(Boolean),
    reason: text(80),
  }),
  z.strictObject({
    action: z.literal("lead"),
    id,
    stage: z.enum(["new", "contacted", "closed"]),
  }),
  z.strictObject({
    action: z.literal("supplier"),
    company,
    email,
    id: id.optional(),
  }),
  z.strictObject({
    action: z.literal("product"),
    id: sku,
    active: z.boolean(),
    unit: z.int().positive().max(99999999).nullable(),
    supplier: id.nullable(),
  }),
  z.strictObject({ action: z.literal("order"), id, supplier: id.nullable() }),
  z.strictObject({
    action: z.literal("track"),
    id,
    stage: z.enum(["confirmed", "production", "shipped", "delivered"]),
    tracking: z.string().trim().max(100),
  }),
  z.strictObject({
    action: z.literal("invoice"),
    id,
    cents: z.int().positive().max(99999999),
    deposit: z.boolean(),
  }),
  z.strictObject({ action: z.literal("client"), id, company }),
]);
