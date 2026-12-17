"use client";
// Master-only promo codes: free-lifetime-access codes and % off discount codes.
// Players redeem both on the Plan page ("Have a code?"); discounts are applied
// at Stripe checkout.
import { useEffect, useState } from "react";
import { clsx } from "clsx";
import { BackButton } from "@/components/ui/BackButton";

interface Use { uid: string; email?: string; at: string }
type Duration = "once" | "repeating" | "forever";
interface Code {
  code: string; type: "lifetime" | "discount"; maxUses: number | null; uses: Use[]; active: boolean; note?: string; createdAt: string;
  percentOff?: number; duration?: Duration; months?: number; redeemed?: number; amountOffCents?: number; yearlyOnly?: boolean; freeDays?: number;
}
const when = (iso: string) => new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });
const describe = (c: Pick<Code, "type" | "percentOff" | "duration" | "months" | "amountOffCents" | "yearlyOnly" | "freeDays">) =>
  c.type === "lifetime" ? "Free lifetime access"
    : c.freeDays ? (c.freeDays === 30 ? "First month free (billing starts 30 days later)" : `First ${c.freeDays} days free`)
    : c.amountOffCents ? `$${(c.amountOffCents / 100).toFixed(2)} off${c.yearlyOnly ? " the yearly plan" : ""}${c.duration === "forever" ? ", every year" : c.duration === "repeating" ? `, first ${c.months} months` : ", first payment"}`
    : c.duration === "forever" ? `${c.percentOff}% off every payment`
    : c.duration === "repeating" ? `${c.percentOff}% off the first ${c.months} month${c.months === 1 ? "" : "s"}`
    : `${c.percentOff}% off the first payment`;

// "How long" choices map to Stripe's duration (+ months).
const LENGTHS: Array<[string, string]> = [["once", "First payment only"], ["m3", "First 3 months"], ["m6", "First 6 months"], ["m12", "First 12 months"], ["forever", "Every payment (forever)"]];
const toLength = (d?: Duration, m?: number) => (d === "repeating" ? `m${m}` : d ?? "once");
const fromLength = (v: string): { duration: Duration; months?: number } => (v.startsWith("m") ? { duration: "repeating", months: Number(v.slice(1)) } : { duration: v as Duration });
const USES: Array<[string, string]> = [["1", "1 use"], ["5", "5 uses"], ["10", "10 uses"], ["25", "25 uses"], ["100", "100 uses"], ["unlimited", "Unlimited uses"]];
const usesOpt = (n: number | null) => (n == null ? "unlimited" : String(n));

const INPUT = "rounded-xl border-2 border-[rgba(20,60,35,.15)] px-3 py-2 text-sm font-bold text-[#16241c] outline-none focus:border-[#2E6FE0] bg-white";
const SMALL = "rounded-lg bg-[#f3f7f2] border border-[rgba(20,60,35,.12)] text-[12px] font-extrabold px-3 py-1.5 text-[#1F6E3D] cursor-pointer disabled:opacity-40";

