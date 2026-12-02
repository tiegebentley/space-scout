// Daily newsletter sync (Vercel Cron → vercel.json), protected by CRON_SECRET.
//  1. Every app account → Audience=member, Plan, Role (never re-adds anyone who unsubscribed).
//  2. Every other subscriber (website sign-ups without an account) → Audience=lead.
import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { newsletterConfigured, syncUser, upsertSub, type Sub } from "@/lib/newsletter";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!newsletterConfigured()) return NextResponse.json({ skipped: "BEEHIIV_* not set" });

  const admin = getSupabaseAdmin();
  const users: { id: string; email?: string }[] = [];
  for (let page = 1; ; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    users.push(...data.users);
    if (data.users.length < 1000) break;
  }
  for (const u of users) await syncUser(u.id, u.email);

  const appEmails = new Set(users.map((u) => (u.email ?? "").toLowerCase()));
  let leads = 0;
  const pub = `https://api.beehiiv.com/v2/publications/${process.env.BEEHIIV_PUBLICATION_ID}`;
  for (let page = 1; page <= 50; page++) {
    const r = await fetch(`${pub}/subscriptions?limit=100&page=${page}&expand[]=custom_fields`, {
      headers: { Authorization: `Bearer ${process.env.BEEHIIV_API_KEY}` }, cache: "no-store",
    });
    if (!r.ok) break;
    const j = (await r.json()) as { data: Sub[]; total_pages?: number };
    for (const s of j.data ?? []) {
      if (appEmails.has(s.email.toLowerCase())) continue;
      const aud = s.custom_fields?.find((f) => f.name === "Audience")?.value;
      if (aud === "lead") continue;
      try { await upsertSub(s.email, { Audience: "lead" }); leads++; } catch (e) { console.error("[newsletter] lead tag failed", (e as Error).message); }
    }
    if (!j.total_pages || page >= j.total_pages) break;
  }
  return NextResponse.json({ members: users.length, newlyLabelledLeads: leads });
}
