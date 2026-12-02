// One-time Stripe setup for Soccer IQ Lab. Run once per mode (test, then live):
//
//   STRIPE_SECRET_KEY=sk_test_... node scripts/stripe-setup.mjs https://app.thesocceriqlab.com
//
// Creates (or reuses) the product + $7.99/month price, the webhook endpoint, and
// the customer billing portal (cancel / change card / receipts). Prints the env
// vars to add in Vercel. Safe to re-run: it finds what already exists.
import Stripe from "stripe";

const key = process.env.STRIPE_SECRET_KEY;
const site = (process.argv[2] || "https://app.thesocceriqlab.com").replace(/\/$/, "");
if (!key) { console.error("Set STRIPE_SECRET_KEY first."); process.exit(1); }
const stripe = new Stripe(key);
const mode = /^(sk|rk)_live_/.test(key) ? "LIVE" : "TEST";

// Product + monthly ($7.99) and annual ($79.99 — two months free) prices
const lookup = async (key) => (await stripe.prices.list({ lookup_keys: [key], limit: 1 })).data[0];
let price = await lookup("siq_monthly_799");
let annual = await lookup("siq_annual_7999");
let productId = price?.product ?? annual?.product;
if (!productId) {
  productId = (await stripe.products.create({
    name: "Soccer IQ Lab",
    description: "Lessons, live games and rondos that train a player's soccer brain. Billed per player.",
  })).id;
}
if (!price) {
  price = await stripe.prices.create({
    product: productId, currency: "usd", unit_amount: 799,
    recurring: { interval: "month" }, lookup_key: "siq_monthly_799", nickname: "Monthly — per player",
  });
}
if (!annual) {
  annual = await stripe.prices.create({
    product: productId, currency: "usd", unit_amount: 7999,
    recurring: { interval: "year" }, lookup_key: "siq_annual_7999", nickname: "Annual — per player",
  });
}

// Webhook
const url = `${site}/api/billing/webhook`;
const events = ["checkout.session.completed", "customer.subscription.created", "customer.subscription.updated", "customer.subscription.deleted"];
const existing = (await stripe.webhookEndpoints.list({ limit: 100 })).data.find((w) => w.url === url);
let secret = null;
if (existing) {
  await stripe.webhookEndpoints.update(existing.id, { enabled_events: events });
  console.log(`Webhook already exists (${existing.id}). Its signing secret is shown in the Stripe dashboard → Developers → Webhooks.`);
} else {
  const wh = await stripe.webhookEndpoints.create({ url, enabled_events: events, description: "Soccer IQ Lab subscriptions" });
  secret = wh.secret;
}

// Customer portal: cancel at period end, update card, see invoices.
const portals = (await stripe.billingPortal.configurations.list({ limit: 10 })).data;
if (!portals.some((p) => p.is_default && p.active)) {
  await stripe.billingPortal.configurations.create({
    business_profile: { headline: "Soccer IQ Lab — manage your subscription" },
    default_return_url: `${site}/subscribe`,
    features: {
      subscription_cancel: { enabled: true, mode: "at_period_end" },
      payment_method_update: { enabled: true },
      subscription_update: { enabled: true, default_allowed_updates: ["price"], proration_behavior: "create_prorations",
        products: [{ product: typeof productId === "string" ? productId : productId.id, prices: [price.id, annual.id] }] },
      invoice_history: { enabled: true },
      customer_update: { enabled: true, allowed_updates: ["email", "name"] },
    },
  });
}

console.log(`\n✓ Stripe ${mode} mode is set up. Add these in Vercel → Settings → Environment Variables:\n`);
console.log(`STRIPE_SECRET_KEY=${key.slice(0, 8)}…   (the key you just used)`);
console.log(`STRIPE_PRICE_ID=${price.id}`);
console.log(`STRIPE_PRICE_ID_ANNUAL=${annual.id}`);
console.log(`STRIPE_WEBHOOK_SECRET=${secret ?? "(copy from Stripe dashboard → Webhooks)"}`);
