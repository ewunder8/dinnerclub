-- ============================================================
-- 028: Remember which time zone a dinner is in
-- The server runs in UTC, so emails and reminders need to know the
-- dinner's own time zone. The browser that sets the time supplies it.
-- IANA name, e.g. 'America/Chicago'. Null on older rows: the app falls
-- back to America/Chicago (see lib/timezone.ts).
-- ============================================================

alter table public.dinners    add column if not exists timezone text;
alter table public.open_seats add column if not exists timezone text;
