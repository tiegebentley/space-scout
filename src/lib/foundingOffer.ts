import "server-only";
// Founding-member offer for people who sent the trial feedback form:
// the yearly plan at $49.99 instead of $79.99 ($30 off, every year, for as long
// as they stay subscribed). Each person gets their own one-use Stripe promotion
// code on the shared "siq-founding-annual" coupon, which only applies to the
// yearly plan's product. The code is remembered in app_metadata.siq.founding_code.
import { randomInt } from "crypto";
import { stripe, priceIdFor, ANNUAL_CENTS } from "@/lib/billing";
import { getSiqMeta, setSiqMeta } from "@/lib/feedbackStore";

export const FOUNDING_ANNUAL_LABEL = "$49.99";
const COUPON_ID = "siq-founding-annual";
const CODE_DAYS = 60;

async function ensureCoupon(): Promise<boolean> {
  const s = stripe();
  const price = priceIdFor("year");
  if (!s || !price) return false;
  try {
    await s.coupons.retrieve(COUPON_ID);
    return true;
  } catch {
    const p = await s.prices.retrieve(price);
    const product = typeof p.product === "string" ? p.product : p.product.id;
    await s.coupons.create({
      id: COUPON_ID, name: "Founding member (yearly)", amount_off: 3000, currency: "usd",
      duration: "forever", applies_to: { products: [product] },
    });
    return true;
  }
}

/** The person's founding code, creating it the first time. Null if Stripe isn't set up. */
export async function foundingCodeFor(uid: string): Promise<string | null> {
  const meta = await getSiqMeta(uid);
  if (meta.founding_code) return meta.founding_code;
  const s = stripe();
  if (!s || !(await ensureCoupon())) return null;
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  for (let attempt = 0; attempt < 3; attempt++) {
    const code = "FOUNDER-" + Array.from({ length: 6 }, () => chars[randomInt(chars.length)]).join("");
    try {
      await s.promotionCodes.create({
        promotion: { type: "coupon", coupon: COUPON_ID }, code, max_redemptions: 1,
        // Monthly and yearly are prices on ONE product, so the coupon's product limit
        // doesn't keep it off the monthly plan; a $79.99 minimum order does.
        restrictions: { minimum_amount: ANNUAL_CENTS, minimum_amount_currency: "usd" },
        expires_at: Math.floor(Date.now() / 1000) + CODE_DAYS * 86400, metadata: { uid },
      });
      await setSiqMeta(uid, { founding_code: code });
      return code;
    } catch (e) {
      if (attempt === 2) { console.error("[founding] promo code", (e as Error).message); return null; }
    }
  }
  return null;
}
