// Master-only promo code management (the /admin/codes page).
//   GET  → { codes }
//   POST { action: "create", code?, maxUses: number | null, note? } → { codes, created }
//        { action: "active", code, active: boolean }                → { codes }
import { NextResponse } from "next/server";
import { getSupabaseServer } from "@/lib/supabase/server";
import { genCode, loadCodes, normCode, saveCodes, type PromoCode } from "@/lib/promoCodes";

const bad = (msg: string, status = 400) => NextResponse.json({ error: msg }, { status });

async function masterId(): Promise<string | null> {
  const sb = await getSupabaseServer();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return null;
  const { data: p } = await sb.from("profiles").select("role").eq("id", user.id).single();
  return p?.role === "master" ? user.id : null;
}

export async function GET() {
  if (!(await masterId())) return bad("Master only", 403);
  return NextResponse.json({ codes: (await loadCodes()).codes });
}

export async function POST(req: Request) {
  const uid = await masterId();
  if (!uid) return bad("Master only", 403);
  const body = (await req.json().catch(() => ({}))) as { action?: string; code?: string; maxUses?: number | null; note?: string; active?: boolean };
  const { codes } = await loadCodes();

  if (body.action === "create") {
    let code = body.code ? normCode(body.code) : genCode();
    if (!/^[A-Z0-9-]{4,32}$/.test(code)) return bad("Codes can use letters, numbers and dashes (4 to 32 characters).");
    while (!body.code && codes.some((c) => normCode(c.code) === code)) code = genCode();
    if (codes.some((c) => normCode(c.code) === code)) return bad("That code already exists.");
    const maxUses = body.maxUses == null ? null : Math.floor(Number(body.maxUses));
    if (maxUses != null && !(maxUses >= 1 && maxUses <= 10000)) return bad("Uses must be between 1 and 10,000, or unlimited.");
    const created: PromoCode = { code, type: "lifetime", maxUses, uses: [], active: true, note: body.note?.slice(0, 200) || undefined, createdAt: new Date().toISOString() };
    codes.unshift(created);
    const err = await saveCodes(codes, uid);
    if (err) return bad(err, 500);
    return NextResponse.json({ codes, created });
  }
  if (body.action === "active") {
    const c = codes.find((x) => normCode(x.code) === normCode(String(body.code ?? "")));
    if (!c) return bad("Unknown code");
    c.active = !!body.active;
    const err = await saveCodes(codes, uid);
    if (err) return bad(err, 500);
    return NextResponse.json({ codes });
  }
  return bad("Unknown action");
}
