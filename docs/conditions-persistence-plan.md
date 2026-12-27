# Plan: persisting explicit conditions and lifestyle across devices (migration NNN)

> Note (27 Dec 2026): written on `feat/mary-ui-languages`. When the branch was merged into `Dev`, some of it changed: the languages migration is `008_profile_languages.sql`, and the questionnaire wording, the own-practice questions, the personality display, the 0% default minimum and the filters on Matches stayed as in `Dev`. Groups are built. `CLAUDE.md` describes the current state.

Status: **plan only**. Nothing here is applied. Migration NNN stays in `docs/proposed-migrations/`, the backend and
`frontend/src/store/cloud.ts` are unchanged, and matching is untouched.

## Why it is needed today

| Data | Local (`shutafit-v1`) | Database | Visible to other users |
|---|---|---|---|
| Smoking / pets **not suitable** | yes | `ok_with_smoker`, `ok_with_pet` | yes |
| Kosher / Shabbat **required** | yes | `keeps_*` + `*_is_deal_breaker` | yes |
| Smoking / pets **required** | `conditionPrefs` | no | no |
| Kosher / Shabbat **not suitable** | `conditionPrefs` | no | no |
| Hosting (any state), `hostsPartners` | yes | no | no |
| Lifestyle chips | `lifestyle` | no | no (others see habit-derived chips for real users) |
| Spoken languages | yes | `languages`, migration **008** (not applied) | after 008 |

## Steps (in this order; each is a separate, reviewable change)

1. **Decisions from Michelle** (below). No code before these.
2. **Migration NNN** (copy `docs/proposed-migrations/NNN_profile_conditions_lifestyle.sql` to `backend/db/migrations/`):
   `condition_prefs jsonb not null default '{}'`, `hosts_partners boolean`, `lifestyle text[]` (null = never chosen).
   Additive and nullable/defaulted, so old clients and rows keep working. RLS needs no change: the columns live on
   `profiles`, whose policies already cover read of other users' rows and write of one's own row. Apply on the **dev** Neon
   branch first; production after the dev deploy is verified. Lia owns the Neon/Railway deploy.
3. **Backend** (`backend/src/routes.ts`): add the three columns to `PROFILE_COLUMNS`; validate like `languageIds`:
   `condition_prefs` must be an object, keys in `smoking|pets|shabbat|kosher|hosting`, values `required|excluded`;
   `lifestyle` max 8 ids from the eight allowed; `hosts_partners` boolean or null. Reject anything else with 400.
   `PUT /api/profile` is a full-row upsert: a client that omits a column must not wipe it, so either treat an absent
   column as "keep" (preferred) or require all columns. Add tests (`backend/src/*.test.ts`, as for languages).
4. **Frontend sync** (`cloud.ts`, `useApp.ts`): add the fields to `toRow`/`fromRow`; read `undefined` (column missing)
   differently from `null`/empty (never chosen). Replace the "local-only, keep across login sync" lines in `hydrate`
   with the same dirty/aware bookkeeping used for languages (`languagesDirty` / `languagesAware`): a local change not
   yet confirmed by the database wins; once confirmed, the database is the source of truth; first login on a new device
   adopts the database value.
5. **Other users' cards**: no UI change needed. `cardConditions` / `cardLifestyle` already read `conditionPrefs` and
   `lifestyle`; `fromRow` will fill them. Demo profiles in migration 003 also need these columns (a new migration
   seeding them, not an edit of 003) if demo users must look the same in the database as in `seedProfiles.ts`.
6. **Tests**: migration against an isolated in-memory Postgres (not the shared Neon), API validation, round-trip
   `toRow`/`fromRow`, login-sync matrix (dirty / aware / cleared / old backend without the columns).
7. **Deploy order**: migration, backend, frontend (as for 008). A frontend deployed before the backend must keep
   working: columns absent from responses mean "not supported yet".

## Dependencies

- Migration 008 (languages) is independent but should go first or together; the same sync pattern is reused.
- Lia: applying migrations and deploying to the shared Neon branches (`dev`, then `production`).
- Michelle: the decisions below, and review of anything touching `backend/src/routes.ts` profile validation.

## Decisions that need Michelle's approval

1. **Enforcement.** Only smoking/pets *not suitable* and kosher/Shabbat *required* are enforced by `hardFilters.ts`.
   Should smoking/pets *required*, kosher/Shabbat *not suitable* and hosting (either way) become hard filters, scoring
   inputs, or stay display-only? Persisting them does not change this, but users will then see conditions that the
   matcher ignores.
2. **Kosher / Shabbat coupling.** Matching reads "required" as `keeps* && *IsDealBreaker`. Selecting *required kosher*
   therefore also sets the person's own `keepsKosher = true` (and it stays true when the chip is cleared). That is a
   silent change of a personal habit made only so the legacy rule fires. Options: (a) keep as is and document;
   (b) change `hardFilters.ts` to read a separate "roommate must keep" flag (a matching change); (c) add a distinct
   column. Not changed here.
3. **Existing users' defaults.** Before this change onboarding started with `okWithSmoker = false`, so existing rows
   cannot be told apart from an explicit "smokers not suitable". New users now start neutral (`true`). Existing rows are
   preserved as they are (legacy matching unchanged); should they be left alone or re-asked in a one-time prompt?
4. **Own practices no longer asked** (`smokes`, `hasPet`, `keepsKosher`, `keepsShabbat`, `hostsPartners`): new users keep
   defaults `false`/`undefined`, which the "Conditions" bar on the match tab and the symmetric `smokes`/`hasPet` checks still
   read. Confirm that is acceptable, or define how the matcher should treat "unknown".
5. **Lifestyle fallback.** Profiles saved before the field existed (and real users loaded from the database) still show
   chips derived from habit answers. New profiles store an explicit selection (empty by default). Keep the fallback for
   legacy data, or hide lifestyle for anyone without an explicit selection?
6. **Lifestyle vs habit scales.** An explicit chip (e.g. "quiet") can contradict the habit answer (noise = 5). Which wins
   for scoring and for the "gaps" text?
7. **Seeded demo users.** Frontend `seedProfiles.ts` now carries explicit conditions/lifestyle; the DB seed rows do not.
   Decide whether the DB demo rows should be brought in line (needs a new migration) or demo users remain frontend-only.
