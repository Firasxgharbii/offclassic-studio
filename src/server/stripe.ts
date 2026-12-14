import Stripe from "stripe";

// Intentionally no network call or payment endpoint.
export function testGateway() {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key?.startsWith("sk_test_")) throw Error("Sandbox key required");
  return new Stripe(key);
}
export function draft(invoice: {
  id: string;
  cents: number;
  deposit: boolean;
}) {
  if (!Number.isSafeInteger(invoice.cents) || invoice.cents <= 0)
    throw Error("Invalid CAD amount");
  return {
    currency: "cad",
    amount: invoice.cents,
    metadata: {
      invoice: invoice.id,
      kind: invoice.deposit ? "deposit" : "balance",
    },
  } satisfies Stripe.PaymentIntentCreateParams;
}
