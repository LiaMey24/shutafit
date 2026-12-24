-- 004_profile_languages.sql
-- Spoken languages for a profile (multi-select in onboarding and My Profile).
--
-- Stored as stable lowercase ISO 639 codes ('he', 'en', 'ru', 'ar', 'fr', 'es', ...), never as
-- translated labels. The API (backend/src/routes.ts) validates every code against ^[a-z]{2,3}$ and
-- allows at most 12; the labels live in the frontend dictionaries, so adding a language needs no
-- migration.
--
-- Existing rows (including the demo profiles of 003) get the empty array. Row Level Security and the
-- table-level grants of 001 already cover a new column, so no policy changes are needed.
--
-- DEPLOY ORDER: this runs in Railway's pre-deploy step before the backend that lists 'languages' in
-- PROFILE_COLUMNS starts. Do not deploy that backend to a database that has not run this file.

alter table public.profiles
  add column if not exists languages text[] not null default '{}';

alter table public.profiles
  drop constraint if exists profiles_languages_max_12,
  add constraint profiles_languages_max_12 check (cardinality(languages) <= 12);
