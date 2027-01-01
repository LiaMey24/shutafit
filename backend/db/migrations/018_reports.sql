-- 018_reports.sql
-- A signed-in user reports another profile. The team reads the table in the database; the app never does.
--
-- No foreign keys on purpose: a reported person may delete their own profile (profiles_delete_own), and that
-- must not erase the reports about them. The insert policy checks that the profile exists at that moment.
-- The primary key allows one report per reporter and reported person.

create table public.reports (
  reporter_id text not null,
  reported_id text not null,
  reason text not null check (reason in ('fake', 'harassment', 'offensive', 'spam', 'other')),
  note text check (char_length(note) <= 500),
  created_at timestamptz not null default now(),
  primary key (reporter_id, reported_id),
  check (reporter_id <> reported_id)
);

alter table public.reports enable row level security;

-- Neon gives `authenticated` full access to every new table by default. Start from nothing: a user may only
-- add a row. No select, update or delete, and created_at cannot be chosen.
revoke all on public.reports from authenticated;
grant insert (reporter_id, reported_id, reason, note) on public.reports to authenticated;

create policy reports_insert_own on public.reports for insert to authenticated
  with check (reporter_id = current_uid() and exists (select 1 from public.profiles p where p.id = reported_id));
