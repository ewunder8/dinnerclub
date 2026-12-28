-- ============================================================
-- Migration 026 — Lock down club joining, invites and cohosts
--
-- DEPLOY THE APP CODE FIRST, then run this. Joining a club now goes
-- through the server (service role) after the invite is validated;
-- the previous app version joins from the user's own session, which
-- these rules block.
--
-- Safe to run more than once.
-- ============================================================

begin;

-- ============================================================
-- HELPER FUNCTIONS
-- SECURITY DEFINER so they can check tables without tripping RLS.
-- ============================================================

-- Did the current user just create this club? True only while it has no
-- members, so a former owner can't use it to get back in.
create or replace function public.auth_can_claim_new_club(p_club_id uuid)
returns boolean language sql security definer stable set search_path = '' as $$
  select exists (
    select 1 from public.clubs c
    where c.id = p_club_id
      and c.owner_id = auth.uid()
  )
  and not exists (
    select 1 from public.club_members m
    where m.club_id = p_club_id
  );
$$;

-- Owners can always invite; members only when members_can_invite is on.
create or replace function public.auth_can_invite_to_club(p_club_id uuid)
returns boolean language sql security definer stable set search_path = '' as $$
  select exists (
    select 1
    from public.club_members m
    join public.clubs c on c.id = m.club_id
    where m.club_id = p_club_id
      and m.user_id = auth.uid()
      and (m.role = 'owner' or c.members_can_invite)
  );
$$;

create or replace function public.auth_is_dinner_creator(p_dinner_id uuid)
returns boolean language sql security definer stable set search_path = '' as $$
  select exists (
    select 1 from public.dinners d
    where d.id = p_dinner_id
      and d.created_by = auth.uid()
  );
$$;

-- Only the dinner's creator can add cohosts, and only from the dinner's club.
create or replace function public.auth_can_add_cohost(p_dinner_id uuid, p_user_id uuid)
returns boolean language sql security definer stable set search_path = '' as $$
  select exists (
    select 1
    from public.dinners d
    join public.club_members m on m.club_id = d.club_id
    where d.id = p_dinner_id
      and d.created_by = auth.uid()
      and m.user_id = p_user_id
  );
$$;

revoke execute on function public.auth_can_claim_new_club(uuid)     from public, anon;
revoke execute on function public.auth_can_invite_to_club(uuid)     from public, anon;
revoke execute on function public.auth_is_dinner_creator(uuid)      from public, anon;
revoke execute on function public.auth_can_add_cohost(uuid, uuid)   from public, anon;
grant  execute on function public.auth_can_claim_new_club(uuid)     to authenticated;
grant  execute on function public.auth_can_invite_to_club(uuid)     to authenticated;
grant  execute on function public.auth_is_dinner_creator(uuid)      to authenticated;
grant  execute on function public.auth_can_add_cohost(uuid, uuid)   to authenticated;

-- ============================================================
-- CLUB MEMBERS
-- Was: anyone could add themselves to any club, with any role.
-- Now: the only direct insert is a creator claiming their new club.
-- Everyone else joins through the server with a valid invite.
-- ============================================================

drop policy if exists "club_members: can join" on public.club_members;
drop policy if exists "club_members: creator can claim new club" on public.club_members;

create policy "club_members: creator can claim new club"
  on public.club_members for insert to authenticated
  with check (
    user_id = auth.uid()
    and role = 'owner'
    and public.auth_can_claim_new_club(club_id)
  );

-- ============================================================
-- INVITE LINKS
-- Was: every active token was readable, even when logged out.
-- Now: only people allowed to share the invite can see it.
--
-- The "club_id is null" check on dinner invites matters: without it,
-- someone could attach another club's id to their own dinner's invite.
-- ============================================================

drop policy if exists "Anyone can view active invite links" on public.invite_links;
drop policy if exists "invite_links: authenticated can read" on public.invite_links;
drop policy if exists "Users can view invites sent to their email" on public.invite_links;
drop policy if exists "invite_links: members can create" on public.invite_links;
drop policy if exists "invite_links: members can update (revoke)" on public.invite_links;
drop policy if exists "invite_links: inviters can read" on public.invite_links;
drop policy if exists "invite_links: inviters can create" on public.invite_links;
drop policy if exists "invite_links: inviters can update" on public.invite_links;

create policy "invite_links: inviters can read"
  on public.invite_links for select to authenticated
  using (
    (club_id is not null and public.auth_can_invite_to_club(club_id))
    or (club_id is null and public.auth_is_dinner_creator(dinner_id))
  );

create policy "invite_links: inviters can create"
  on public.invite_links for insert to authenticated
  with check (
    created_by = auth.uid()
    and (
      (club_id is not null and dinner_id is null and public.auth_can_invite_to_club(club_id))
      or (club_id is null and public.auth_is_dinner_creator(dinner_id))
    )
  );

create policy "invite_links: inviters can update"
  on public.invite_links for update to authenticated
  using (
    (club_id is not null and public.auth_can_invite_to_club(club_id))
    or (club_id is null and public.auth_is_dinner_creator(dinner_id))
  )
  with check (
    (club_id is not null and dinner_id is null and public.auth_can_invite_to_club(club_id))
    or (club_id is null and public.auth_is_dinner_creator(dinner_id))
  );

-- ============================================================
-- DINNER COHOSTS
-- Was: any signed-in user could read, add or remove any cohost.
-- Now: people on the dinner can read; only its creator can change them.
-- ============================================================

drop policy if exists "authenticated read" on public.dinner_cohosts;
drop policy if exists "authenticated insert" on public.dinner_cohosts;
drop policy if exists "authenticated delete" on public.dinner_cohosts;
drop policy if exists "dinner_cohosts: dinner guests can read" on public.dinner_cohosts;
drop policy if exists "dinner_cohosts: creator can add" on public.dinner_cohosts;
drop policy if exists "dinner_cohosts: creator can remove" on public.dinner_cohosts;

create policy "dinner_cohosts: dinner guests can read"
  on public.dinner_cohosts for select to authenticated
  using (public.auth_can_access_dinner(dinner_id));

create policy "dinner_cohosts: creator can add"
  on public.dinner_cohosts for insert to authenticated
  with check (
    added_by = auth.uid()
    and public.auth_can_add_cohost(dinner_id, user_id)
  );

create policy "dinner_cohosts: creator can remove"
  on public.dinner_cohosts for delete to authenticated
  using (public.auth_is_dinner_creator(dinner_id));

commit;
