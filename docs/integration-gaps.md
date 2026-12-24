# Stitch UI: data and logic that do not exist yet

Written on branch `feat/mary-ui-languages` for integration with the rest of the team's work.
The approved Stitch screens ("Shutafit — Final UI") assume some data and behaviour that the app does not have.
Each item below was **left out of the UI on purpose** instead of being faked. "Owner" is a suggestion.

## Profile fields (`frontend/src/types.ts`, DB `profiles`)

| Needed by the design | Today | What to add |
|---|---|---|
| Roommate count ("how many roommates are you looking for?", filter + onboarding step 2). The number means *additional* roommates, not counting the user. | No field. | `Profile.roommateCount` (1, 2, 3, or "any") + DB column + a filter in `matching/searchFilters.ts`. |
| Room count (onboarding step 2). | No field. | `Profile.roomCount` + DB column (+ filter if wanted). |
| Housing type (shared apartment / room in an apartment / shared studio, onboarding step 2). | No field. | `Profile.housingType` + DB column. |
| Budget range (the design has min and max). | Only `filters.maxBudget`. | `filters.minBudget` if a minimum matters. |
| Spoken languages (multi-select in onboarding and My Profile). | **Built on this branch** (see "Spoken languages" below). Needs migration `004` applied before the new backend is deployed. | Apply `backend/db/migrations/004_profile_languages.sql` on the team's database (NOT applied by this branch). |
| `gender`, `moveIn` | Local-only (no DB column), already documented in CLAUDE.md. Real users without them are hidden by gender / move-in filters. | DB columns + cloud mapping. |

## Conditions and lifestyle

- **"Hosting a partner overnight"** (one of the five approved conditions): no field. Needs a boolean pair like the other deal-breakers (`hostsPartners` / `okWithPartners`) in `HardFilters`, in `passesHardFilters`, in the card (`matching/cardData.ts`) and in the filter sheet.
- **Lifestyle chips LGBTQ+ Friendly, vegetarian, vegan**: no data. The five other chips (works from home, quiet home, early bird, night owl, hosts friends) are *derived* from the 1–5 habit answers in `cardTraits()` (thresholds: presence ≥ 4, noise ≤ 2, sleep ≤ 2 / ≥ 4, guests ≥ 4). Those thresholds are a product decision to confirm; the card and the lifestyle filter both use them.
- **Filter locations**: the design wants searchable Israeli localities. The data model has 8 `AREAS` ids only.

## Matching and swipe logic

- **Daily swipe reset**: `today()` in `store/useApp.ts` uses the UTC date, so the free counter renews at 02:00/03:00 Israel time, not midnight. Left unchanged on request. The limit screen says "tomorrow", not "at midnight".
- **Per-category percentages on the card** (budget, area, conditions, lifestyle, move-in) are computed in `matching/cardData.ts` only to *explain* the result. The overall score is still `matchScore()`; the formulas for the categories are ours and should be reviewed.
- **Conversation starter** on the "It's a FIT!" screen: not built. CLAUDE.md says the product spec excludes auto-generated ice-breakers; the screen shows up to two shared traits from `buildInsights` instead.

## Chats and Matches

