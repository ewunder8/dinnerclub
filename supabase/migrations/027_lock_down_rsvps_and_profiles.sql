-- ============================================================
-- Migration 027 — Lock down RSVPs and profiles
--
-- DEPLOY THE APP CODE FIRST, then run this. The previous app version
-- reads dietary and email settings from the user's own session, which
-- this blocks (whole queries fail, not just those columns).
--
-- Safe to run more than once.
-- ============================================================

begin;

-- ============================================================
-- DINNER ACCESS
-- Was: having an RSVP opened any dinner, including club dinners.
-- Now: club dinners are for current members only. The creator and
-- RSVP rules apply only to one-off dinners, as originally intended.
-- ============================================================

create or replace function public.auth_can_access_dinner(p_dinner_id uuid)
returns boolean language sql security definer stable set search_path = '' as $$
  select exists (
    select 1 from public.dinners d
    where d.id = p_dinner_id
      and (
        (d.club_id is not null and public.auth_is_club_member(d.club_id))
        or (
          d.club_id is null
          and (
            d.created_by = auth.uid()
            or exists (
              select 1 from public.rsvps r
              where r.dinner_id = d.id
                and r.user_id = auth.uid()
            )
          )
        )
      )
  );
$$;

-- ============================================================
-- RSVPS
-- Was: the club check looked the dinner up as the current user, so a
-- hidden club dinner looked like a one-off and was allowed.
-- One-off guests get their first RSVP from the server via their invite.
-- ============================================================

drop policy if exists "rsvps: can upsert own rsvp" on public.rsvps;
drop policy if exists "rsvps: can update own rsvp" on public.rsvps;

create policy "rsvps: can upsert own rsvp"
  on public.rsvps for insert to authenticated
  with check (user_id = auth.uid() and public.auth_can_access_dinner(dinner_id));

create policy "rsvps: can update own rsvp"
  on public.rsvps for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and public.auth_can_access_dinner(dinner_id));

-- ============================================================
-- PROFILES: WHO
-- Was: any signed-in user could read everyone.
-- Now: yourself, people in your clubs, and people on your dinners.
--
-- A club dinner's created_by is deliberately not used: the browser can
-- set it to anyone, which would reveal that person's profile.
-- ============================================================

create or replace function public.auth_can_view_user(p_user_id uuid)
returns boolean language sql security definer stable set search_path = '' as $$
  select
    exists (
      select 1
      from public.club_members me
      join public.club_members them on them.club_id = me.club_id
      where me.user_id = auth.uid()
        and them.user_id = p_user_id
    )
    or exists (
      select 1 from public.rsvps r
      where r.user_id = p_user_id
        and public.auth_can_access_dinner(r.dinner_id)
    )
    or exists (
      select 1 from public.dinners d
      where d.club_id is null
        and d.created_by = p_user_id
        and public.auth_can_access_dinner(d.id)
    );
$$;

revoke execute on function public.auth_can_view_user(uuid) from public, anon;
grant  execute on function public.auth_can_view_user(uuid) to authenticated;

drop policy if exists "users: authenticated can read all" on public.users;
drop policy if exists "users: connected people can read" on public.users;

create policy "users: connected people can read"
  on public.users for select to authenticated
  using (id = auth.uid() or public.auth_can_view_user(id));

-- ============================================================
-- PROFILES: WHICH COLUMNS
-- Row rules can't hide single columns, so dietary info and email
-- settings are only readable by the server, which applies
-- dietary_public. People can still save their own.
--
-- A new column on users is unreadable from the app until it is added
-- to this grant.
-- ============================================================

revoke select on public.users from anon, authenticated;
grant select (
  id, name, email, avatar_url, city, beli_connected, beli_username, created_at
) on public.users to authenticated;

commit;
