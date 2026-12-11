// The signed-in user's own newsletter membership.
//   GET                                  → { configured, subscribed }
//   POST { action: "sync" }              → add/refresh me on the list (never re-adds after an unsubscribe)
//   POST { action: "set", subscribed }   → my explicit on/off switch from the Account page
import { NextResponse } from "next/server";
import { getSupabaseServer } from "@/lib/supabase/server";
import { alertNewSignup } from "@/lib/signupAlerts";
import { newsletterConfigured, findSub, syncUser, upsertSub, unsubscribe, labelsFor } from "@/lib/newsletter";

export const dynamic = "force-dynamic";
const bad = (msg: string, status = 400) => NextResponse.json({ error: msg }, { status });

async function me() {
  const sb = await getSupabaseServer();
  const { data: { user } } = await sb.auth.getUser();
  return user;
}

export async function GET() {
  const user = await me();
  if (!user?.email) return bad("Not signed in", 401);
  if (!newsletterConfigured()) return NextResponse.json({ configured: false, subscribed: false });
  try {
    const s = await findSub(user.email);
    return NextResponse.json({ configured: true, subscribed: s?.status === "active" });
  } catch {
    return bad("Couldn't reach the newsletter service right now.", 502);
  }
}

export async function POST(req: Request) {
  const user = await me();
  if (!user?.email) return bad("Not signed in", 401);
  const body = (await req.json().catch(() => ({}))) as { action?: string; subscribed?: boolean };
  // First app open of a new account: tell the owner someone signed up (once per account).
  if (body.action === "sync") await alertNewSignup(user.id);
  if (!newsletterConfigured()) return NextResponse.json({ ok: true, configured: false });
  if (body.action === "sync") {
    await syncUser(user.id, user.email);
    return NextResponse.json({ ok: true });
  }
  if (body.action === "set") {
    try {
      if (body.subscribed) {
        const labels = await labelsFor(user.id, user.email);
        await upsertSub(user.email, labels ?? { Audience: "member" }, { reactivate: true, medium: "account_page" });
      } else {
        await unsubscribe(user.email);
      }
      return NextResponse.json({ ok: true, subscribed: !!body.subscribed });
    } catch {
      return bad("Couldn't update your newsletter setting — please try again.", 502);
    }
  }
  return bad("Unknown action");
}
