-- 012_roommate_preferences.sql
-- Step 3 became four-level scales. These columns let other people's deal-breakers see the answers.
-- The table's existing RLS policies and grants cover the new columns.

alter table public.profiles
  -- {"smoking":1,"hosting":2,...}: 1 not for me, 2 prefer not, 3 neutral, 4 suits me. Validated by the API.
  add column if not exists roommate_prefs jsonb not null default '{}' check (jsonb_typeof(roommate_prefs) = 'object'),
  add column if not exists hosts_partners boolean,
  add column if not exists lifestyle text[] check (lifestyle is null or cardinality(lifestyle) <= 8);
