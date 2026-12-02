// Master-only admin API for managing users.
//   GET  → { users, teams } — every user (email, role, name, teams, sign-in info) + all teams
//   POST → { userId, role }                                   set a role (legacy shape)
//        → { action: "create", email, displayName?, role, password?, invite? }
//        → { action: "update", userId, displayName?, email?, role?, teamIds? }
//        → { action: "setPassword", userId, password }
//        → { action: "sendReset", userId }                    email a reset link
//        → { action: "delete", userId }
// Auth: the caller's session must resolve to role 'master' (checked server-side
// against profiles). Privileged work uses the service-role admin client, so the
// master check here is the real gate.
import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { getSupabaseServer } from "@/lib/supabase/server";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import type { Role } from "@/lib/auth/roles";
import { accessFor, syncTeamSeats } from "@/lib/billing";

const ROLES: Role[] = ["master", "coach", "player"];
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function requireMaster(): Promise<{ ok: true; uid: string } | { ok: false; status: number; msg: string }> {
  const supabase = await getSupabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { ok: false, status: 401, msg: "Not signed in" };
  const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).single();
  if (profile?.role !== "master") return { ok: false, status: 403, msg: "Master only" };
  return { ok: true, uid: user.id };
}

const bad = (msg: string, status = 400) => NextResponse.json({ error: msg }, { status });
const siteOrigin = (req: Request) => {
  const h = req.headers;
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const proto = h.get("x-forwarded-proto") ?? "https";
  return host ? `${proto}://${host}` : new URL(req.url).origin;
};
const checkPassword = (p: unknown) => (typeof p === "string" && p.length >= 8 ? null : "Password must be at least 8 characters");

export async function GET() {
  const gate = await requireMaster();
  if (!gate.ok) return bad(gate.msg, gate.status);

  const admin = getSupabaseAdmin();
  const [{ data: profiles, error: pErr }, { data: authList, error: aErr }, { data: teams }, { data: members }] = await Promise.all([
    admin.from("profiles").select("id, role, display_name"),
    admin.auth.admin.listUsers({ page: 1, perPage: 1000 }),
    admin.from("siq_teams").select("id, name, coach_id").order("created_at"),
    admin.from("siq_team_members").select("team_id, user_id"),
  ]);
  if (pErr || aErr) return bad((pErr || aErr)?.message ?? "Failed", 500);

  const authById = new Map(authList.users.map((u) => [u.id, u]));
  // Plan status per user (trial / paid / expired …). Empty until migration 0004 runs.
  const accessById = new Map(await Promise.all((profiles ?? []).map(async (p) => [p.id, await accessFor(p.id)] as const)));
  const teamIdsByUser = new Map<string, string[]>();
  for (const m of members ?? []) teamIdsByUser.set(m.user_id, [...(teamIdsByUser.get(m.user_id) ?? []), m.team_id]);
  const users = (profiles ?? []).map((p) => {
    const a = authById.get(p.id);
    return {
      id: p.id,
      email: a?.email ?? "",
      role: p.role as Role,
      displayName: p.display_name as string | null,
      createdAt: a?.created_at ?? null,
      lastSignIn: a?.last_sign_in_at ?? null,
      // Invited but hasn't set a password / signed in yet.
      pending: !!a && !a.last_sign_in_at && !!a.invited_at,
      // Picked "I'm a coach" at sign-up; a master turns them into a coach here.
      wantsCoach: p.role === "player" && a?.user_metadata?.signup_as === "coach",
      teamIds: teamIdsByUser.get(p.id) ?? [],
      access: accessById.get(p.id) ?? null,
      coachesTeamIds: (teams ?? []).filter((t) => t.coach_id === p.id).map((t) => t.id),
    };
  }).sort((a, b) => a.email.localeCompare(b.email));

  return NextResponse.json({ users, teams: (teams ?? []).map((t) => ({ id: t.id, name: t.name, coachId: t.coach_id })) });
}

