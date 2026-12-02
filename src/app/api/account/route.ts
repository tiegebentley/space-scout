// The signed-in user's own account.
//   DELETE → { confirm: "DELETE" }  permanently delete my account
//            (cancels any Stripe subscription first, so nobody is billed again).
// Coach and master accounts can't self-delete here: their teams, schedules and
// lessons need handing over first, which the master does from Manage Users.
import { NextResponse } from "next/server";
import { getSupabaseServer } from "@/lib/supabase/server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { stripe } from "@/lib/billing";
import { unsubscribe, newsletterConfigured } from "@/lib/newsletter";

const bad = (msg: string, status = 400) => NextResponse.json({ error: msg }, { status });

export async function DELETE(req: Request) {
  const sb = await getSupabaseServer();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return bad("Not signed in", 401);
  const body = (await req.json().catch(() => ({}))) as { confirm?: string };
  if (body.confirm !== "DELETE") return bad("Type DELETE to confirm");

  const admin = getSupabaseAdmin();
  const { data: prof } = await admin.from("profiles").select("role").eq("id", user.id).single();
  if (prof?.role === "coach" || prof?.role === "master") {
    return bad("Coach and admin accounts can't be deleted here — ask the program admin to remove you from Manage Users.");
  }

  // Stop billing first: cancel every live subscription immediately.
  const s = stripe();
  const { data: subs } = await admin.from("subscriptions").select("id, status").eq("user_id", user.id);
  for (const sub of subs ?? []) {
    if (!["active", "trialing", "past_due", "unpaid", "incomplete"].includes(sub.status as string)) continue;
    if (!s) return bad("Can't cancel your subscription right now — please try again shortly.", 503);
    try { await s.subscriptions.cancel(sub.id as string); }
    catch (e) {
      const msg = (e as Error).message;
      if (!/No such subscription|canceled/i.test(msg)) return bad("Couldn't cancel your subscription — please try again or use Manage billing first.", 502);
    }
  }

  // A deleted account comes off the newsletter too.
  if (newsletterConfigured() && user.email) await unsubscribe(user.email).catch((e) => console.error("[newsletter] unsubscribe on delete", e));
  await admin.from("siq_team_members").delete().eq("user_id", user.id);
  const { error } = await admin.auth.admin.deleteUser(user.id); // profile, progress, lessons cascade
  if (error) return bad(error.message, 500);
  await sb.auth.signOut().catch(() => {});
  return NextResponse.json({ ok: true });
}
