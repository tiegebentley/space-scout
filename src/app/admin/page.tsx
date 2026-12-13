"use client";
// Master-only user management: add users (set a password or email an invite),
// edit name / email / role / teams, set or reset passwords, and remove users.
// Backed by /api/admin/users, which re-checks master server-side and uses the
// service role for the privileged work.
import { BackButton } from "@/components/ui/BackButton";
import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { clsx } from "clsx";
import { useAuth } from "@/lib/auth/AuthProvider";
import { ROLE_LABEL, type Role } from "@/lib/auth/roles";

interface Row {
  id: string; email: string; role: Role; displayName: string | null;
  createdAt: string | null; lastSignIn: string | null; pending: boolean; wantsCoach?: boolean;
  teamIds: string[]; coachesTeamIds: string[];
  access: { status: "staff" | "comped" | "paid" | "trial" | "expired" | "unknown"; via?: string; trial_ends_at?: string } | null;
}

function planBadge(a: Row["access"]): [string, string] | null {
  if (!a) return null;
  if (a.status === "trial") {
    const d = a.trial_ends_at ? Math.max(0, Math.ceil((new Date(a.trial_ends_at).getTime() - Date.now()) / 86400000)) : 0;
    return [`Trial · ${d}d left`, "bg-[#e8f0ff] text-[#2E6FE0]"];
  }
  if (a.status === "expired") return ["Trial ended", "bg-[#fdecea] text-[#E0463B]"];
  if (a.status === "paid") return [a.via === "team" ? "Paid · team" : "Paid", "bg-[#eafaef] text-[#1F6E3D]"];
  if (a.status === "comped") return ["Free access", "bg-[#f3efff] text-[#6D3FD8]"];
  return null; // staff — no badge needed
}
interface Team { id: string; name: string; coachId: string }
const ROLES: Role[] = ["master", "coach", "player"];
const ROLE_HELP: Record<Role, string> = {
  master: "Full control, including this page",
  coach: "Authors lessons, runs teams & training",
  player: "Plays lessons and games",
};

function ago(iso: string | null) {
  if (!iso) return "never";
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 3600) return `${Math.max(1, Math.round(s / 60))}m ago`;
  if (s < 86400) return `${Math.round(s / 3600)}h ago`;
  return `${Math.round(s / 86400)}d ago`;
}
function makePassword() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
  const a = new Uint32Array(12);
  crypto.getRandomValues(a);
  return Array.from(a, (n) => chars[n % chars.length]).join("");
}

