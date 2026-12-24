# Handover for Michelle: conditions, lifestyle and spoken languages

Branch `feat/mary-ui-languages` (local, not pushed). Your matching code is **unchanged**: `hardFilters.ts`, `score.ts`, `insights.ts` are byte-identical to `Dev`. Everything below is additive and optional, so old profiles and old saved data keep working.

## 1. Practising vs accepting (the distinction the UI relies on)

| | Practising (own habit) | Accepting / requiring in a shared home (roommate preference) |
|---|---|---|
| Question it answers | What do **I** do? | What do I want from the **people I live with**? |
| Stored in | `filters.smokes`, `hasPet`, `keepsKosher`, `keepsShabbat`, `hostsPartners` (new) | `filters.okWithSmoker`, `okWithPet`, `kosherIsDealBreaker`, `shabbatIsDealBreaker`, and `conditionPrefs` (new) |
| Example | "I smoke" | "Smokers are not for me" |
| States | yes / no | **required** (must have it), **excluded** (not acceptable), **neutral** (fine either way, the default) |

"Neutral" means *accepting or indifferent*. "Required" never means "I do it myself"; "excluded" means "I do not accept it in the home". A person can practise something and still exclude it for others (a smoker who wants a smoke-free flat) and the app stores both without one overriding the other.

## 2. Is it really independent? (verified by tests in `conditions.test.ts`)

- **Smoking, pets, hosting: yes.** Own practice and preference are separate fields; changing one never changes the other.
- **Kosher and Shabbat: NO, legacy coupling.** `hardFilters.ts` blocks only when `keeps* && *IsDealBreaker && !other.keeps*`, i.e. a deal-breaker is meaningful only if I keep it myself. Consequences:
  1. Choosing "required kosher/Shabbat" in the UI also sets my own `keeps*` to true (otherwise the choice would be silently ignored).
  2. Turning my own practice off in the "my habits" section also clears the required preference.
  3. Not representable in an enforced way: "I do not keep Shabbat but I need a Shabbat-observant roommate".
  4. A profile with `*IsDealBreaker=true` and `keeps*=false` (none exist in the 20 demo profiles) is treated as no preference by both the engine and the UI.
  **Decision for you:** keep the coupling, or make the deal-breaker independent of own practice (then `oneWay()` would need `a.shabbatIsDealBreaker && !b.keepsShabbat`, which changes who sees whom and needs a data check of existing users).

## 3. New fields (all optional on `Profile`, all local-only today)

| Field | Meaning | Where it lives now |
|---|---|---|
| `conditionPrefs` | `{smoking|pets|shabbat|kosher|hosting: 'required'|'excluded'}` for the states the legacy fields cannot express | device (localStorage `shutafit-v1`) |
| `hostsPartners` | own practice: hosts a romantic partner overnight | device |
| `lifestyle` | up to 8 chips: `workFromHome, quiet, earlyBird, nightOwl, hostsFriends, lgbtq, vegetarian, vegan` | device |
| `languages` | spoken languages, ids `he,en,ru,ar,fr,es` | **database** (migration 004, drafted, not applied) |

`src/matching/conditions.ts` maps the UI onto the legacy fields: smoking/pets *excluded* write `okWithSmoker/okWithPet=false`; kosher/Shabbat *required* write `keeps* + *IsDealBreaker`; everything else goes to `conditionPrefs`. `conditionState(p, id)` reads it back (legacy fields win).

## 4. Proposed migration

`docs/proposed-migrations/005_profile_conditions_lifestyle.sql`: `condition_prefs jsonb not null default '{}'`, `hosts_partners boolean` (null = unknown), `lifestyle text[]` (null = never chosen). It is **outside** `backend/db/migrations` on purpose; it was only syntax-checked on a throwaway in-memory Postgres. Nothing was applied to Neon.

## 5. Matching decisions we need from you

1. **Enforcement.** Not enforced today: required smoking/pets, excluded kosher/Shabbat, both hosting states. They are visible on cards/profile and usable in Discover's filters, but "required" does not remove anyone from the deck. Enforce (changes who sees whom), or keep descriptive?
2. **Kosher/Shabbat coupling** (section 2).
3. **"Required smoking/pets" semantics:** the roommate must smoke / must have a pet. Keep, or hide those two chips?
4. **Score:** lifestyle chips do not affect `matchScore`; only the five habit scales do. `categoryScores` is unchanged.
5. **Spoken languages:** shown and filterable (any-of), not scored. Say if you want it in the score.

## 6. Missing-data handling (current behaviour)

- `hostsPartners` unknown (demo profiles, existing users): "required hosting" filter **hides** them, "not for me" hosting **keeps** them.
- `lifestyle` undefined: the five traits derived from habit answers are shown/filtered; the three new chips (LGBTQ+, vegetarian, vegan) are simply absent, so a filter on them hides such profiles.
- `languages` missing/empty: hidden while a language filter is on.
- `conditionPrefs` undefined = all neutral. `normalize()`-style safety: every reader tolerates `undefined`.
- Gender/move-in (existing local-only fields) behave the same way.

## 7. Lifestyle conflicts

A chip and a habit scale can disagree (chip "quiet home", noise answer 4). Nothing reconciles them: the chips are what the person *says* (shown on cards, used by the lifestyle filter), the scales are what the *score* uses. Choosing chips never edits the scales, and the questionnaire answers are never deleted. If you want consistency: either derive chips from scales only (drop the free choice), or add a "conflict" hint in the match-details tab. The only chips with a matching scale are the first five.

## 8. Backend work still needed for cross-device persistence

1. Decide section 5, then move the proposal to `backend/db/migrations/005_...sql` (deploy order: migration, backend, frontend).
2. `backend/src/routes.ts`: add `condition_prefs`, `hosts_partners`, `lifestyle` to `PROFILE_COLUMNS`; validators like `languageIds()` (object with only the five keys and `required|excluded`; ids from the eight; boolean). `PUT /profile` is a full-row upsert, so the frontend must always send the three fields.
3. `frontend/src/store/cloud.ts`: add them to `toRow`/`fromRow` (`fromRow` returns `undefined` when the column is absent, as for languages, so the frontend still works against an old backend).
4. `useApp.hydrate`: today the three fields are copied from the local profile on login. Switch them to the languages rules (`dirty`/`aware`: database wins once the column exists; first sync uploads local-only values).
5. Demo rows: backfill `hosts_partners` (and optionally `lifestyle`) for the 20 `is_demo` profiles in a data migration, or keep treating them as unknown.
6. Tests: backend validation tests; an end-to-end run on an isolated database like the languages one (PGlite works); frontend sync tests for the three fields.
7. No RLS change needed (the policies are row-level and cover new columns).

## 9. Demo mode (no sign-in)

Without `VITE_NEON_*` the app runs offline. Onboarding offers "Try it with a demo profile" (`src/data/demoProfile.ts`), My Profile can edit languages, conditions and lifestyle in place, "Restore demo profile" returns to the sample, "Reset demo data" clears everything. `loadDemoProfile` is a no-op when login is configured, and nothing is ever sent to the database without a signed-in user.
