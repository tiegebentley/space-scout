import "server-only";
// In-app promo codes (redeemed on the Plan page, managed at /admin/codes).
// Today one kind: "lifetime" = free access forever (sets profiles.comped, the same
// flag as the admin "Give free access" button). Percent-off codes for paid plans
// are Stripe promotion codes, typed on the Stripe checkout page instead.
//
// Stored as ONE unpublished custom_lessons row ("settings:promo-codes") owned by
// the master: RLS keeps it unreadable to everyone else, and only the server
// (service role) reads or writes it.
import { randomInt } from "crypto";
import { getSupabaseAdmin } from "@/lib/supabase/admin";

export const PROMO_ID = "settings:promo-codes";

export interface PromoUse { uid: string; email?: string; at: string }
export interface PromoCode {
  code: string;
  type: "lifetime";
  maxUses: number | null;   // null = unlimited
  uses: PromoUse[];
  active: boolean;
  note?: string;
  createdAt: string;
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
  const data = { kind: "promo-codes", codes };
  const { error } = ownerId
    ? await admin.from("custom_lessons").upsert({ id: PROMO_ID, owner_id: ownerId, is_published: false, data }, { onConflict: "id" })
    : await admin.from("custom_lessons").update({ data }).eq("id", PROMO_ID);
  return error?.message ?? null;
}

export const usesLeft = (c: PromoCode) => (c.maxUses == null ? Infinity : Math.max(0, c.maxUses - c.uses.length));
