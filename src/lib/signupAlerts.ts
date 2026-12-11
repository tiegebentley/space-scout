import "server-only";
// Emails the owner when a new account signs up. Fired the first time the new
// account opens the app (the home page's one-time newsletter sync) and, as a
// backstop, by the daily newsletter-sync cron for anyone that missed it.
// Each account is alerted once (app_metadata.signup_alerted).
//   To: SIGNUP_ALERT_EMAIL, else BILLING_ALERT_EMAIL, else FEEDBACK_TO_EMAIL.  From: RESEND_FROM_EMAIL.
import { Resend } from "resend";
import { getSupabaseAdmin } from "@/lib/supabase/admin";

const RECENT_DAYS = 7; // older accounts are never alerted (no surprise floods)

const when = (iso?: string) =>
  iso ? new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: "America/New_York" }) + " ET" : "?";

/** Alert for one account if it's new and hasn't been alerted yet. Never throws. Returns true if an email went out. */
export async function alertNewSignup(uid: string): Promise<boolean> {
  const apiKey = process.env.RESEND_API_KEY;
  const to = process.env.SIGNUP_ALERT_EMAIL || process.env.BILLING_ALERT_EMAIL || process.env.FEEDBACK_TO_EMAIL;
  if (!apiKey || !to) return false;
  try {
    const admin = getSupabaseAdmin();
    const { data } = await admin.auth.admin.getUserById(uid);
    const u = data.user;
    if (!u?.email || u.email.endsWith(".test")) return false;
    const meta = (u.app_metadata ?? {}) as Record<string, unknown>;
    if (meta.signup_alerted) return false;
    if (Date.now() - new Date(u.created_at).getTime() > RECENT_DAYS * 864e5) return false;
    const { data: p } = await admin.from("profiles").select("role, display_name").eq("id", uid).maybeSingle();
    const role = (p?.role as string | undefined) ?? (u.user_metadata?.role as string | undefined) ?? "player";
    if (role === "master") return false;
    const name = (p?.display_name as string | undefined) || (u.user_metadata?.display_name as string | undefined) || "";

    // Claim first so two tabs can't both send.
    await admin.auth.admin.updateUserById(uid, { app_metadata: { ...meta, signup_alerted: new Date().toISOString() } });

    const wantsCoach = u.user_metadata?.signup_as === "coach";
    const lines = [
      `New sign-up: ${name ? `${name} (${u.email})` : u.email}`,
      `Account type: ${role}${wantsCoach && role !== "coach" ? " (asked for coach access: approve on Manage Users)" : ""}`,
      `Signed up: ${when(u.created_at)}`,
      "Their 14-day free trial has started.",
    ];
    const link = "https://app.thesocceriqlab.com/admin";
    const esc = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;");
    const from = process.env.RESEND_FROM_EMAIL || "onboarding@resend.dev";
    const { error } = await new Resend(apiKey).emails.send({
      from: `Soccer IQ Lab <${from}>`, to, subject: `Soccer IQ Lab: new sign-up, ${name || u.email}`,
      text: [...lines, "", `Manage users: ${link}`].join("\n"),
      html: `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.5">${lines.map((l) => `<p style="margin:0 0 8px">${esc(l)}</p>`).join("")}<p style="margin:16px 0 0"><a href="${link}">Open Manage Users</a></p></div>`,
    });
    if (error) { console.error("[signup-alert] resend error", error); return false; }
    return true;
  } catch (e) {
    console.error("[signup-alert] failed", (e as Error).message);
    return false;
  }
}

/** Backstop for the daily cron: alert every recent account that hasn't been alerted. */
export async function alertRecentSignups(users: { id: string; created_at?: string; app_metadata?: Record<string, unknown> }[]): Promise<number> {
  let n = 0;
  for (const u of users) {
    if (u.app_metadata?.signup_alerted) continue;
    if (u.created_at && Date.now() - new Date(u.created_at).getTime() > RECENT_DAYS * 864e5) continue;
    if (await alertNewSignup(u.id)) n++;
  }
  return n;
}
