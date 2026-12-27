-- 012_profile_gender_move_in.sql
-- Gender and desired move-in month, so they survive a sign-out and other users can see and filter by them.
--
-- Both are optional. NULL gender means "did not say"; NULL move_in means "flexible". A month is stored as
-- 'YYYY-MM'. There is deliberately no rule tying it to today's date: a month that has passed stays valid in the
-- database (the frontend reads it as flexible), otherwise old rows could no longer be updated.
--
-- Row Level Security and the table-level grants of 001 already cover new columns, so no policy changes are
-- needed. Demo rows are left empty: the app takes demo profiles from its own seed data.
--
-- DEPLOY ORDER: this runs in Railway's pre-deploy step before the backend that lists these columns in
-- PROFILE_COLUMNS starts. Do not deploy that backend to a database that has not run this file.

alter table public.profiles
  add column if not exists gender text,
  add column if not exists move_in text;

alter table public.profiles
  drop constraint if exists profiles_gender_valid,
  add constraint profiles_gender_valid check (gender in ('f', 'm')),
  drop constraint if exists profiles_move_in_valid,
  add constraint profiles_move_in_valid check (move_in ~ '^[0-9]{4}-(0[1-9]|1[0-2])$');
