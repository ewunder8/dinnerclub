-- ============================================================
-- Migration 030 — Only people on a dinner can comment on it
--
-- Needs migration 027 (current rules in auth_can_access_dinner).
-- Can run before or after the app code: the app posts comments
-- through the server, which these rules don't affect.
--
-- Safe to run more than once.
-- ============================================================

begin;

-- Was: any signed-in user could comment on any dinner by its id.
-- Now: club members for club dinners; the creator and people with an
-- RSVP for one-offs. Always as themselves.

drop policy if exists "Users can insert their own comments" on public.dinner_comments;
drop policy if exists "dinner_comments: dinner guests can post" on public.dinner_comments;

create policy "dinner_comments: dinner guests can post"
  on public.dinner_comments for insert to authenticated
  with check (user_id = auth.uid() and public.auth_can_access_dinner(dinner_id));

commit;
