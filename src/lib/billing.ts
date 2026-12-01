import "server-only";
// Billing: free trial + Stripe subscriptions.
//
// Access rules live in the database (public.siq_access, migration 0004) so the
// proxy, API routes and admin page all agree. Stripe is the source of truth for
// subscriptions; the webhook mirrors them into public.subscriptions.
//
// Env:
//   STRIPE_SECRET_KEY       sk_test_… / sk_live_…
//   STRIPE_PRICE_ID         the $7.99/month price (scripts/stripe-setup.mjs creates it)
//   STRIPE_PRICE_ID_ANNUAL  the $79.99/year price (optional — annual is hidden without it)
//   STRIPE_WEBHOOK_SECRET   whsec_… for /api/billing/webhook
import Stripe from "stripe";
import { getSupabaseAdmin } from "@/lib/supabase/admin";

export type AccessStatus = "staff" | "comped" | "paid" | "trial" | "expired" | "unknown";
export interface Access { status: AccessStatus; via?: "self" | "team"; trial_ends_at?: string }

export const PRICE_LABEL = "$7.99";
export const ANNUAL_PRICE_LABEL = "$79.99";
export const MONTHLY_CENTS = 799;
export const ANNUAL_CENTS = 7999;
export type Interval = "month" | "year";
export const priceIdFor = (i: Interval) => (i === "year" ? process.env.STRIPE_PRICE_ID_ANNUAL : process.env.STRIPE_PRICE_ID);
export const annualAvailable = () => !!process.env.STRIPE_PRICE_ID_ANNUAL;

let _stripe: Stripe | null | undefined;
export function stripe(): Stripe | null {
  if (_stripe === undefined) {
    const key = process.env.STRIPE_SECRET_KEY;
    _stripe = key ? new Stripe(key) : null;
  }
  return _stripe;
}
export const billingConfigured = () => !!(process.env.STRIPE_SECRET_KEY && process.env.STRIPE_PRICE_ID);

/** Access for any user (server only). "unknown" if the billing migration isn't applied yet. */
export async function accessFor(uid: string): Promise<Access> {
  const { data, error } = await getSupabaseAdmin().rpc("siq_access", { uid });
  if (error || !data) return { status: "unknown" };
  return data as Access;
}

/** Find or create the Stripe customer for a user and remember it on their profile. */
export async function customerFor(uid: string, email: string | undefined, name?: string | null): Promise<string> {
  const s = stripe()!;
  const admin = getSupabaseAdmin();
  const { data: prof } = await admin.from("profiles").select("stripe_customer_id").eq("id", uid).single();
  if (prof?.stripe_customer_id) return prof.stripe_customer_id as string;
  const c = await s.customers.create({ email, name: name ?? undefined, metadata: { user_id: uid } });
  await admin.from("profiles").update({ stripe_customer_id: c.id }).eq("id", uid);
  return c.id;
}

/** Number of distinct players across a coach's teams (the team plan's seat count, min 1). */
export async function teamSeatCount(coachId: string): Promise<number> {
  const admin = getSupabaseAdmin();
  const { data: teams } = await admin.from("siq_teams").select("id").eq("coach_id", coachId);
  const ids = (teams ?? []).map((t) => t.id as string);
  if (!ids.length) return 1;
  const { data: members } = await admin.from("siq_team_members").select("user_id").in("team_id", ids);
  const uniq = new Set((members ?? []).map((m) => m.user_id as string));
  uniq.delete(coachId);
  return Math.max(1, uniq.size);
}

/** Keep a coach's team subscription quantity equal to their roster (prorated). Best-effort. */
export async function syncTeamSeats(coachId: string): Promise<void> {
  const s = stripe();
  if (!s) return;
  try {
    const { data: subs } = await getSupabaseAdmin().from("subscriptions").select("id, quantity, status")
      .eq("user_id", coachId).eq("kind", "team").in("status", ["active", "trialing", "past_due"]);
    if (!subs?.length) return;
    const seats = await teamSeatCount(coachId);
    for (const row of subs) {
      if (row.quantity === seats) continue;
      const sub = await s.subscriptions.retrieve(row.id as string);
      const item = sub.items.data[0];
      if (!item) continue;
      await s.subscriptions.update(sub.id, { items: [{ id: item.id, quantity: seats }], proration_behavior: "create_prorations" });
      await getSupabaseAdmin().from("subscriptions").update({ quantity: seats, updated_at: new Date().toISOString() }).eq("id", sub.id);
    }
  } catch (e) {
    console.warn("[billing] syncTeamSeats", (e as Error).message);
  }
}

/** Mirror a Stripe subscription into public.subscriptions. */
export async function saveSubscription(sub: Stripe.Subscription): Promise<void> {
  const userId = sub.metadata?.user_id;
  const kind = sub.metadata?.kind === "team" ? "team" : "player";
  if (!userId) { console.warn("[billing] subscription without user_id metadata", sub.id); return; }
  const item = sub.items?.data?.[0];
  // current_period_end moved onto the item in newer API versions.
  const periodEnd = (item as unknown as { current_period_end?: number })?.current_period_end
    ?? (sub as unknown as { current_period_end?: number }).current_period_end;
  const { error } = await getSupabaseAdmin().from("subscriptions").upsert({
    id: sub.id,
    user_id: userId,
    kind,
    status: sub.status,
    quantity: item?.quantity ?? 1,
    billing_interval: item?.price?.recurring?.interval ?? null,
    current_period_end: periodEnd ? new Date(periodEnd * 1000).toISOString() : null,
    cancel_at_period_end: !!sub.cancel_at_period_end,
    stripe_customer_id: typeof sub.customer === "string" ? sub.customer : sub.customer?.id ?? null,
    updated_at: new Date().toISOString(),
  });
  if (error) console.warn("[billing] saveSubscription", error.message);
}
