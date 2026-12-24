-- PROPOSAL ONLY. Deliberately NOT in backend/db/migrations, so `npm run migrate` can never apply it by accident.
-- Needs Michelle's decision on matching first (see docs/integration-gaps.md, "Conditions and lifestyle").
-- To adopt: copy to backend/db/migrations/005_..., then add the three columns to PROFILE_COLUMNS in
-- backend/src/routes.ts (with validation like languageIds) and to toRow/fromRow in frontend/src/store/cloud.ts.
-- Deploy order: migration first, then the backend, then the frontend (same as 004).

alter table public.profiles
  -- Roommate conditions the legacy columns (ok_with_smoker, ok_with_pet, *_is_deal_breaker) cannot express:
  -- {"smoking":"required","shabbat":"excluded","hosting":"required"}; keys smoking|pets|shabbat|kosher|hosting.
  add column if not exists condition_prefs jsonb not null default '{}',
  -- Own practice for the "hosting romantic partners overnight" condition; null = not answered.
  add column if not exists hosts_partners boolean,
  -- Lifestyle chips; null = not chosen yet (clients derive them from the habit answers).
  add column if not exists lifestyle text[];

alter table public.profiles
  drop constraint if exists profiles_condition_prefs_shape,
  -- The allowed keys and values are validated by the API (a CHECK cannot contain a subquery).
  add constraint profiles_condition_prefs_shape check (jsonb_typeof(condition_prefs) = 'object'),
  drop constraint if exists profiles_lifestyle_max_8,
  add constraint profiles_lifestyle_max_8 check (lifestyle is null or cardinality(lifestyle) <= 8);
