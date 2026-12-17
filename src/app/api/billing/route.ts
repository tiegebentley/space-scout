// Billing API for the signed-in user.
//   GET  → { access, configured, priceLabel, role, subscription, teamSeats }
//   POST → { action: "checkout", plan: "player" | "team", interval?: "month" | "year" } → { url }  (Stripe Checkout)
//        → { action: "portal" } → { url }                             (Stripe billing portal: cancel, card, invoices)
import { NextResponse } from "next/server";
import { loadCodes, normCode, saveCodes, usesLeft } from "@/lib/promoCodes";
import { getSupabaseServer } from "@/lib/supabase/server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { accessFor, annualAvailable, ANNUAL_PRICE_LABEL, billingConfigured, customerFor, PRICE_LABEL, priceIdFor, stripe, teamSeatCount, type Interval } from "@/lib/billing";

const bad = (msg: string, status = 400) => NextResponse.json({ error: msg }, { status });
const origin = (req: Request) => {
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  const proto = req.headers.get("x-forwarded-proto") ?? "https";
  return host ? `${proto}://${host}` : new URL(req.url).origin;
};

async function me() {
  const sb = await getSupabaseServer();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return null;
  const admin = getSupabaseAdmin();
  const { data: prof } = await admin.from("profiles").select("role, display_name").eq("id", user.id).single();
  // Separate query: this column only exists once the billing migration has run.
  const { data: bill } = await admin.from("profiles").select("stripe_customer_id").eq("id", user.id).single();
  return { id: user.id, email: user.email, role: (prof?.role as string) ?? "player", name: prof?.display_name as string | null, customer: (bill?.stripe_customer_id as string | undefined) ?? null };
}

export async function GET() {
  const u = await me();
  if (!u) return bad("Not signed in", 401);
  const access = await accessFor(u.id);
  const { data: subs } = await getSupabaseAdmin().from("subscriptions")
    .select("id, kind, status, quantity, current_period_end, cancel_at_period_end, billing_interval")
    .eq("user_id", u.id).order("updated_at", { ascending: false });
  const live = (subs ?? []).find((s) => ["active", "trialing", "past_due"].includes(s.status as string)) ?? null;
  return NextResponse.json({
    access,
    configured: billingConfigured(),
    priceLabel: PRICE_LABEL,
    annualPriceLabel: annualAvailable() ? ANNUAL_PRICE_LABEL : null,
    role: u.role,
    subscription: live,
    hasCustomer: !!u.customer,
    teamSeats: u.role === "coach" || u.role === "master" ? await teamSeatCount(u.id) : null,
  });
}

export async function POST(req: Request) {
  try {
    return await handlePost(req);
  } catch (e) {
    console.error("[billing]", (e as Error).message);
    return bad("Payment service error — please try again in a minute.", 502);
  }
}

async function handlePost(req: Request) {
  const u = await me();
  if (!u) return bad("Not signed in", 401);
  const body = (await req.json().catch(() => ({}))) as { action?: string; plan?: string; interval?: string; promoCode?: string };
  const s = stripe();
  if (!s || !billingConfigured()) return bad("Payments aren't switched on yet — check back soon.", 503);

  if (body.action === "portal") {
    if (!u.customer) return bad("No billing account yet");
    const portal = await s.billingPortal.sessions.create({ customer: u.customer, return_url: `${origin(req)}/subscribe` });
    return NextResponse.json({ url: portal.url });
  }

  if (body.action === "checkout") {
    const plan = body.plan === "team" ? "team" : "player";
    const interval: Interval = body.interval === "year" ? "year" : "month";
    const price = priceIdFor(interval);
    if (!price) return bad("Annual billing isn't available yet — choose monthly.");
    if (plan === "team" && !(u.role === "coach" || u.role === "master")) return bad("Team plans are for coaches");
    if (plan === "player" && u.role !== "player") return bad("Coaches don't need a player subscription");

    // Don't double-subscribe.
    const { data: existing } = await getSupabaseAdmin().from("subscriptions").select("id")
      .eq("user_id", u.id).eq("kind", plan).in("status", ["active", "trialing", "past_due"]).limit(1);
    if (existing?.length) return bad("You already have this subscription — use Manage billing.");

    const customer = await customerFor(u.id, u.email, u.name);
    const quantity = plan === "team" ? await teamSeatCount(u.id) : 1;
    // Paying during the free trial keeps the remaining trial days: billing starts when the trial ends.
    const access = await accessFor(u.id);
    let trialEnd: number | undefined;
    if (plan === "player" && access.status === "trial" && access.trial_ends_at) {
      const t = Math.floor(new Date(access.trial_ends_at).getTime() / 1000);
      if (t - Date.now() / 1000 > 48 * 3600) trialEnd = t; // Stripe needs ≥ 48h of trial
    }
    // A discount code redeemed on the Plan page is applied for them (Stripe won't take
    // both a pre-applied discount and its own code box, so it's one or the other).
    let promoId: string | undefined;
    if (body.promoCode) {
      const store = await loadCodes();
      const c = store.codes.find((x) => x.type === "discount" && normCode(x.code) === normCode(body.promoCode!));
      if (!c || !c.active || (!c.stripePromoId && !c.freeDays)) return bad("That discount code isn't valid any more. Remove it and try again.");
      if (c.freeDays) {
        // Free time before the first charge: added on top of whatever app trial is left.
        // One free month per person: someone who used it before and has had a subscription since can't use it again.
        if (c.uses.some((x) => x.uid === u.id)) {
          const { data: past } = await getSupabaseAdmin().from("subscriptions").select("id").eq("user_id", u.id).limit(1);
          if (past?.length) return bad("You've already used this code.");
        }
        if (usesLeft(c) <= 0) return bad("That code has already been used.");
        const base = Math.max(Math.floor(Date.now() / 1000), trialEnd ?? 0);
        trialEnd = base + c.freeDays * 86400;
        if (!c.uses.some((x) => x.uid === u.id)) { c.uses.push({ uid: u.id, email: u.email ?? undefined, at: new Date().toISOString() }); await saveCodes(store.codes); }
      }
      else promoId = c.stripePromoId;
      if (c.yearlyOnly && interval !== "year") return bad(`The ${c.code} code is for the yearly plan. Choose Yearly to use it.`);
    }
    const meta = { user_id: u.id, kind: plan, interval };
    const session = await s.checkout.sessions.create({
      mode: "subscription",
      customer,
      client_reference_id: u.id,
      line_items: [{ price, quantity }],
      subscription_data: { metadata: meta, ...(trialEnd ? { trial_end: trialEnd } : {}) },
      metadata: meta,
      ...(promoId ? { discounts: [{ promotion_code: promoId }] } : { allow_promotion_codes: true }),
      success_url: `${origin(req)}/subscribe?success=1`,
      cancel_url: `${origin(req)}/subscribe?canceled=1`,
    });
    return NextResponse.json({ url: session.url });
  }

  return bad("Unknown action");
}
