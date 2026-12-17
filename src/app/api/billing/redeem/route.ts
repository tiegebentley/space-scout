// Redeem an in-app promo code for the signed-in user.
//   POST { code } → { ok: true, message } | { error }
// A "lifetime" code gives free access forever (profiles.comped = true).
// A "discount" code is only checked here → { ok, kind: "discount", code, label };
// the Plan page then passes it to checkout, where Stripe applies and counts it.
import { NextResponse } from "next/server";
import { getSupabaseServer } from "@/lib/supabase/server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { accessFor } from "@/lib/billing";
import { syncUser } from "@/lib/newsletter";
import { describeDiscount, discountRedeemed, loadCodes, normCode, saveCodes, usesLeft } from "@/lib/promoCodes";

const bad = (msg: string, status = 400) => NextResponse.json({ error: msg }, { status });

export async function POST(req: Request) {
  const sb = await getSupabaseServer();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return bad("Please sign in first.", 401);
  const { code: raw } = (await req.json().catch(() => ({}))) as { code?: string };
  const code = normCode(String(raw ?? ""));
  if (!code) return bad("Enter a code.");

  const { codes } = await loadCodes();
  const c = codes.find((x) => normCode(x.code) === code);
  if (!c || !c.active) return bad("That code isn't valid. Check the spelling and try again.");
  if (c.type === "discount") {
    if ((!c.stripePromoId && !c.freeDays) || usesLeft(c, await discountRedeemed(c)) <= 0) return bad("That code has already been used.");
    if (c.freeDays && c.uses.some((u) => u.uid === user.id)) return bad("You've already used this code.");
    const label = describeDiscount(c);
    return NextResponse.json({ ok: true, kind: "discount", code: c.code, label,
      message: c.freeDays
        ? `Code applied: ${label}. Pick a plan below: you won't be charged until your free time is up, and you can cancel before then.`
        : `Code applied: ${label}. Pick a plan below and the discount is taken off at checkout.` });
  }
  if (c.uses.some((u) => u.uid === user.id)) return bad("You've already used this code.");
  if (usesLeft(c) <= 0) return bad("That code has already been used.");

  const access = await accessFor(user.id);
  if (access.status === "comped" || access.status === "staff") return bad("Your account already has free access, so you don't need a code.");
  if (access.status === "paid" && access.via !== "team") {
    return bad("You already have a paid plan. Cancel it in Manage billing first, or email marcus@thesocceriqlab.com and we'll switch it for you.");
  }

  // Claim the use first, then grant access (a failed grant gives the use back).
  c.uses.push({ uid: user.id, email: user.email ?? undefined, at: new Date().toISOString() });
  const saveErr = await saveCodes(codes);
  if (saveErr) { console.error("[redeem] save", saveErr); return bad("Couldn't redeem the code right now. Please try again.", 500); }
  const { error } = await getSupabaseAdmin().from("profiles").update({ comped: true }).eq("id", user.id);
  if (error) {
    console.error("[redeem] comp", error.message);
    c.uses = c.uses.filter((u) => u.uid !== user.id); await saveCodes(codes);
    return bad("Couldn't redeem the code right now. Please try again.", 500);
  }
  await syncUser(user.id, user.email); // newsletter Plan label → comped
  return NextResponse.json({ ok: true, message: "Code applied: you have free lifetime access. Enjoy!" });
}