- **Unread counts** on the chat list: there is no read-state (no "last read" timestamp per conversation, locally or in the DB). Needs e.g. `lastReadAt` per match and a column/endpoint, then a badge.
- **Groups** (roommate groups, "Three-way FIT" suggestion, group chat, create-group flow, invitations that need every member's consent before a group is active): nothing exists. CLAUDE.md lists groups as planned but not built. Needs tables (groups, members, invitation status), RLS policies, group compatibility (pairwise scores of all members) and group messages. The Matches/Chats screens are built for individual matches only.
- **Per-chat options menu** is limited to what exists today (unmatch). Block/report/mute need backend support.

## Spoken languages (built on `feat/mary-ui-languages`)

- **Identifiers**: lowercase ISO 639 codes (`he`, `en`, `ru`, `ar`, `fr`, `es`), never translated labels. Offered ids and the validation pattern are in `frontend/src/data/languages.ts`; labels are `languages.<id>` in `src/i18n`. Adding a language needs no migration.
- **Frontend**: `Profile.languages?: string[]`. `LanguagePicker` is used in onboarding step 1 and in My Profile (saved immediately). Shown on the Discover card, on the card preview and in the data sent to the backend (`toRow` in `store/cloud.ts`). Stored in canonical order.
- **Persistence**: local (`shutafit-v1`) always. In the database: new column `profiles.languages text[] not null default '{}'` with a max-12 check (`backend/db/migrations/004_profile_languages.sql`, **written but not applied**). `PUT /profile` now accepts `languages` and validates it (`languageIds` in `backend/src/routes.ts`: array of at most 12 codes matching `^[a-z]{2,3}$`, else 400). RLS and grants from 001 already cover a new column.
- **Login sync** (`hydrate` in `useApp.ts`, state flags `languagesDirty` / `languagesAware`): once the column exists the database is the source of truth, **including an empty list** (so a selection cleared on one device is not restored by another). Two exceptions: (1) a local change the database never confirmed (e.g. cleared while offline) is kept and uploaded again, because `languagesDirty` stays set until the write succeeds; (2) the first time a device sees the column, selections that exist only locally (made before the migration) are kept and uploaded. A database without the column returns no `languages` field, which is treated as "unknown" (local selection kept), and an older backend ignores the field, so the frontend is safe to run before the migration. All of this is covered by `frontend/src/store/languages.test.ts` with a mocked database write (failure, retry, cleared selection).
- **Deploy order**: migration 004 first (Railway pre-deploy runs `npm run migrate`), then the backend that lists `languages` in `PROFILE_COLUMNS`. A new backend against a database without the column fails every profile save with a 500.
- **Not decided**: languages do not influence the match score (a shared language is not scored); that would be a product decision.

## Onboarding and My Profile: what maps to what

- Steps follow the Stitch flow (details / what I'm looking for / what matters to me / life at home); **every question of the original questionnaire is kept**: the five habit scenarios and the personality questions moved into step 4, the own-habit yes/no questions (smoke, pet, kosher, Shabbat) are in step 3.
- Step 3 chips are backed by the existing deal-breaker fields, which only allow one direction per condition: **required** = kosher (`keepsKosher` + `kosherIsDealBreaker`) and Shabbat; **not for me** = smokers (`okWithSmoker = false`) and pets (`okWithPet = false`). The Stitch design shows all five conditions on both sides; allowing e.g. "smoking required" or "pets required" needs a model change in `HardFilters` and `passesHardFilters`.
- Not asked, because the profile has no field: housing type, roommate count, room count, hosting a partner overnight. The Stitch lifestyle chips of step 4 are derived from the habit answers (`cardTraits`), so step 4 asks the habit scenarios instead of asking for chips.
- New profiles start with "smokers not OK" selected, because `emptyProfile()` has always defaulted `okWithSmoker` to false.
- The save: `saveProfileChecked` writes locally first, then waits for the database. The final button shows a loading state, and on failure an error with "Try again" (the answers stay saved on the device); the app only goes to Discover after a successful save. Without the database configured the save is instant. The error state was not exercised in the browser (no database in local review); the code path is the rejected promise from `pushProfileChecked`.
- My Profile: the notifications settings row from the design is not built (no notification feature). The card preview (`/me/card`) shows the Discover card without the match ring and without the match-details tab, because the score is per viewer.


## Final acceptance audit (spoken languages API/DB, localization)

Verified against an isolated in-memory Postgres (PGlite, migrations 000–004 applied; the shared Neon database was never touched) with the real Express app and JWT verification:
create (`["he","en"]`), edit, a save without the key (value unchanged), clear (`[]` is stored and returned by `/state` and `/social`), invalid input (`["xx1"]`, `["EN"]`, a string, numbers, 13 items, SQL text) rejected with 400, duplicates removed, no token 401. A real network failure (connection refused) through the frontend's `saveProfileChecked` kept the local value, left `languagesDirty` set, and the retry succeeded; a later login sync did not bring the old selection back.

For **Michelle (matching, questionnaire, areas)**
- `Profile.languages?: string[]` (stable ids `he,en,ru,ar,fr,es`, canonical order) is part of the profile model and is returned by `GET /api/social` (`others[].languages`, DB column `profiles.languages text[]`) and `GET /api/state`. Matching code can read `other.languages`; **nothing scores on it** (no change to `score.ts`, `hardFilters.ts`, `insights.ts`).
- `PUT /api/profile` is an upsert: every call must send the **full row** (NOT NULL columns), a partial body returns 400. The frontend already does this (`toRow`). A body without a `languages` key leaves the stored value unchanged.
- `CandidateDetail` maps `hardFilters` reasons (Hebrew words) to dictionary keys by exact text. If you rename or add a reason in `hardFilters.ts`, add it to `REASON_KEYS` there, or it is shown in Hebrew. Returning keys instead of words from `hardFilters.ts` would be cleaner (not done: her logic).

For **Lia (deploy, upload, swipes, wording)**
- Run migration `004_profile_languages.sql` before deploying the backend (the pre-deploy `npm run migrate` does this); until then every `PUT /profile` fails (unknown column). The frontend works against an older backend/DB (it keeps the local selection).
- Photo upload / swipe behaviour untouched. Swipe directions stay physical (right = Like) in both languages.
- Wording: Hebrew and English dictionaries are in `src/i18n/he.ts` / `en.ts` (same keys, enforced by a test).

Still Hebrew in the English UI (data, not UI chrome): demo profile names, occupations and bios (`seedProfiles.ts` and the 20 DB demo rows) and users' own free text; the legal accessibility statement (`/accessibility`, needs a reviewed translation and its `[להשלמה]` placeholders filled); the Hebrew words returned by `hardFilters.ts` reasons (mapped in the UI).
