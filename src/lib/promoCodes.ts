import "server-only";
// In-app promo codes (redeemed on the Plan page, managed at /admin/codes). Two kinds:
//   • "lifetime"  free access forever (sets profiles.comped, the same flag as the
//                 admin "Give free access" button). Tracked here.
//   • "discount"  N% off a paid plan, for the first payment, the first few months
//                 or every payment. Backed by a Stripe coupon + promotion code with
//                 the same text, applied to Stripe Checkout. Stripe counts the uses.
// Stripe coupons can't be changed once made, so editing a discount's amount, length
// or uses swaps in a fresh coupon/promotion code under the same code text.
//
// Stored as ONE unpublished custom_lessons row ("settings:promo-codes") owned by
// the master: RLS keeps it unreadable to everyone else, and only the server
// (service role) reads or writes it.
import { randomInt } from "crypto";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { stripe, priceIdFor, ANNUAL_CENTS } from "@/lib/billing";

export const PROMO_ID = "settings:promo-codes";

export interface PromoUse { uid: string; email?: string; at: string }
export type Duration = "once" | "repeating" | "forever";
export interface PromoCode {
  code: string;
  type: "lifetime" | "discount";
  maxUses: number | null;   // null = unlimited
  uses: PromoUse[];         // lifetime redemptions (discount uses live in Stripe)
  active: boolean;
  note?: string;
  createdAt: string;
  // discount only
  percentOff?: number;
  freeDays?: number;        // free days before the first charge (no Stripe coupon; added to the subscription's trial)
  amountOffCents?: number;  // fixed amount off instead of a percentage (e.g. the founding price)
  yearlyOnly?: boolean;     // only applies to the yearly plan
  duration?: Duration;
  months?: number;          // with duration "repeating"
  stripeCouponId?: string;
  stripePromoId?: string;
  usedBefore?: number;      // redemptions on promotion codes this one replaced
  redeemed?: number;        // filled in for the admin list (not stored)
}

export const normCode = (s: string) => s.trim().toUpperCase().replace(/\s+/g, "");

// Easy to read aloud and type: no 0/O, 1/I/L.
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export function genCode(prefix = "LIFETIME"): string {
  let s = "";
  for (let i = 0; i < 6; i++) s += ALPHABET[randomInt(ALPHABET.length)];
  return `${prefix}-${s}`;
}

export async function loadCodes(): Promise<{ codes: PromoCode[]; exists: boolean }> {
  const { data } = await getSupabaseAdmin().from("custom_lessons").select("data").eq("id", PROMO_ID).maybeSingle();
  const codes = (data?.data as { codes?: PromoCode[] } | undefined)?.codes;
  return { codes: Array.isArray(codes) ? codes : [], exists: !!data };
}

/** Save the whole list. `ownerId` (the master) is needed only when the row is first created. */
export async function saveCodes(codes: PromoCode[], ownerId?: string): Promise<string | null> {
  const admin = getSupabaseAdmin();
  const clean = codes.map(({ redeemed: _r, ...c }) => c); // eslint-disable-line @typescript-eslint/no-unused-vars
  const data = { kind: "promo-codes", codes: clean };
  const { error } = ownerId
    ? await admin.from("custom_lessons").upsert({ id: PROMO_ID, owner_id: ownerId, is_published: false, data }, { onConflict: "id" })
    : await admin.from("custom_lessons").update({ data }).eq("id", PROMO_ID);
  return error?.message ?? null;
}

export const usesLeft = (c: PromoCode, redeemed = c.uses.length) => (c.maxUses == null ? Infinity : Math.max(0, c.maxUses - redeemed));

/** Plain-English discount, e.g. "50% off the first 3 months". */
export function describeDiscount(c: Pick<PromoCode, "percentOff" | "duration" | "months" | "amountOffCents" | "yearlyOnly" | "freeDays">): string {
  if (c.freeDays) return c.freeDays === 30 ? "your first month free" : `your first ${c.freeDays} days free`;
  if (c.amountOffCents) {
    const off = `$${(c.amountOffCents / 100).toFixed(c.amountOffCents % 100 ? 2 : 0)} off`;
    if (c.yearlyOnly && c.duration === "forever") return `the yearly plan for $${((7999 - c.amountOffCents) / 100).toFixed(2)} a year (${off} every year)`;
    const plan = c.yearlyOnly ? " the yearly plan" : "";
    if (c.duration === "forever") return `${off}${plan} every payment`;
    if (c.duration === "repeating") return `${off}${plan} the first ${c.months} month${c.months === 1 ? "" : "s"}`;
    return `${off}${plan} the first payment`;
  }
  const pct = `${c.percentOff}% off`;
  if (c.duration === "forever") return `${pct} every payment`;
  if (c.duration === "repeating") return `${pct} the first ${c.months} month${c.months === 1 ? "" : "s"}`;
  return `${pct} the first payment`;
}

/** Times a discount code has been used: earlier promotion codes + the current one in Stripe. */
export async function discountRedeemed(c: PromoCode): Promise<number> {
  const s = stripe();
  if (c.freeDays) return c.uses.length; // counted in the app (no Stripe promotion code)
  let now = 0;
  if (s && c.stripePromoId) {
    try { now = (await s.promotionCodes.retrieve(c.stripePromoId)).times_redeemed ?? 0; } catch { /* keep 0 */ }
  }
  return (c.usedBefore ?? 0) + now;
}

/** Make the Stripe coupon (when needed) and a promotion code with this code's text. */
export async function attachStripe(c: PromoCode, newCoupon: boolean, redeemedSoFar = 0): Promise<void> {
  const s = stripe();
  if (!s) throw new Error("Stripe isn't set up, so discount codes can't be created yet.");
  if (newCoupon || !c.stripeCouponId) {
    let appliesTo: { products: string[] } | undefined;
    if (c.yearlyOnly) {
      const price = priceIdFor("year");
      if (!price) throw new Error("The yearly plan isn't set up in Stripe yet.");
      const p = await s.prices.retrieve(price);
      appliesTo = { products: [typeof p.product === "string" ? p.product : p.product.id] };
    }
    const coupon = await s.coupons.create({
      ...(c.amountOffCents ? { amount_off: c.amountOffCents, currency: "usd" } : { percent_off: c.percentOff! }),
      ...(appliesTo ? { applies_to: appliesTo } : {}), duration: c.duration!,
      ...(c.duration === "repeating" ? { duration_in_months: c.months! } : {}),
      name: `${c.code}: ${describeDiscount(c)}`.slice(0, 40),
      metadata: { siq_code: c.code },
    });
    c.stripeCouponId = coupon.id;
  }
  const left = c.maxUses == null ? null : c.maxUses - redeemedSoFar;
  if (left != null && left <= 0) { c.stripePromoId = undefined; return; } // used up: nothing to redeem
  const promo = await s.promotionCodes.create({
    promotion: { type: "coupon", coupon: c.stripeCouponId! }, code: c.code,
    // Monthly and yearly share one Stripe product, so "yearly only" needs a minimum order.
    ...(c.yearlyOnly ? { restrictions: { minimum_amount: ANNUAL_CENTS, minimum_amount_currency: "usd" } } : {}),
    ...(left != null ? { max_redemptions: left } : {}), active: c.active, metadata: { siq_code: c.code },
  });
  c.stripePromoId = promo.id;
}

/** Switch the live Stripe promotion code on/off (best effort). */
export async function setStripeActive(c: PromoCode, active: boolean): Promise<void> {
  const s = stripe();
  if (!s || !c.stripePromoId) return;
  await s.promotionCodes.update(c.stripePromoId, { active });
}