async function api(body: Record<string, unknown>) {
  const res = await fetch("/api/admin/users", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const j = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(j.error ?? "Something went wrong");
  return j;
}

export default function AdminPage() {
  const { user, can, loading: authLoading } = useAuth();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [teams, setTeams] = useState<Team[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const [flash, setFlash] = useState<string | null>(null);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [q, setQ] = useState("");
  // Team filter: "all", "none" (on no team) or a team id. Paged list.
  const [teamFilter, setTeamFilter] = useState("all");
  const [page, setPage] = useState(0);
  const [addQ, setAddQ] = useState("");
  const PAGE_SIZE = 10;

  const notify = (m: string) => { setFlash(m); setErr(null); setTimeout(() => setFlash(null), 2500); };

  const load = useCallback(async () => {
    const res = await fetch("/api/admin/users");
    if (!res.ok) { setErr((await res.json().catch(() => ({}))).error ?? "Failed to load users"); return; }
    const j = await res.json();
    setRows(j.users as Row[]);
    setTeams((j.teams ?? []) as Team[]);
  }, []);

  useEffect(() => { if (!authLoading && can("roles:manage")) void load(); }, [authLoading, can, load]);

  const setRole = async (id: string, role: Role) => {
    setSavingId(id); setErr(null);
    try { await api({ action: "setRole", userId: id, role }); setRows((p) => p?.map((r) => (r.id === id ? { ...r, role } : r)) ?? null); notify("Role updated"); }
    catch (e) { setErr((e as Error).message); }
    setSavingId(null);
  };

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    return (rows ?? []).filter((r) =>
      (!s || r.email.toLowerCase().includes(s) || (r.displayName ?? "").toLowerCase().includes(s)) &&
      (teamFilter === "all" || (teamFilter === "none" ? r.teamIds.length === 0 : r.teamIds.includes(teamFilter))));
  }, [rows, q, teamFilter]);
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const pageIdx = Math.min(page, pages - 1);
  const shown = filtered.slice(pageIdx * PAGE_SIZE, pageIdx * PAGE_SIZE + PAGE_SIZE);
  useEffect(() => { setPage(0); }, [q, teamFilter]);
  const activeTeam = teams.find((t) => t.id === teamFilter) ?? null;

  // Add / remove one person on one team (keeps their other teams).
  const setOnTeam = async (r: Row, teamId: string, on: boolean) => {
    const teamIds = on ? [...new Set([...r.teamIds, teamId])] : r.teamIds.filter((t) => t !== teamId);
    const teamName = teams.find((t) => t.id === teamId)?.name ?? "the team";
    setSavingId(r.id); setErr(null);
    try {
      await api({ action: "update", userId: r.id, teamIds });
      setRows((p) => p?.map((x) => (x.id === r.id ? { ...x, teamIds } : x)) ?? null);
      notify(on ? `Added ${r.displayName || r.email} to ${teamName}` : `Removed ${r.displayName || r.email} from ${teamName}`);
    } catch (e) { setErr((e as Error).message); }
    setSavingId(null);
  };

  if (!authLoading && !can("roles:manage")) {
    return (
      <main className="flex-1 flex flex-col items-center justify-center p-6 text-center">
        <div className="text-4xl mb-3">🔒</div>
        <h1 className="font-[Fredoka] font-bold text-2xl text-[#16241c]">Admin</h1>
        <p className="text-sm font-semibold text-[#5d6f63] mt-1">User management is for the program master only.</p>
        <Link href="/" className="mt-5 rounded-xl bg-[#2B8A4E] text-white font-bold text-sm px-5 py-2.5">← Back home</Link>
      </main>
    );
  }

  const counts = { master: 0, coach: 0, player: 0 } as Record<Role, number>;
  for (const r of rows ?? []) counts[r.role]++;

  return (
    <main className="flex-1 flex flex-col items-center p-4">
      <div className="w-full max-w-2xl">
        <BackButton href="/" label="Home" />
        <div className="flex flex-wrap items-center justify-between gap-2 mt-2 mb-1">
          <h1 className="font-[Fredoka] font-bold text-3xl text-[#16241c] w-full sm:w-auto">Manage Users</h1>
          <Link href="/admin/support" className="sm:ml-auto shrink-0 rounded-xl bg-[#16241c] text-white text-sm font-extrabold px-4 py-2">Support</Link>
          <Link href="/admin/feedback" className="shrink-0 rounded-xl bg-white border-2 border-[#e5ece3] text-[#16241c] text-sm font-extrabold px-4 py-2">Feedback</Link>
          <Link href="/admin/progress" className="shrink-0 rounded-xl bg-white border-2 border-[#e5ece3] text-[#16241c] text-sm font-extrabold px-4 py-2">Progress</Link>
          <Link href="/admin/codes" className="shrink-0 rounded-xl bg-white border-2 border-[#e5ece3] text-[#16241c] text-sm font-extrabold px-4 py-2">Codes</Link>
          {!adding && (
            <button onClick={() => { setAdding(true); setOpenId(null); }} className="shrink-0 rounded-xl bg-[#2E6FE0] text-white text-sm font-extrabold px-4 py-2 cursor-pointer">+ Add user</button>
          )}
        </div>
        <p className="text-sm font-bold text-[#5d6f63] mb-4">
          Add people, set their role and teams, and manage their sign-in. Coaches can author their own lessons; players can only play.
        </p>

        {(() => { const n = (rows ?? []).filter((r) => r.wantsCoach).length; return n > 0 && (
          <p className="mb-3 rounded-lg bg-[#fff3e0] border border-[#f0b657] text-[#8a5a00] text-xs font-bold px-3 py-2">
            {n === 1 ? "1 person" : `${n} people`} signed up as a coach. Open them below (marked "Wants coach access") and change their role to Coach to approve.
          </p>); })()}
        {err && <p className="mb-3 rounded-lg bg-[#fff3e0] border border-[#f0b657] text-[#8a5a00] text-xs font-bold px-3 py-2">{err}</p>}
        {flash && <p className="mb-3 rounded-lg bg-[#2B8A4E14] border border-[#2B8A4E55] text-[#1e5e36] text-xs font-bold px-3 py-2">{flash}</p>}

        {adding && (
          <AddUser
            teams={teams}
            onCancel={() => setAdding(false)}
            onDone={async (msg) => { setAdding(false); notify(msg); await load(); }}
            onError={setErr}
          />
        )}

        {rows && (
          <div className="flex gap-2 mb-3">
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name or email"
              className="flex-1 min-w-0 rounded-xl border-2 border-[rgba(20,60,35,.12)] bg-white px-3 py-2 text-sm font-bold" />
            <select value={teamFilter} onChange={(e) => setTeamFilter(e.target.value)} aria-label="Filter by team"
              className="shrink-0 max-w-[45%] rounded-xl border-2 border-[rgba(20,60,35,.12)] bg-white px-2 py-2 text-sm font-bold text-[#16241c]">
              <option value="all">All teams</option>
              {teams.map((t) => <option key={t.id} value={t.id}>{t.name} ({(rows ?? []).filter((r) => r.teamIds.includes(t.id)).length})</option>)}
              <option value="none">No team</option>
            </select>
          </div>
        )}

        {/* Team view: who coaches it, and add people straight onto it. */}
        {rows && activeTeam && (
          <div className="mb-3 rounded-xl bg-white border-2 border-[#2B8A4E55] p-3">
            <p className="text-sm font-extrabold text-[#16241c]">{activeTeam.name}</p>
            <p className="text-[11px] font-semibold text-[#5d6f63] mb-2">
              Coach: {(() => { const c = rows.find((r) => r.id === activeTeam.coachId); return c ? (c.displayName || c.email) : "none"; })()}
              {" · "}{rows.filter((r) => r.teamIds.includes(activeTeam.id)).length} on the team
            </p>
            <input value={addQ} onChange={(e) => setAddQ(e.target.value)} placeholder="Add someone: type a name or email"
              className="w-full rounded-lg border-2 border-[rgba(20,60,35,.12)] px-3 py-1.5 text-sm font-bold" />
            {addQ.trim().length > 0 && (
              <div className="mt-1.5 flex flex-col gap-1">
                {rows.filter((r) => !r.teamIds.includes(activeTeam.id) && r.id !== activeTeam.coachId &&
                    (r.email.toLowerCase().includes(addQ.trim().toLowerCase()) || (r.displayName ?? "").toLowerCase().includes(addQ.trim().toLowerCase())))
                  .slice(0, 6).map((r) => (
                    <div key={r.id} className="flex items-center justify-between gap-2 rounded-lg bg-[#f3f7f2] px-3 py-1.5">
                      <span className="min-w-0 truncate text-[12px] font-bold text-[#16241c]">{r.displayName || r.email.split("@")[0]} <span className="font-semibold text-[#5d6f63]">{r.email}</span></span>
                      <button disabled={savingId === r.id} onClick={async () => { await setOnTeam(r, activeTeam.id, true); setAddQ(""); }}
                        className="shrink-0 rounded-md bg-[#2B8A4E] text-white text-[11px] font-extrabold px-2.5 py-1 cursor-pointer disabled:opacity-50">+ Add</button>
                    </div>
                  ))}
                {rows.every((r) => r.teamIds.includes(activeTeam.id) || r.id === activeTeam.coachId ||
                  !(r.email.toLowerCase().includes(addQ.trim().toLowerCase()) || (r.displayName ?? "").toLowerCase().includes(addQ.trim().toLowerCase()))) &&
                  <p className="text-[11px] font-semibold text-[#5d6f63] px-1">No one else matches.</p>}
              </div>
            )}
          </div>
        )}
        {rows && (
          <p className="text-[11px] font-extrabold tracking-wide text-[#5d6f63] mb-2">
            {rows.length} USERS · {counts.master} MASTER · {counts.coach} COACH{counts.coach === 1 ? "" : "ES"} · {counts.player} PLAYER{counts.player === 1 ? "" : "S"}
          </p>
        )}

        {!rows ? (
          <p className="text-sm font-bold text-[#5d6f63]">Loading…</p>
        ) : (
          <div className="flex flex-col gap-2">
            {shown.map((r) => {
              const isSelf = r.id === user?.id;
              const open = openId === r.id;
              return (
                <div key={r.id} className={clsx("rounded-xl bg-white border shadow-sm", open ? "border-[#2E6FE0]" : "border-[rgba(20,60,35,.1)]")}>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3">
                    <div className="flex-1 min-w-[160px]">
                      <p className="text-sm font-bold text-[#16241c] truncate">
                        {r.displayName || r.email.split("@")[0]}
                        {isSelf && <span className="ml-2 text-[10px] font-extrabold text-[#2E6FE0]">(you)</span>}
                        {r.wantsCoach && <span className="ml-2 text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded bg-[#fff3e0] text-[#8a5a00]">Wants coach access</span>}
                        {r.pending && <span className="ml-2 text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded bg-[#fff3e0] text-[#8a5a00]">Invite sent</span>}
                        {(() => { const b = planBadge(r.access); return b ? <span className={clsx("ml-2 text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded", b[1])}>{b[0]}</span> : null; })()}
                      </p>
                      <p className="text-[11px] font-semibold text-[#5d6f63] truncate">{r.email}</p>
                      <p className="text-[10px] font-bold text-[#9aa79f]">
                        Last active {ago(r.lastSignIn)}
                        {r.teamIds.length > 0 && ` · ${r.teamIds.map((t) => teams.find((x) => x.id === t)?.name).filter(Boolean).join(", ")}`}
                      </p>
                    </div>
                    <div className="flex rounded-lg overflow-hidden border border-[rgba(20,60,35,.15)] text-[10px] font-extrabold">
                      {ROLES.map((role) => {
                        const active = r.role === role;
                        const disabled = savingId === r.id || (isSelf && role !== "master");
                        return (
                          <button key={role} disabled={disabled} onClick={() => !active && setRole(r.id, role)}
                            title={isSelf && role !== "master" ? "You can't change your own master role here" : ROLE_HELP[role]}
                            className={clsx("px-2.5 py-1 cursor-pointer disabled:cursor-not-allowed",
                              active ? (role === "master" ? "bg-[#16241c] text-white" : role === "coach" ? "bg-[#2E6FE0] text-white" : "bg-[#2B8A4E] text-white")
                                     : "bg-white text-[#5d6f63] disabled:opacity-40")}>
                            {ROLE_LABEL[role]}
                          </button>
                        );
                      })}
                    </div>
                    {activeTeam && r.teamIds.includes(activeTeam.id) && (
                      <button disabled={savingId === r.id} onClick={() => setOnTeam(r, activeTeam.id, false)}
                        className="rounded-lg px-3 py-1 text-[11px] font-extrabold border border-[#E0463B55] text-[#C0392B] bg-white cursor-pointer disabled:opacity-50">
                        Remove from team
                      </button>
                    )}
                    <button onClick={() => { setOpenId(open ? null : r.id); setAdding(false); }}
                      className="rounded-lg px-3 py-1 text-[11px] font-extrabold border border-[rgba(20,60,35,.15)] text-[#1F6E3D] bg-[#f3f7f2] cursor-pointer">
                      {open ? "Close" : "Edit"}
                    </button>
                  </div>
                  {open && (
                    <EditUser
                      row={r} teams={teams} isSelf={isSelf}
                      onSaved={async (msg) => { notify(msg); await load(); }}
                      onDeleted={async (msg) => { setOpenId(null); notify(msg); await load(); }}
                      onError={setErr}
                    />
                  )}
                </div>
              );
            })}
            {shown.length === 0 && <p className="text-sm font-bold text-[#5d6f63]">{rows.length ? (activeTeam && !q ? "No one on this team yet. Add people above." : "No one matches.") : "No users yet."}</p>}
            {pages > 1 && (
              <div className="flex items-center justify-between gap-2 mt-2">
                <button disabled={pageIdx === 0} onClick={() => { setPage(pageIdx - 1); setOpenId(null); }}
                  className="rounded-lg px-3 py-1.5 text-sm font-extrabold border-2 border-[rgba(20,60,35,.15)] bg-white text-[#1F6E3D] cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed">‹ Prev</button>
                <span className="text-[12px] font-extrabold text-[#5d6f63]">Page {pageIdx + 1} of {pages} · {filtered.length} people</span>
                <button disabled={pageIdx >= pages - 1} onClick={() => { setPage(pageIdx + 1); setOpenId(null); }}
                  className="rounded-lg px-3 py-1.5 text-sm font-extrabold border-2 border-[rgba(20,60,35,.15)] bg-white text-[#1F6E3D] cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed">Next ›</button>
              </div>
            )}
          </div>
        )}
      </div>
    </main>
  );
}

