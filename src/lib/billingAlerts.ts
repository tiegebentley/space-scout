import "server-only";
// Emails the owner when someone subscribes, cancels, comes back, changes plan,
// or a payment fails. Sent from the Stripe webhook after the database is
// updated. A failed email never fails the webhook (Stripe would retry and save
// twice); it's only logged.
//   To: BILLING_ALERT_EMAIL, else FEEDBACK_TO_EMAIL.  From: RESEND_FROM_EMAIL.
import type Stripe from "stripe";
import { Resend } from "resend";

const money = (cents: number | null | undefined, cur = "usd") =>
  cents == null ? "?" : new Intl.NumberFormat("en-US", { style: "currency", currency: cur.toUpperCase() }).format(cents / 100);
const day = (unix: number | null | undefined) =>
  unix ? new Date(unix * 1000).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "America/New_York" }) : "?";

function planLine(sub: Stripe.Subscription): string {
  const item = sub.items?.data?.[0];
  const price = item?.price;
  const per = price?.recurring?.interval === "year" ? "year" : "month";
  const seats = (item?.quantity ?? 1) > 1 ? ` x ${item?.quantity} seats` : "";
  return `${money(price?.unit_amount, price?.currency)}/${per}${seats}`;
}
const periodEnd = (sub: Stripe.Subscription) =>
  sub.cancel_at ?? (sub.items?.data?.[0] as { current_period_end?: number } | undefined)?.current_period_end ?? null;

async function customerEmail(s: Stripe, customer: string | Stripe.Customer | Stripe.DeletedCustomer | null): Promise<string> {
  if (!customer) return "unknown customer";
  if (typeof customer !== "string") return ("email" in customer && customer.email) || customer.id;
  try {
    const c = await s.customers.retrieve(customer);
    return ("email" in c && c.email) || customer;
  } catch { return customer; }
}

/** What happened, as { subject, lines } — or null when the event isn't worth an email. */
export async function describeBillingEvent(s: Stripe, event: Stripe.Event): Promise<{ subject: string; lines: string[] } | null> {
  switch (event.type) {
    case "checkout.session.completed": {
      const cs = event.data.object as Stripe.Checkout.Session;
      if (cs.mode !== "subscription" || !cs.subscription) return null;
      const sub = typeof cs.subscription === "string" ? await s.subscriptions.retrieve(cs.subscription) : cs.subscription;
      const who = cs.customer_details?.email || (await customerEmail(s, cs.customer));
      return { subject: `New subscriber: ${who}`, lines: [`${who} subscribed.`, `Plan: ${planLine(sub)}`, `Status: ${sub.status}`, `Paid today: ${money(cs.amount_total, cs.currency ?? "usd")}`] };
    }
    case "customer.subscription.updated": {
      const sub = event.data.object as Stripe.Subscription;
      const prev = (event.data.previous_attributes ?? {}) as Partial<Stripe.Subscription>;
      const who = await customerEmail(s, sub.customer);
      if ("cancel_at_period_end" in prev || "cancel_at" in prev) {
        const canceling = sub.cancel_at_period_end || !!sub.cancel_at;
        const wasCanceling = !!prev.cancel_at_period_end || !!prev.cancel_at;
        if (canceling && !wasCanceling) {
          const reason = sub.cancellation_details?.feedback || sub.cancellation_details?.comment;
          return { subject: `Cancellation: ${who}`, lines: [`${who} canceled.`, `Plan: ${planLine(sub)}`, `Access ends: ${day(periodEnd(sub))}`, ...(reason ? [`Reason: ${reason.replace(/_/g, " ")}`] : [])] };
        }
        if (!canceling && wasCanceling) return { subject: `Came back: ${who}`, lines: [`${who} undid their cancellation.`, `Plan: ${planLine(sub)}`] };
      }
      if ("items" in prev) return { subject: `Plan changed: ${who}`, lines: [`${who} changed plan.`, `Now: ${planLine(sub)}`] };
      if ("status" in prev && prev.status !== sub.status && ["past_due", "unpaid", "incomplete_expired"].includes(sub.status))
        return { subject: `Payment problem: ${who}`, lines: [`${who}'s subscription is now ${sub.status.replace("_", " ")}.`, `Plan: ${planLine(sub)}`] };
      if ("status" in prev && prev.status === "trialing" && sub.status === "active")
        return { subject: `Trial converted: ${who}`, lines: [`${who} is now paying.`, `Plan: ${planLine(sub)}`] };
      return null;
    }
    case "customer.subscription.deleted": {
      const sub = event.data.object as Stripe.Subscription;
      const who = await customerEmail(s, sub.customer);
      return { subject: `Subscription ended: ${who}`, lines: [`${who}'s subscription has ended.`, `Plan was: ${planLine(sub)}`] };
    }
    case "invoice.payment_failed": {
      const inv = event.data.object as Stripe.Invoice;
      const who = inv.customer_email || (await customerEmail(s, inv.customer));
      return { subject: `Payment failed: ${who}`, lines: [`A payment of ${money(inv.amount_due, inv.currency)} from ${who} failed.`, `Stripe will retry automatically.`] };
    }
    default:
      return null;
  }
}

export async function sendBillingAlert(s: Stripe, event: Stripe.Event): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY;
  const to = process.env.BILLING_ALERT_EMAIL || process.env.FEEDBACK_TO_EMAIL;
  if (!apiKey || !to) return;
  try {
    const msg = await describeBillingEvent(s, event);
    if (!msg) return;
    const from = process.env.RESEND_FROM_EMAIL || "onboarding@resend.dev";
    const link = "https://dashboard.stripe.com/subscriptions";
    const text = [...msg.lines, "", `Stripe: ${link}`].join("\n");
    const esc = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;");
    const html = `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.5">${msg.lines.map((l) => `<p style="margin:0 0 8px">${esc(l)}</p>`).join("")}<p style="margin:16px 0 0"><a href="${link}">Open Stripe</a></p></div>`;
    const { error } = await new Resend(apiKey).emails.send({ from: `Soccer IQ Lab <${from}>`, to, subject: `Soccer IQ Lab: ${msg.subject}`, html, text });
    if (error) console.error("[billing-alert] resend error", error);
  } catch (e) {
    console.error("[billing-alert] failed", (e as Error).message);
  }
}
