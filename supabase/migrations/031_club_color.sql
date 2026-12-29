-- ============================================================
-- Migration 031 — A color for each club's card
--
-- Run this BEFORE deploying the app code that reads clubs.color.
-- Every existing club becomes gold. Nothing anyone can see changes
-- until the app code that uses it is live.
--
-- Safe to run more than once.
-- ============================================================

begin;

alter table public.clubs add column if not exists color text not null default 'gold';

alter table public.clubs drop constraint if exists clubs_color_check;
alter table public.clubs add constraint clubs_color_check
  check (color in ('gold', 'tomato', 'olive', 'plum'));

-- Migration 029 lists the columns owners can change, one by one
grant update (color) on public.clubs to authenticated;

commit;
