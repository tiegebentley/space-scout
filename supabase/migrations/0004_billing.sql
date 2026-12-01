-- Soccer IQ Lab — free trial + Stripe subscriptions
--
-- • Every player gets a 14-day trial from sign-up (existing players: 14 days from
--   when this migration runs). Masters and coaches never need a subscription.
-- • A player is covered by their OWN subscription (parent buys for one player) or
--   by a TEAM subscription their coach bought.
-- • Billing columns can only be changed by the server (service role) or a master,
--   never by the user themselves.
-- Safe to re-run.

-- ── profile billing fields ──────────────────────────────────────────────────
alter table public.profiles add column if not exists trial_ends_at timestamptz;
alter table public.profiles add column if not exists comped boolean not null default false;
alter table public.profiles add column if not exists stripe_customer_id text;
update public.profiles set trial_ends_at = now() + interval '14 days' where trial_ends_at is null;
alter table public.profiles alter column trial_ends_at set default (now() + interval '14 days');

-- Users may edit their own display name, but never their own trial / comp /
-- Stripe fields (the self-update RLS policy only protects `role`).
create or replace function public.siq_guard_billing_fields()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  -- Only app users editing through the API are restricted. The server (service
  -- role), masters, and direct database work (no signed-in user) pass through.
  if auth.uid() is null or coalesce(auth.role(), '') = 'service_role' or public.ss_is_master(auth.uid()) then
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.trial_ends_at := now() + interval '14 days';
    new.comped := false;
    new.stripe_customer_id := null;
  else
    new.trial_ends_at := old.trial_ends_at;
    new.comped := old.comped;
    new.stripe_customer_id := old.stripe_customer_id;
  end if;
  return new;
end $$;
drop trigger if exists siq_guard_billing on public.profiles;
create trigger siq_guard_billing before insert or update on public.profiles
  for each row execute function public.siq_guard_billing_fields();

-- ── subscriptions (mirrored from Stripe by the webhook) ──────────────────────
create table if not exists public.subscriptions (
  id                   text primary key,            -- Stripe subscription id
  user_id              uuid not null references auth.users(id) on delete cascade,
  kind                 text not null check (kind in ('player', 'team')),
  status               text not null,               -- Stripe status: active, trialing, past_due, canceled…
  quantity             integer not null default 1,
  billing_interval     text,                        -- month | year
  current_period_end   timestamptz,
  cancel_at_period_end boolean not null default false,
  stripe_customer_id   text,
  updated_at           timestamptz not null default now()
);
alter table public.subscriptions add column if not exists billing_interval text;
create index if not exists subscriptions_user_idx on public.subscriptions (user_id);
alter table public.subscriptions enable row level security;
drop policy if exists subs_select_own on public.subscriptions;
create policy subs_select_own on public.subscriptions
  for select to authenticated
  using (user_id = auth.uid() or public.ss_is_master(auth.uid()));
-- Since Oct 30 2026, new public tables need explicit grants for the Data API.
grant select on public.subscriptions to authenticated;
grant all on public.subscriptions to service_role;

-- ── access check (the single source of truth) ───────────────────────────────
-- status: staff | comped | paid | trial | expired
create or replace function public.siq_access(uid uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  p record;
  live constant text[] := array['active', 'trialing', 'past_due'];
begin
  select role, trial_ends_at, comped into p from public.profiles where id = uid;
  if not found then
    return jsonb_build_object('status', 'trial', 'trial_ends_at', now() + interval '14 days');
  end if;
  if p.role in ('master', 'coach') then
    return jsonb_build_object('status', 'staff');
  end if;
  if p.comped then
    return jsonb_build_object('status', 'comped');
  end if;
  if exists (select 1 from public.subscriptions s
             where s.user_id = uid and s.kind = 'player' and s.status = any (live)) then
    return jsonb_build_object('status', 'paid', 'via', 'self');
  end if;
  if exists (select 1 from public.siq_team_members m
             join public.siq_teams t on t.id = m.team_id
             join public.subscriptions s on s.user_id = t.coach_id and s.kind = 'team' and s.status = any (live)
             where m.user_id = uid) then
    return jsonb_build_object('status', 'paid', 'via', 'team');
  end if;
  if p.trial_ends_at is not null and p.trial_ends_at > now() then
    return jsonb_build_object('status', 'trial', 'trial_ends_at', p.trial_ends_at);
  end if;
  return jsonb_build_object('status', 'expired', 'trial_ends_at', p.trial_ends_at);
end $$;

-- Callable by a signed-in user for THEMSELVES only.
create or replace function public.siq_my_access()
returns jsonb language sql stable security definer set search_path = public as $$
  select public.siq_access(auth.uid());
$$;

revoke all on function public.siq_access(uuid) from public, anon, authenticated;
grant execute on function public.siq_access(uuid) to service_role;
revoke all on function public.siq_my_access() from public, anon;
grant execute on function public.siq_my_access() to authenticated;