export async function POST(req: Request) {
  const gate = await requireMaster();
  if (!gate.ok) return bad(gate.msg, gate.status);
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return bad("Bad request");
  const admin = getSupabaseAdmin();
  const action = (body.action as string | undefined) ?? "setRole";
  const userId = typeof body.userId === "string" ? body.userId : "";
  const isSelf = userId === gate.uid;

  // ── Create a user ──────────────────────────────────────────────────────────
  if (action === "create") {
    const email = String(body.email ?? "").trim().toLowerCase();
    const displayName = String(body.displayName ?? "").trim().slice(0, 60) || email.split("@")[0];
    const role = body.role as Role;
    if (!EMAIL_RE.test(email)) return bad("Enter a valid email address");
    if (!ROLES.includes(role)) return bad("Pick a role");

    let newId: string | undefined;
    if (body.invite) {
      // Supabase emails them a link to set their own password (lands on /auth/reset).
      const { data, error } = await admin.auth.admin.inviteUserByEmail(email, {
        data: { display_name: displayName },
        redirectTo: `${siteOrigin(req)}/auth/reset`,
      });
      if (error) return bad(error.message.includes("already") ? "Someone with that email already has an account" : error.message);
      newId = data.user?.id;
    } else {
      const pwErr = checkPassword(body.password);
      if (pwErr) return bad(pwErr);
      const { data, error } = await admin.auth.admin.createUser({
        email, password: String(body.password), email_confirm: true,
        user_metadata: { display_name: displayName },
      });
      if (error) return bad(error.message.includes("already") ? "Someone with that email already has an account" : error.message);
      newId = data.user?.id;
    }
    if (!newId) return bad("Could not create the user", 500);
    // The signup trigger creates the profile as a player; set the chosen role + name.
    const { error: upErr } = await admin.from("profiles").upsert({ id: newId, role, display_name: displayName });
    if (upErr) return bad(upErr.message, 500);
    return NextResponse.json({ ok: true, id: newId });
  }

  if (!userId) return bad("Missing userId");

  // ── Set role (legacy shape: { userId, role }) ───────────────────────────────
  if (action === "setRole") {
    const role = body.role as Role;
    if (!ROLES.includes(role)) return bad("Provide a valid role");
    if (isSelf && role !== "master") return bad("You can't change your own master role here.");
    const { error } = await admin.from("profiles").update({ role }).eq("id", userId);
    if (error) return bad(error.message, 500);
    return NextResponse.json({ ok: true });
  }

  // ── Edit name / email / role / teams ───────────────────────────────────────
  if (action === "update") {
    const patch: Record<string, unknown> = {};
    if (typeof body.displayName === "string") patch.display_name = body.displayName.trim().slice(0, 60) || null;
    if (body.role !== undefined) {
      const role = body.role as Role;
      if (!ROLES.includes(role)) return bad("Provide a valid role");
      if (isSelf && role !== "master") return bad("You can't change your own master role here.");
      patch.role = role;
    }
    if (typeof body.email === "string") {
      const email = body.email.trim().toLowerCase();
      if (!EMAIL_RE.test(email)) return bad("Enter a valid email address");
      const { data: cur } = await admin.auth.admin.getUserById(userId);
      if (cur.user?.email !== email) {
        const { error } = await admin.auth.admin.updateUserById(userId, { email, email_confirm: true });
        if (error) return bad(error.message.includes("already") ? "Someone with that email already has an account" : error.message);
      }
    }
    if (Object.keys(patch).length) {
      const { error } = await admin.from("profiles").update(patch).eq("id", userId);
      if (error) return bad(error.message, 500);
    }
    // Trial / free-access controls.
    if (typeof body.extendTrialDays === "number" && body.extendTrialDays > 0 && body.extendTrialDays <= 365) {
      const { data: cur } = await admin.from("profiles").select("trial_ends_at").eq("id", userId).single();
      const base = Math.max(Date.now(), cur?.trial_ends_at ? new Date(cur.trial_ends_at as string).getTime() : 0);
      const { error } = await admin.from("profiles").update({ trial_ends_at: new Date(base + body.extendTrialDays * 86400000).toISOString() }).eq("id", userId);
      if (error) return bad(error.message.includes("trial_ends_at") ? "Run the billing database update (migration 0004) first" : error.message, 500);
    }
    if (typeof body.comped === "boolean") {
      const { error } = await admin.from("profiles").update({ comped: body.comped }).eq("id", userId);
      if (error) return bad(error.message.includes("comped") ? "Run the billing database update (migration 0004) first" : error.message, 500);
    }
    if (Array.isArray(body.teamIds)) {
      const want = new Set((body.teamIds as unknown[]).filter((t): t is string => typeof t === "string"));
      const { data: have } = await admin.from("siq_team_members").select("team_id").eq("user_id", userId);
      const haveSet = new Set((have ?? []).map((r) => r.team_id as string));
      const add = [...want].filter((t) => !haveSet.has(t));
      const del = [...haveSet].filter((t) => !want.has(t));
      if (add.length) {
        const { error } = await admin.from("siq_team_members").insert(add.map((team_id) => ({ team_id, user_id: userId })));
        if (error) return bad(error.message, 500);
      }
      if (del.length) {
        const { error } = await admin.from("siq_team_members").delete().eq("user_id", userId).in("team_id", del);
        if (error) return bad(error.message, 500);
      }
      if (add.length || del.length) {
        const { data: ts } = await admin.from("siq_teams").select("coach_id").in("id", [...add, ...del]);
        for (const c of new Set((ts ?? []).map((t) => t.coach_id as string))) await syncTeamSeats(c);
      }
    }
    return NextResponse.json({ ok: true });
  }

  // ── Set a password directly ────────────────────────────────────────────────
  if (action === "setPassword") {
    const pwErr = checkPassword(body.password);
    if (pwErr) return bad(pwErr);
    const { error } = await admin.auth.admin.updateUserById(userId, { password: String(body.password) });
    if (error) return bad(error.message, 500);
    return NextResponse.json({ ok: true });
  }

  // ── Email a password-reset link ────────────────────────────────────────────
  if (action === "sendReset") {
    const { data: cur, error: gErr } = await admin.auth.admin.getUserById(userId);
    if (gErr || !cur.user?.email) return bad("User not found", 404);
    // Implicit flow so the link works on any device (no PKCE verifier needed).
    const anon = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
      auth: { flowType: "implicit", persistSession: false, autoRefreshToken: false },
    });
    const { error } = await anon.auth.resetPasswordForEmail(cur.user.email, { redirectTo: `${siteOrigin(req)}/auth/reset` });
    if (error) return bad(error.message, 500);
    return NextResponse.json({ ok: true });
  }

  // ── Delete a user ──────────────────────────────────────────────────────────
  if (action === "delete") {
    if (isSelf) return bad("You can't delete your own account here.");
    // Teams they coach move to you so players don't lose their team.
    await admin.from("siq_teams").update({ coach_id: gate.uid }).eq("coach_id", userId);
    await admin.from("training_sessions").update({ coach_id: gate.uid }).eq("coach_id", userId);
    await admin.from("siq_team_members").delete().eq("user_id", userId);
    const { error } = await admin.auth.admin.deleteUser(userId);
    if (error) return bad(error.message, 500);
    return NextResponse.json({ ok: true });
  }

  return bad("Unknown action");
}
