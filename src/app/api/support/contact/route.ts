// "Talk to a person": starts a support conversation with Marcus.
//   POST { name, email, message, page? } → { ok, id, open, nextOpen }
// Public (Help Center and website chat work without signing in); a signed-in
// user's account email is used instead of the typed one. Light per-IP rate limit.
import { NextResponse } from "next/server";
import { getSupabaseServer } from "@/lib/supabase/server";
import { SUPPORT_EMAIL } from "@/data/help/articles";
import { supportOpen, nextOpenLabel } from "@/lib/supportHours";
import { createTicket, notifySupport, emailCustomer, checkImages } from "@/lib/supportStore";

export const dynamic = "force-dynamic";
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const hits = new Map<string, number[]>();
function limited(ip: string) {
  const now = Date.now(), arr = (hits.get(ip) ?? []).filter((t) => now - t < 3600_000);
  arr.push(now); hits.set(ip, arr); if (hits.size > 5000) hits.clear();
  return arr.length > 6;
}

export async function POST(req: Request) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "?";
  if (limited(ip)) return NextResponse.json({ error: `Too many messages. Please email ${SUPPORT_EMAIL} instead.` }, { status: 429 });
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const text = String(b.message ?? "").trim().slice(0, 3000);
  const name = String(b.name ?? "").trim().slice(0, 80) || null;
  let email = String(b.email ?? "").trim().slice(0, 200);
  const page = String(b.page ?? "").slice(0, 200);
  let userId: string | null = null;
  try {
    const { data: { user } } = await (await getSupabaseServer()).auth.getUser();
    if (user?.email) { email = user.email; userId = user.id; }
  } catch { /* not signed in */ }
  let images: string[] = [];
  try { images = checkImages(b.images); } catch (e) { return NextResponse.json({ error: (e as Error).message }, { status: 400 }); }
  if (text.length < 5 && !images.length) return NextResponse.json({ error: "Please tell us a bit more." }, { status: 400 });
  if (!EMAIL_RE.test(email)) return NextResponse.json({ error: "Please enter your email so we can reply." }, { status: 400 });

  const open = supportOpen(), nextOpen = nextOpenLabel();
  let t;
  try { t = await createTicket({ userId, email, name, page, text, images }); }
  catch (e) { console.error("[support] create", (e as Error).message); return NextResponse.json({ error: `We couldn't send that. Please email ${SUPPORT_EMAIL}` }, { status: 500 }); }
  // The conversation is saved in the support inbox either way; the alert email is a bonus.
  await notifySupport(t, open, true);
  await emailCustomer(t, "received", open ? "I'm online now, so you should hear back from me shortly." : `I'm offline right now. I'll reply when I'm back, ${nextOpen}.`);
  return NextResponse.json({ ok: true, id: t.id, token: t.token, open, nextOpen });
}