export default function CodesAdmin() {
  const [codes, setCodes] = useState<Code[] | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState("");
  const [copied, setCopied] = useState("");
  const [editing, setEditing] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/admin/promo-codes").then((r) => r.json()).then((j) => (j.error ? setErr(j.error) : setCodes(j.codes))).catch(() => setErr("Couldn't load codes"));
  }, []);

  const post = async (body: Record<string, unknown>, key: string) => {
    setBusy(key); setErr("");
    const r = await fetch("/api/admin/promo-codes", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({}));
    setBusy("");
    if (!r.ok) { setErr(j.error ?? "Something went wrong"); return null; }
    setCodes(j.codes);
    return j;
  };
  const copy = (c: string) => { void navigator.clipboard?.writeText(c); setCopied(c); setTimeout(() => setCopied(""), 1500); };

  return (
    <main className="flex-1 flex flex-col items-center p-4">
      <div className="w-full max-w-2xl">
        <BackButton href="/admin" label="Manage Users" />
        <h1 className="font-[Fredoka] font-bold text-3xl text-[#16241c] mt-2 mb-1">Promo codes</h1>
        <p className="text-sm font-semibold text-[#5d6f63] mb-4">
          People redeem codes on the Plan page under &quot;Have a code?&quot;. Free-access codes work straight away, no card needed.
          Discount codes are taken off when they subscribe.
        </p>
        {err && <p className="mb-3 rounded-xl border border-[#f0b657] bg-[#fff3e0] px-3 py-2 text-[13px] font-bold text-[#8a5a00]">{err}</p>}

        <CodeForm busy={busy === "create"} disabled={busy !== ""} submitLabel="Create code"
          onSubmit={async (v) => !!(await post({ action: "create", ...v }, "create"))} />

        {!codes ? <p className="text-sm font-bold text-[#5d6f63]">Loading…</p> : codes.length === 0 ? (
          <p className="text-sm font-bold text-[#5d6f63]">No codes yet.</p>
        ) : (
          <div className="flex flex-col gap-3">
            {codes.map((c) => {
              const used = c.redeemed ?? c.uses.length;
              const left = c.maxUses == null ? null : Math.max(0, c.maxUses - used);
              const state = !c.active ? "Turned off" : left === 0 ? "Used up" : "Active";
              return (
                <div key={c.code} className={clsx("rounded-2xl bg-white border-2 shadow-sm p-4", state === "Active" ? "border-[#2E6FE0]" : "border-[rgba(20,60,35,.1)]")}>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono font-bold text-lg tracking-wider text-[#16241c]">{c.code}</span>
                    <button onClick={() => copy(c.code)} className={SMALL + " py-1"}>{copied === c.code ? "Copied ✓" : "Copy"}</button>
                    <span className={clsx("ml-auto text-[11px] font-extrabold uppercase tracking-wide px-2 py-0.5 rounded-full",
                      state === "Active" ? "bg-[#2B8A4E1f] text-[#1e5e36]" : "bg-[#eef1ee] text-[#5d6f63]")}>{state}</span>
                  </div>
                  <p className="text-[14px] font-extrabold text-[#2E6FE0] mt-1">{describe(c)}</p>
                  <p className="text-[13px] font-semibold text-[#33433a]">
                    {used} of {c.maxUses ?? "unlimited"} used · created {when(c.createdAt)}
                    {c.note && <span className="block text-[#5d6f63]">{c.note}</span>}
                  </p>
                  {c.uses.length > 0 && (
                    <ul className="mt-2 text-[12.5px] font-semibold text-[#5d6f63]">
                      {c.uses.map((u) => <li key={u.uid}>✓ {u.email ?? u.uid} · {when(u.at)}</li>)}
                    </ul>
                  )}
                  {editing === c.code ? (
                    <div className="mt-3">
                      <CodeForm existing={c} busy={busy === "edit"} disabled={busy !== ""} submitLabel="Save changes"
                        onCancel={() => setEditing(null)}
                        onSubmit={async (v) => { const ok = !!(await post({ action: "update", code: c.code, ...v }, "edit")); if (ok) setEditing(null); return ok; }} />
                    </div>
                  ) : (
                    <div className="mt-3 flex gap-2">
                      {!c.amountOffCents && !c.freeDays && <button onClick={() => setEditing(c.code)} disabled={busy !== ""} className={SMALL}>Edit</button>}
                      <button onClick={() => void post({ action: "active", code: c.code, active: !c.active }, c.code)} disabled={busy !== ""} className={SMALL}>
                        {busy === c.code ? "…" : c.active ? "Turn off" : "Turn back on"}
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </main>
  );
}

// Create (no `existing`) or edit a code. The code text and its kind can't change once made.
function CodeForm({ existing, busy, disabled, submitLabel, onSubmit, onCancel }: {
  existing?: Code; busy: boolean; disabled: boolean; submitLabel: string;
  onSubmit: (v: Record<string, unknown>) => Promise<boolean>; onCancel?: () => void;
}) {
  const [type, setType] = useState<"lifetime" | "discount">(existing?.type ?? "discount");
  const [custom, setCustom] = useState("");
  const [pct, setPct] = useState(String(existing?.percentOff ?? 20));
  const [length, setLength] = useState(toLength(existing?.duration, existing?.months));
  const [uses, setUses] = useState(usesOpt(existing ? existing.maxUses : 1));
  const [note, setNote] = useState(existing?.note ?? "");
  const usesOpts = existing && existing.maxUses != null && !USES.some(([v]) => v === String(existing.maxUses))
    ? [[String(existing.maxUses), `${existing.maxUses} uses`] as [string, string], ...USES] : USES;

  const submit = async () => {
    const v: Record<string, unknown> = { maxUses: uses === "unlimited" ? null : Number(uses), note: note.trim() || undefined };
    if (!existing) { v.type = type; v.code = custom.trim() || undefined; }
    if (type === "discount") Object.assign(v, { percentOff: Number(pct), ...fromLength(length) });
    const ok = await onSubmit(v);
    if (ok && !existing) { setCustom(""); setNote(""); }
  };

  return (
    <div className={clsx(!existing && "rounded-2xl bg-white border-2 border-[rgba(20,60,35,.1)] shadow-sm p-4 mb-5")}>
      {!existing && (
        <>
          <p className="text-[11px] font-extrabold tracking-wide text-[#5d6f63] uppercase mb-2">New code</p>
          <div className="flex gap-1 mb-3 rounded-xl bg-[#f3f7f2] border border-[rgba(20,60,35,.1)] p-1">
            {([["discount", "% off a plan"], ["lifetime", "Free lifetime access"]] as const).map(([v, l]) => (
              <button key={v} onClick={() => setType(v)} className={clsx("flex-1 rounded-lg py-2 text-[13px] font-extrabold cursor-pointer",
                type === v ? "bg-[#16241c] text-white" : "text-[#5d6f63]")}>{l}</button>
            ))}
          </div>
          <input value={custom} onChange={(e) => setCustom(e.target.value.toUpperCase())} placeholder="Code (leave blank to make one up)" className={INPUT + " w-full mb-2"} />
        </>
      )}
      {type === "discount" && (
        <div className="flex gap-2 mb-2">
          <label className="flex items-center gap-1.5 shrink-0">
            <input type="number" min={1} max={100} value={pct} onChange={(e) => setPct(e.target.value)} className={INPUT + " w-20 text-right"} />
            <span className="text-sm font-extrabold text-[#16241c]">% off</span>
          </label>
          <select value={length} onChange={(e) => setLength(e.target.value)} className={INPUT + " flex-1 min-w-0"}>
            {LENGTHS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </div>
      )}
      <select value={uses} onChange={(e) => setUses(e.target.value)} className={INPUT + " w-full mb-2"}>
        {usesOpts.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
      <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Note to yourself (who it's for), optional" className={INPUT + " w-full font-semibold"} />
      {existing?.type === "discount" && (
        <p className="mt-2 text-[11.5px] font-semibold text-[#5d6f63]">Changes apply to anyone who uses the code from now on. People who already used it keep the deal they got.</p>
      )}
      <div className="flex gap-2 mt-3">
        {onCancel && <button onClick={onCancel} className="flex-1 rounded-xl bg-white border-2 border-[rgba(20,60,35,.15)] text-[#33433a] font-extrabold text-sm py-2.5 cursor-pointer">Cancel</button>}
        <button onClick={() => void submit()} disabled={disabled} className="btn-primary flex-1 disabled:opacity-40">{busy ? "Saving…" : submitLabel}</button>
      </div>
    </div>
  );
}
