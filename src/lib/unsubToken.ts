import "server-only";
// Signed one-click unsubscribe links for newsletter emails. The token is an HMAC of the
// lower-cased address, so a link only works for the address it was made for.
// Env: NEWSLETTER_UNSUB_SECRET (the send script signs with the same secret).
import { createHmac, timingSafeEqual } from "crypto";

export const unsubToken = (email: string) =>
  createHmac("sha256", process.env.NEWSLETTER_UNSUB_SECRET || "").update(email.trim().toLowerCase()).digest("base64url").slice(0, 32);

export function verifyUnsub(email: string | null | undefined, token: string | null | undefined) {
  if (!process.env.NEWSLETTER_UNSUB_SECRET || !email || !token) return false;
  const a = Buffer.from(unsubToken(email)), b = Buffer.from(token);
  return a.length === b.length && timingSafeEqual(a, b);
}
