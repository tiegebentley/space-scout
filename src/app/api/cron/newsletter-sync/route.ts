// Daily newsletter sync (Vercel Cron → vercel.json), protected by CRON_SECRET.
//  1. Every app account → Audience=member, Plan, Role (never re-adds anyone who unsubscribed).
//  2. Every other subscriber (website sign-ups without an account) → Audience=lead.
import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { alertRecentSignups } from "@/lib/signupAlerts";
import { newsletterConfigured, syncUser, upsertSub, bh, type Sub } from "@/lib/newsletter";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const admin = getSupabaseAdmin();
  const users: { id: string; email?: string; created_at?: string; app_metadata?: Record<string, unknown> }[] = [];
  for (let page = 1; ; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    users.push(...data.users);
    if (data.users.length < 1000) break;
  }
  // Backstop for the owner's new sign-up emails (accounts that never opened the home page).
  const signupAlerts = await alertRecentSignups(users);
  if (!newsletterConfigured()) return NextResponse.json({ skipped: "BEEHIIV_* not set", signupAlerts });
  for (const u of users) await syncUser(u.id, u.email);

  const appEmails = new Set(users.map((u) => (u.email ?? "").toLowerCase()));
  let leads = 0;
  let cursor: string | undefined;
  for (let n = 0; n < 50; n++) {
    const { body: j } = await bh<{ data: Sub[]; has_more?: boolean; next_cursor?: string }>(
      `/subscriptions?limit=100&expand[]=custom_fields${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""}`);
    for (const s of j.data ?? []) {
      if (appEmails.has(s.email.toLowerCase())) continue;
      const aud = s.custom_fields?.find((f) => f.name === "Audience")?.value;
      if (aud === "lead") continue;
      try { await upsertSub(s.email, { Audience: "lead" }); leads++; } catch (e) { console.error("[newsletter] lead tag failed", (e as Error).message); }
    }
    if (!j.has_more || !j.next_cursor) break;
    cursor = j.next_cursor;
  }
  return NextResponse.json({ members: users.length, newlyLabelledLeads: leads, signupAlerts });
}
