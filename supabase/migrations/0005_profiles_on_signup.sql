-- Soccer IQ Lab — make sure every account has a profile.
--
-- The live database never had the "create a profile on sign-up" trigger (0001
-- defined it, but the live schema diverged — see 0002's notes). Since Oct 2026,
-- 20 real sign-ups ended up with no profile: invisible on Manage Users, and the
-- access check treated them as "trial just started" forever.
-- Safe to re-run.

-- 0) The live profiles.role column has no default, so inserts that omit it got
--    NULL — which the self-update RLS policy (role = ss_role_of(uid), which
--    coalesces to 'player') then rejects. Default it and fix existing rows.
alter table public.profiles alter column role set default 'player';
update public.profiles set role = 'player' where role is null;

-- 1) Create a profile for every new auth user (player, 14-day trial).
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, role, display_name)
  values (new.id, 'player', coalesce(nullif(new.raw_user_meta_data->>'display_name', ''), split_part(new.email, '@', 1)))
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 2) Backfill anyone missing a profile. They never saw a trial countdown, so
--    their 14 days start now (column default) rather than from sign-up.
insert into public.profiles (id, role, display_name)
select u.id, 'player', coalesce(nullif(u.raw_user_meta_data->>'display_name', ''), split_part(u.email, '@', 1))
from auth.users u
where not exists (select 1 from public.profiles p where p.id = u.id)
on conflict (id) do nothing;

-- 3) Belt and braces: if a profile is ever missing again, the trial runs from
--    the account's sign-up date instead of never expiring.
create or replace function public.siq_access(uid uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  p record;
  signed_up timestamptz;
  live constant text[] := array['active', 'trialing', 'past_due'];
begin
  select role, trial_ends_at, comped into p from public.profiles where id = uid;
  if not found then
    select created_at into signed_up from auth.users where id = uid;
    if signed_up is not null and signed_up + interval '14 days' <= now() then
      return jsonb_build_object('status', 'expired', 'trial_ends_at', signed_up + interval '14 days');
    end if;
    return jsonb_build_object('status', 'trial', 'trial_ends_at', coalesce(signed_up, now()) + interval '14 days');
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
revoke all on function public.siq_access(uuid) from public, anon, authenticated;
grant execute on function public.siq_access(uuid) to service_role;
