// Stripe webhook: mirrors subscriptions into the database. Public route (Stripe
// has no session) — authenticity comes from the signature check.
// Events to enable: checkout.session.completed, customer.subscription.created,
// customer.subscription.updated, customer.subscription.deleted (+ invoice.payment_failed
// for failed-payment emails). After saving, the owner gets an email (lib/billingAlerts).
import { NextResponse } from "next/server";
import type Stripe from "stripe";
import { saveSubscription, stripe } from "@/lib/billing";
import { syncUser } from "@/lib/newsletter";
import { sendBillingAlert } from "@/lib/billingAlerts";

export async function POST(req: Request) {
  const s = stripe();
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!s || !secret) return NextResponse.json({ error: "Billing not configured" }, { status: 503 });

  const raw = await req.text();
  let event: Stripe.Event;
  try {
    event = s.webhooks.constructEvent(raw, req.headers.get("stripe-signature") ?? "", secret);
  } catch (e) {
    return NextResponse.json({ error: `Bad signature: ${(e as Error).message}` }, { status: 400 });
  }

  try {
    switch (event.type) {
      case "checkout.session.completed": {
        const cs = event.data.object as Stripe.Checkout.Session;
        if (cs.mode === "subscription" && cs.subscription) {
          const id = typeof cs.subscription === "string" ? cs.subscription : cs.subscription.id;
          await saveSubscription(await s.subscriptions.retrieve(id));
        }
        break;
      }
      case "customer.subscription.created":
      case "customer.subscription.updated":
      case "customer.subscription.deleted":
        await saveSubscription(event.data.object as Stripe.Subscription);
        { const uid = (event.data.object as Stripe.Subscription).metadata?.user_id; if (uid) await syncUser(uid); } // newsletter Plan label
        break;
    }
  } catch (e) {
    console.error("[billing] webhook", event.type, (e as Error).message);
    return NextResponse.json({ error: "Handler failed" }, { status: 500 }); // Stripe retries
  }
  await sendBillingAlert(s, event); // never throws
  return NextResponse.json({ received: true });
}