// ───────────────────────────────── Add user ─────────────────────────────────
function AddUser({ teams, onCancel, onDone, onError }: { teams: Team[]; onCancel: () => void; onDone: (msg: string) => void; onError: (m: string) => void }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<Role>("player");
  const [how, setHow] = useState<"password" | "invite">("password");
  const [password, setPassword] = useState(() => makePassword());
  const [show, setShow] = useState(true);
  const [teamIds, setTeamIds] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [created, setCreated] = useState<{ email: string; password: string } | null>(null);
  const [copied, setCopied] = useState(false);

  const submit = async () => {
    setBusy(true);
    try {
      const j = await api({ action: "create", email, displayName: name, role, ...(how === "invite" ? { invite: true } : { password }) });
      if (teamIds.length && j.id) await api({ action: "update", userId: j.id, teamIds });
      if (how === "invite") onDone(`Invite emailed to ${email.trim()}`);
      else setCreated({ email: email.trim().toLowerCase(), password });
    } catch (e) { onError((e as Error).message); }
    setBusy(false);
  };

  if (created) {
    return (
      <div className="mb-4 rounded-2xl bg-white border-2 border-[#2B8A4E] p-4">
        <p className="font-[Fredoka] font-semibold text-lg text-[#1F6E3D]">✓ Account created</p>
        <p className="text-[13px] font-semibold text-[#33433a] mt-1">Share these sign-in details with them. They can change the password later with “Forgot password?”.</p>
        <div className="mt-3 rounded-xl bg-[#f3f7f2] px-3 py-2 font-mono text-[13px] text-[#16241c] break-all">
          <div>Email: {created.email}</div>
          <div>Password: {created.password}</div>
        </div>
        <div className="flex gap-2 mt-3">
          <button onClick={async () => { try { await navigator.clipboard.writeText(`Soccer IQ Lab sign-in\nEmail: ${created.email}\nPassword: ${created.password}\n${window.location.origin}/login`); setCopied(true); } catch { /* clipboard blocked */ } }}
            className="flex-1 rounded-xl bg-[#2E6FE0] text-white font-extrabold text-sm py-2.5 cursor-pointer">{copied ? "Copied!" : "Copy sign-in details"}</button>
          <button onClick={() => onDone(`${created.email} added`)} className="flex-1 rounded-xl bg-white border-2 border-[rgba(20,60,35,.15)] font-extrabold text-sm py-2.5 cursor-pointer">Done</button>
        </div>
        <p className="text-[11px] font-bold text-[#9aa79f] mt-2">This password won&apos;t be shown again.</p>
      </div>
    );
  }

  const valid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) && (how === "invite" || password.length >= 8);
  return (
    <div className="mb-4 rounded-2xl bg-white border-2 border-[#2E6FE0] p-4 flex flex-col gap-3">
      <p className="font-[Fredoka] font-semibold text-lg text-[#16241c]">Add a user</p>
      <Field label="Name"><input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Sam Rivera" className={INPUT} maxLength={60} /></Field>
      <Field label="Email"><input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@example.com" type="email" autoCapitalize="none" className={INPUT} /></Field>
      <Field label="Role">
        <Seg value={role} onChange={(v) => setRole(v as Role)} options={ROLES.map((r) => [r, ROLE_LABEL[r]])} />
        <p className="text-[11px] font-semibold text-[#5d6f63] mt-1">{ROLE_HELP[role]}</p>
      </Field>
      {teams.length > 0 && (
        <Field label="Teams (optional)"><TeamPicker teams={teams} value={teamIds} onChange={setTeamIds} /></Field>
      )}
      <Field label="How they'll sign in">
        <Seg value={how} onChange={(v) => setHow(v as "password" | "invite")} options={[["password", "I'll set a password"], ["invite", "Email them an invite"]]} />
      </Field>
      {how === "password" ? (
        <Field label="Password (min 8 characters)">
          <div className="flex gap-2">
            <input value={password} onChange={(e) => setPassword(e.target.value)} type={show ? "text" : "password"} autoComplete="new-password" className={clsx(INPUT, "font-mono")} />
            <button onClick={() => setShow((s) => !s)} className={SMALLBTN}>{show ? "Hide" : "Show"}</button>
            <button onClick={() => { setPassword(makePassword()); setShow(true); }} className={SMALLBTN}>New</button>
          </div>
        </Field>
      ) : (
        <p className="text-[12px] font-semibold text-[#5d6f63] -mt-1">They&apos;ll get an email with a link to choose their own password.</p>
      )}
      <div className="flex gap-2">
        <button onClick={submit} disabled={!valid || busy} className="flex-1 rounded-xl bg-[#2B8A4E] text-white font-extrabold text-sm py-2.5 cursor-pointer disabled:opacity-40">
          {busy ? "Creating…" : how === "invite" ? "Send invite" : "Create user"}
        </button>
        <button onClick={onCancel} className="rounded-xl bg-white border-2 border-[rgba(20,60,35,.15)] font-extrabold text-sm px-4 py-2.5 cursor-pointer">Cancel</button>
      </div>
    </div>
  );
}

