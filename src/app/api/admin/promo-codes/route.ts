// Master-only promo code management (the /admin/codes page).
//   GET  → { codes }   (discount codes include `redeemed` from Stripe)
//   POST { action: "create", type: "lifetime" | "discount", code?, maxUses: number | null, note?,
//          percentOff?, duration?: "once" | "repeating" | "forever", months? }  → { codes, created }
//        { action: "update", code, maxUses, note?, percentOff?, duration?, months? } → { codes }
//        { action: "active", code, active: boolean }                              → { codes }
import { NextResponse } from "next/server";
import { getSupabaseServer } from "@/lib/supabase/server";
import { attachStripe, discountRedeemed, genCode, loadCodes, normCode, saveCodes, setStripeActive, type Duration, type PromoCode } from "@/lib/promoCodes";

const bad = (msg: string, status = 400) => NextResponse.json({ error: msg }, { status });

async function masterId(): Promise<string | null> {
  const sb = await getSupabaseServer();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return null;
  const { data: p } = await sb.from("profiles").select("role").eq("id", user.id).single();
  return p?.role === "master" ? user.id : null;
}

async function withCounts(codes: PromoCode[]): Promise<PromoCode[]> {
  return Promise.all(codes.map(async (c) => ({ ...c, redeemed: c.type === "discount" ? await discountRedeemed(c) : c.uses.length })));
}

type Body = { action?: string; type?: string; code?: string; maxUses?: number | null; note?: string; active?: boolean; percentOff?: number; duration?: string; months?: number };

// Validate the discount fields; returns an error message or the clean values.
function discountFields(b: Body): string | { percentOff: number; duration: Duration; months?: number } {
  const percentOff = Math.round(Number(b.percentOff));
  if (!(percentOff >= 1 && percentOff <= 100)) return "The discount must be between 1% and 100%.";
  const duration = (["once", "repeating", "forever"] as const).find((d) => d === b.duration);
  if (!duration) return "Choose how long the discount lasts.";
  if (duration === "repeating") {
    const months = Math.round(Number(b.months));
    if (!(months >= 1 && months <= 36)) return "Months must be between 1 and 36.";
    return { percentOff, duration, months };
  }
  return { percentOff, duration };
}
function usesField(b: Body): string | number | null {
  if (b.maxUses == null) return null;
  const n = Math.floor(Number(b.maxUses));
  return n >= 1 && n <= 10000 ? n : "Uses must be between 1 and 10,000, or unlimited.";
}

export async function GET() {
  if (!(await masterId())) return bad("Master only", 403);
  return NextResponse.json({ codes: await withCounts((await loadCodes()).codes) });
}

export async function POST(req: Request) {
  const uid = await masterId();
  if (!uid) return bad("Master only", 403);
  try {
    return await handle(uid, (await req.json().catch(() => ({}))) as Body);
  } catch (e) {
    console.error("[promo-codes]", (e as Error).message);
    return bad(`Stripe said: ${(e as Error).message}`, 502);
  }
}

async function handle(uid: string, body: Body) {
  const { codes } = await loadCodes();
  const find = () => codes.find((x) => normCode(x.code) === normCode(String(body.code ?? "")));

  if (body.action === "create") {
    const type = body.type === "discount" ? "discount" : "lifetime";
    let code = body.code ? normCode(body.code) : genCode(type === "discount" ? "SAVE" : "LIFETIME");
    if (!/^[A-Z0-9-]{4,32}$/.test(code)) return bad("Codes can use letters, numbers and dashes (4 to 32 characters).");
    while (!body.code && codes.some((c) => normCode(c.code) === code)) code = genCode(type === "discount" ? "SAVE" : "LIFETIME");
    if (codes.some((c) => normCode(c.code) === code)) return bad("That code already exists.");
    const maxUses = usesField(body);
    if (typeof maxUses === "string") return bad(maxUses);
    const created: PromoCode = { code, type, maxUses, uses: [], active: true, note: body.note?.trim().slice(0, 200) || undefined, createdAt: new Date().toISOString() };
    if (type === "discount") {
      const d = discountFields(body);
      if (typeof d === "string") return bad(d);
      Object.assign(created, d);
      await attachStripe(created, true);
    }
    codes.unshift(created);
    const err = await saveCodes(codes, uid);
    if (err) return bad(err, 500);
    return NextResponse.json({ codes: await withCounts(codes), created });
  }

  if (body.action === "update") {
    const c = find();
    if (!c) return bad("Unknown code");
    const maxUses = usesField(body);
    if (typeof maxUses === "string") return bad(maxUses);
    const used = c.type === "discount" ? await discountRedeemed(c) : c.uses.length;
    if (maxUses != null && maxUses < used) return bad(`This code has already been used ${used} time${used === 1 ? "" : "s"}, so uses can't go below that.`);
    if (c.type === "discount") {
      const d = discountFields(body);
      if (typeof d === "string") return bad(d);
      const amountChanged = d.percentOff !== c.percentOff || d.duration !== c.duration || (d.months ?? null) !== (c.months ?? null);
      if (amountChanged || maxUses !== c.maxUses) {
        // Stripe can't edit a coupon or a promotion code's limit: retire the old one, make a new one.
        await setStripeActive(c, false);
        c.usedBefore = used;
        Object.assign(c, d, { months: d.months });
        c.maxUses = maxUses;
        await attachStripe(c, amountChanged, used);
      }
    } else {
      c.maxUses = maxUses;
    }
    c.note = body.note?.trim().slice(0, 200) || undefined;
    const err = await saveCodes(codes, uid);
    if (err) return bad(err, 500);
    return NextResponse.json({ codes: await withCounts(codes) });
  }

  if (body.action === "active") {
    const c = find();
    if (!c) return bad("Unknown code");
    c.active = !!body.active;
    if (c.type === "discount") await setStripeActive(c, c.active);
    const err = await saveCodes(codes, uid);
    if (err) return bad(err, 500);
    return NextResponse.json({ codes: await withCounts(codes) });
  }
  return bad("Unknown action");
}
