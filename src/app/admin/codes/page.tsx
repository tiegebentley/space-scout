"use client";
// Master-only promo codes: create free-lifetime-access codes and see who used them.
// Players redeem them on the Plan page ("Have a code?").
import { useEffect, useState } from "react";
import { clsx } from "clsx";
import { BackButton } from "@/components/ui/BackButton";

interface Use { uid: string; email?: string; at: string }
interface Code { code: string; type: "lifetime"; maxUses: number | null; uses: Use[]; active: boolean; note?: string; createdAt: string }
const when = (iso: string) => new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });

export default function CodesAdmin() {
  const [codes, setCodes] = useState<Code[] | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState("");
  const [custom, setCustom] = useState("");
  const [uses, setUses] = useState("1");
  const [note, setNote] = useState("");
  const [copied, setCopied] = useState("");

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
  const create = async () => {
    const j = await post({ action: "create", code: custom.trim() || undefined, maxUses: uses === "unlimited" ? null : Number(uses), note: note.trim() || undefined }, "create");
    if (j) { setCustom(""); setNote(""); }
  };
  const copy = (c: string) => { void navigator.clipboard?.writeText(c); setCopied(c); setTimeout(() => setCopied(""), 1500); };

  return (
    <main className="flex-1 flex flex-col items-center p-4">
      <div className="w-full max-w-2xl">
        <BackButton href="/admin" label="Manage Users" />
        <h1 className="font-[Fredoka] font-bold text-3xl text-[#16241c] mt-2 mb-1">Promo codes</h1>
        <p className="text-sm font-semibold text-[#5d6f63] mb-4">
          Lifetime codes give free access forever, no card needed. Players and parents redeem them on the Plan page under &quot;Have a code?&quot;.
          You can remove someone&apos;s free access later from Manage Users.
        </p>
        {err && <p className="mb-3 rounded-xl border border-[#f0b657] bg-[#fff3e0] px-3 py-2 text-[13px] font-bold text-[#8a5a00]">{err}</p>}

        <div className="rounded-2xl bg-white border-2 border-[rgba(20,60,35,.1)] shadow-sm p-4 mb-5">
          <p className="text-[11px] font-extrabold tracking-wide text-[#5d6f63] uppercase mb-2">New lifetime code</p>
          <div className="flex flex-col sm:flex-row gap-2">
            <input value={custom} onChange={(e) => setCustom(e.target.value.toUpperCase())} placeholder="Code (leave blank to make one up)"
              className="flex-1 min-w-0 rounded-xl border-2 border-[rgba(20,60,35,.15)] px-3 py-2 text-sm font-bold text-[#16241c] outline-none focus:border-[#2E6FE0]" />
            <select value={uses} onChange={(e) => setUses(e.target.value)} className="rounded-xl border-2 border-[rgba(20,60,35,.15)] px-3 py-2 text-sm font-bold text-[#16241c] bg-white">
              <option value="1">1 use</option><option value="5">5 uses</option><option value="10">10 uses</option><option value="25">25 uses</option><option value="unlimited">Unlimited</option>
            </select>
          </div>
          <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Note to yourself (who it's for), optional"
            className="mt-2 w-full rounded-xl border-2 border-[rgba(20,60,35,.15)] px-3 py-2 text-sm font-semibold text-[#16241c] outline-none focus:border-[#2E6FE0]" />
          <button onClick={() => void create()} disabled={busy !== ""} className="btn-primary w-full mt-3 disabled:opacity-40">{busy === "create" ? "Creating…" : "Create code"}</button>
        </div>

        {!codes ? <p className="text-sm font-bold text-[#5d6f63]">Loading…</p> : codes.length === 0 ? (
          <p className="text-sm font-bold text-[#5d6f63]">No codes yet.</p>
        ) : (
          <div className="flex flex-col gap-3">
            {codes.map((c) => {
              const left = c.maxUses == null ? null : Math.max(0, c.maxUses - c.uses.length);
              const state = !c.active ? "Turned off" : left === 0 ? "Used up" : "Active";
              return (
                <div key={c.code} className={clsx("rounded-2xl bg-white border-2 shadow-sm p-4", state === "Active" ? "border-[#2E6FE0]" : "border-[rgba(20,60,35,.1)] opacity-80")}>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono font-bold text-lg tracking-wider text-[#16241c]">{c.code}</span>
                    <button onClick={() => copy(c.code)} className="rounded-lg bg-[#f3f7f2] border border-[rgba(20,60,35,.12)] text-[12px] font-extrabold px-2.5 py-1 text-[#1F6E3D] cursor-pointer">{copied === c.code ? "Copied ✓" : "Copy"}</button>
                    <span className={clsx("ml-auto text-[11px] font-extrabold uppercase tracking-wide px-2 py-0.5 rounded-full",
                      state === "Active" ? "bg-[#2B8A4E1f] text-[#1e5e36]" : "bg-[#eef1ee] text-[#5d6f63]")}>{state}</span>
                  </div>
                  <p className="text-[13px] font-semibold text-[#33433a] mt-1">
                    Free lifetime access · {c.uses.length} of {c.maxUses ?? "unlimited"} used · created {when(c.createdAt)}
                    {c.note && <span className="block text-[#5d6f63]">{c.note}</span>}
                  </p>
                  {c.uses.length > 0 && (
                    <ul className="mt-2 text-[12.5px] font-semibold text-[#5d6f63]">
                      {c.uses.map((u) => <li key={u.uid}>✓ {u.email ?? u.uid} · {when(u.at)}</li>)}
                    </ul>
                  )}
                  <button onClick={() => void post({ action: "active", code: c.code, active: !c.active }, c.code)} disabled={busy !== ""}
                    className="mt-3 rounded-lg bg-[#f3f7f2] border border-[rgba(20,60,35,.12)] text-[12px] font-extrabold px-3 py-1.5 text-[#1F6E3D] cursor-pointer disabled:opacity-40">
                    {busy === c.code ? "…" : c.active ? "Turn off" : "Turn back on"}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </main>
  );
}
