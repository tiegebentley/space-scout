import "server-only";
// Newsletter: every app account is a member of the Soccer IQ Lab Beehiiv list
// (the same publication the Newsletter Hub manages), labelled with custom fields
// so Beehiiv segments can target them:
//   Audience  member | lead      (lead = signed up on the website, no app account)
//   Plan      trial | paid | expired | comped | staff
//   Role      player | coach
// Nobody who unsubscribed is ever re-added by a sync — only by turning the
// newsletter back on from their own Account page.
//
// Env: BEEHIIV_API_KEY, BEEHIIV_PUBLICATION_ID. Without them every call is a no-op.
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { accessFor } from "@/lib/billing";

const API = "https://api.beehiiv.com/v2";
const FIELDS = ["Audience", "Plan", "Role"] as const;
type Labels = Partial<Record<(typeof FIELDS)[number] | "First Name", string>>;

export const newsletterConfigured = () => !!(process.env.BEEHIIV_API_KEY && process.env.BEEHIIV_PUBLICATION_ID);
const pub = () => `${API}/publications/${process.env.BEEHIIV_PUBLICATION_ID}`;

// Beehiiv allows ~30 requests a minute; wait and retry when it says slow down.
export async function bh<T = unknown>(path: string, init: RequestInit = {}): Promise<{ status: number; body: T }> {
  let r: Response;
  for (let attempt = 0; ; attempt++) {
    r = await fetch(`${pub()}${path}`, {
      ...init,
      headers: { Authorization: `Bearer ${process.env.BEEHIIV_API_KEY}`, "Content-Type": "application/json", ...(init.headers || {}) },
      cache: "no-store",
    });
    if (r.status !== 429 || attempt >= 6) break;
    const reset = Number(r.headers.get("ratelimit-reset"));
    const wait = reset > 1e9 ? reset * 1000 - Date.now() : (reset || 10) * 1000;
    await new Promise((res) => setTimeout(res, Math.min(Math.max(wait, 2000), 30000) + 250));
  }
  const body = (await r.json().catch(() => ({}))) as T;
  if (!r.ok && r.status !== 404) throw new Error(`Beehiiv ${init.method || "GET"} ${path.split("?")[0]} → ${r.status} ${JSON.stringify(body).slice(0, 200)}`);
  return { status: r.status, body };
}

// Beehiiv silently drops values for custom fields that don't exist yet.
let fieldsReady = false;
async function ensureFields() {
  if (fieldsReady) return;
  const { body } = await bh<{ data: { display: string }[] }>("/custom_fields?limit=100");
  const have = new Set((body.data ?? []).map((f) => f.display));
  for (const f of FIELDS) if (!have.has(f)) await bh("/custom_fields", { method: "POST", body: JSON.stringify({ kind: "string", display: f }) });
  fieldsReady = true;
}

export interface Sub { id: string; email: string; status: string; custom_fields?: { name: string; value: string }[] }

export async function findSub(email: string): Promise<Sub | null> {
  const { status, body } = await bh<{ data: Sub }>(`/subscriptions/by_email/${encodeURIComponent(email.toLowerCase())}?expand[]=custom_fields`);
  return status === 404 ? null : body.data ?? null;
}

const cf = (labels: Labels) => Object.entries(labels).filter(([, v]) => v).map(([name, value]) => ({ name, value }));

/**
 * Add or update one subscriber. With `reactivate` false (syncs) an unsubscribed
 * person only has their labels refreshed; true is for an explicit opt-back-in.
 */
export async function upsertSub(email: string, labels: Labels, opts: { reactivate?: boolean; medium?: string } = {}) {
  await ensureFields();
  const existing = await findSub(email);
  if (existing && !(opts.reactivate && existing.status !== "active")) {
    await bh(`/subscriptions/${existing.id}`, { method: "PATCH", body: JSON.stringify({ custom_fields: cf(labels) }) });
    return existing.status;
  }
  await bh("/subscriptions", {
    method: "POST",
    body: JSON.stringify({
      email, reactivate_existing: !!opts.reactivate, send_welcome_email: false,
      utm_source: "soccer-iq-app", utm_medium: opts.medium ?? "app_signup", custom_fields: cf(labels),
    }),
  });
  return "active";
}

export async function unsubscribe(email: string) {
  const s = await findSub(email);
  if (s && s.status !== "unsubscribed") await bh(`/subscriptions/${s.id}`, { method: "PATCH", body: JSON.stringify({ unsubscribe: true }) });
}

const skipEmail = (e?: string | null) => !e || e.endsWith(".test") || e.endsWith("@spacescout.test");

/** Labels for one app user, or null for accounts that shouldn't be on the list (admins, test accounts). */
export async function labelsFor(uid: string, email: string | undefined | null): Promise<Labels | null> {
  if (skipEmail(email)) return null;
  const { data: p } = await getSupabaseAdmin().from("profiles").select("role, display_name").eq("id", uid).single();
  if (!p || p.role === "master") return null;
  const a = await accessFor(uid);
  const first = String(p.display_name ?? "").trim().split(/\s+/)[0];
  const local = String(email).split("@")[0];
  return {
    Audience: "member",
    Plan: a.status === "unknown" ? "" : a.status,
    Role: p.role === "coach" ? "coach" : "player",
    // Only a real-looking first name (not "jparker621").
    ...(first && first.toLowerCase() !== local.toLowerCase() && !/\d{2,}|[._@]/.test(first) ? { "First Name": first } : {}),
  };
}

/** Sync one app user. Best-effort: never throws. */
export async function syncUser(uid: string, email?: string | null): Promise<void> {
  if (!newsletterConfigured()) return;
  try {
    if (!email) email = (await getSupabaseAdmin().auth.admin.getUserById(uid)).data.user?.email;
    const labels = await labelsFor(uid, email);
    if (labels && email) await upsertSub(email, labels);
  } catch (e) {
    console.error("[newsletter] sync failed", uid, (e as Error).message);
  }
}
