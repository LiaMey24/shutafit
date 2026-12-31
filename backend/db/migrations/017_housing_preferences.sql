-- 017_housing_preferences.sql
-- Two optional answers from sign-up step 2: how many additional roommates I want, and the type of housing.
-- Both are null for profiles that never answered. They are shown on profiles and affect no matching.
-- The table's existing RLS policies and grants cover the new columns.

alter table public.profiles
  add column roommate_count text check (roommate_count in ('1', '2', '3', '4+', 'any')),
  add column housing_type text check (housing_type in ('sharedApartment', 'room', 'sharedStudio'));