// ───────────────────────────────── Edit user ────────────────────────────────
function EditUser({ row, teams, isSelf, onSaved, onDeleted, onError }: {
  row: Row; teams: Team[]; isSelf: boolean;
  onSaved: (m: string) => void; onDeleted: (m: string) => void; onError: (m: string) => void;
}) {
  const [name, setName] = useState(row.displayName ?? "");
  const [email, setEmail] = useState(row.email);
  const [teamIds, setTeamIds] = useState<string[]>(row.teamIds);
  const [pw, setPw] = useState("");
  const [busy, setBusy] = useState<string | null>(null);

  const run = async (key: string, fn: () => Promise<unknown>, msg: string, after?: () => void) => {
    setBusy(key);
    try { await fn(); after?.(); onSaved(msg); } catch (e) { onError((e as Error).message); }
    setBusy(null);
  };
  const dirty = name !== (row.displayName ?? "") || email.trim().toLowerCase() !== row.email || teamIds.slice().sort().join() !== row.teamIds.slice().sort().join();

  return (
    <div className="border-t border-[rgba(20,60,35,.08)] px-4 py-3 flex flex-col gap-3 bg-[#fafcf9] rounded-b-xl">
      <div className="grid sm:grid-cols-2 gap-3">
        <Field label="Name"><input value={name} onChange={(e) => setName(e.target.value)} className={INPUT} maxLength={60} /></Field>
        <Field label="Email"><input value={email} onChange={(e) => setEmail(e.target.value)} type="email" autoCapitalize="none" className={INPUT} /></Field>
      </div>
      <Field label="Teams">
        {teams.length ? <TeamPicker teams={teams} value={teamIds} onChange={setTeamIds} />
          : <p className="text-[12px] font-semibold text-[#5d6f63]">No teams yet — coaches create them on <Link href="/team" className="underline">Team &amp; Training</Link>.</p>}
        {row.coachesTeamIds.length > 0 && (
          <p className="text-[11px] font-semibold text-[#5d6f63] mt-1">Coaches: {row.coachesTeamIds.map((t) => teams.find((x) => x.id === t)?.name).filter(Boolean).join(", ")}</p>
        )}
      </Field>
      <button disabled={!dirty || busy !== null}
        onClick={() => run("save", () => api({ action: "update", userId: row.id, displayName: name, email, teamIds }), "Changes saved")}
        className="self-start rounded-xl bg-[#2B8A4E] text-white font-extrabold text-sm px-5 py-2 cursor-pointer disabled:opacity-40">
        {busy === "save" ? "Saving…" : "Save changes"}
      </button>

      {row.role === "player" && (
        <div className="rounded-xl border border-[rgba(20,60,35,.1)] bg-white p-3">
          <p className="text-[11px] font-extrabold tracking-wide text-[#5d6f63] uppercase mb-1.5">Plan</p>
          <p className="text-[12.5px] font-bold text-[#33433a] mb-2">
            {row.access?.status === "trial" ? `Free trial until ${row.access.trial_ends_at ? new Date(row.access.trial_ends_at).toLocaleDateString() : "?"}`
              : row.access?.status === "expired" ? "Trial ended — can't open lessons or games until they subscribe"
              : row.access?.status === "paid" ? (row.access.via === "team" ? "Covered by their coach's team plan" : "Paying subscriber")
              : row.access?.status === "comped" ? "Free access (never expires)"
              : "Plan status unavailable"}
          </p>
          <div className="flex flex-wrap gap-2">
            <button disabled={busy !== null}
              onClick={() => run("trial", () => api({ action: "update", userId: row.id, extendTrialDays: 14 }), "Trial extended by 14 days")}
              className={SMALLBTN + " py-1.5"}>{busy === "trial" ? "…" : "+14 days trial"}</button>
            <button disabled={busy !== null}
              onClick={() => run("comp", () => api({ action: "update", userId: row.id, comped: row.access?.status !== "comped" }), row.access?.status === "comped" ? "Free access removed" : "Free access granted")}
              className={SMALLBTN + " py-1.5"}>{busy === "comp" ? "…" : row.access?.status === "comped" ? "Remove free access" : "Give free access"}</button>
          </div>
        </div>
      )}

      <div className="rounded-xl border border-[rgba(20,60,35,.1)] bg-white p-3">
        <p className="text-[11px] font-extrabold tracking-wide text-[#5d6f63] uppercase mb-1.5">Password</p>
        <div className="flex flex-wrap gap-2">
          <input value={pw} onChange={(e) => setPw(e.target.value)} placeholder="New password (min 8)" type="text" autoComplete="new-password" className={clsx(INPUT, "flex-1 min-w-[160px] font-mono")} />
          <button onClick={() => setPw(makePassword())} className={SMALLBTN}>Generate</button>
          <button disabled={pw.length < 8 || busy !== null}
            onClick={() => run("pw", () => api({ action: "setPassword", userId: row.id, password: pw }), `Password updated for ${row.email}`, () => setPw(""))}
            className="rounded-lg bg-[#2E6FE0] text-white text-[12px] font-extrabold px-3 py-1.5 cursor-pointer disabled:opacity-40">
            {busy === "pw" ? "Setting…" : "Set password"}
          </button>
        </div>
        <button disabled={busy !== null}
          onClick={() => run("reset", () => api({ action: "sendReset", userId: row.id }), `Reset link emailed to ${row.email}`)}
          className="mt-2 text-[12px] font-extrabold text-[#2E6FE0] underline cursor-pointer disabled:opacity-40">
          {busy === "reset" ? "Sending…" : "…or email them a reset link"}
        </button>
      </div>

      {!isSelf && (
        <button disabled={busy !== null}
          onClick={() => {
            if (!confirm(`Remove ${row.displayName || row.email}?\n\nThis deletes their account, progress and any lessons they authored. Teams they coach move to you. This can't be undone.`)) return;
            void run("del", () => api({ action: "delete", userId: row.id }), `${row.email} removed`);
          }}
          className="self-start text-[12px] font-extrabold text-[#E0463B] cursor-pointer disabled:opacity-40">
          {busy === "del" ? "Removing…" : "Remove user"}
        </button>
      )}
    </div>
  );
}

