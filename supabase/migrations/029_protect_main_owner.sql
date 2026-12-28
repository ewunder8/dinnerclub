-- ============================================================
-- Migration 029 — Protect a club's main owner
--
-- Co-owners also have role 'owner'; clubs.owner_id says who the main
-- owner is. Can run before or after the app code.
--
-- Safe to run more than once.
-- ============================================================

begin;

-- SECURITY DEFINER so the check doesn't depend on what the caller can see.
create or replace function public.auth_can_remove_member(p_club_id uuid, p_user_id uuid)
returns boolean language sql security definer stable set search_path = '' as $$
  select public.auth_is_club_owner(p_club_id)
  and not exists (
    select 1 from public.clubs c
    where c.id = p_club_id
      and c.owner_id = p_user_id
  );
$$;

revoke execute on function public.auth_can_remove_member(uuid, uuid) from public, anon;
grant  execute on function public.auth_can_remove_member(uuid, uuid) to authenticated;

-- Was: a co-owner could remove the main owner from the club.
-- Now: owners can remove anyone except the main owner. People can still leave.
drop policy if exists "club_members: can leave or be removed" on public.club_members;

create policy "club_members: can leave or be removed"
  on public.club_members for delete to authenticated
  using (user_id = auth.uid() or public.auth_can_remove_member(club_id, user_id));

-- Was: a co-owner could change any column, so they could make themselves the
-- main owner. Now: owner_id only changes through the server's transfer action.
-- A new clubs column that owners can edit needs adding to this grant.
revoke update on public.clubs from anon, authenticated;
grant update (name, emoji, city, vibe, frequency, members_can_invite, open_seats_enabled)
  on public.clubs to authenticated;

commit;