// ───────────────────────────────── bits ──────────────────────────────────────
const INPUT = "w-full rounded-lg border-2 border-[rgba(20,60,35,.12)] bg-white px-3 py-1.5 text-sm font-bold text-[#16241c]";
const SMALLBTN = "shrink-0 rounded-lg bg-[#f3f7f2] border border-[rgba(20,60,35,.12)] text-[12px] font-extrabold px-3 cursor-pointer text-[#1F6E3D]";

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="text-[11px] font-extrabold tracking-wide text-[#5d6f63] uppercase mb-1">{label}</p>
      {children}
    </div>
  );
}
function Seg({ value, onChange, options }: { value: string; onChange: (v: string) => void; options: Array<[string, string]> }) {
  return (
    <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
      {options.map(([v, l]) => (
        <button key={v} onClick={() => onChange(v)} className={clsx(
          "rounded-lg py-1.5 text-[12px] font-extrabold border-2 cursor-pointer",
          value === v ? "bg-[#16241c] text-white border-[#16241c]" : "bg-white text-[#5d6f63] border-[rgba(20,60,35,.12)]"
        )}>{l}</button>
      ))}
    </div>
  );
}
function TeamPicker({ teams, value, onChange }: { teams: Team[]; value: string[]; onChange: (v: string[]) => void }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {teams.map((t) => {
        const on = value.includes(t.id);
        return (
          <button key={t.id} onClick={() => onChange(on ? value.filter((x) => x !== t.id) : [...value, t.id])}
            className={clsx("rounded-full px-3 py-1 text-[12px] font-extrabold border-2 cursor-pointer",
              on ? "bg-[#2B8A4E] text-white border-[#2B8A4E]" : "bg-white text-[#5d6f63] border-[rgba(20,60,35,.12)]")}>
            {on ? "✓ " : ""}{t.name}
          </button>
        );
      })}
    </div>
  );
}
