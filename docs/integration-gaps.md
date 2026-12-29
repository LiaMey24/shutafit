# Stitch UI: data and logic that do not exist yet

> Note (27 Dec 2026): written on `feat/mary-ui-languages`. When the branch was merged into `Dev`, some of it changed: the languages migration is `008_profile_languages.sql`, and the questionnaire wording, the own-practice questions, the personality display, the 0% default minimum and the filters on Matches stayed as in `Dev`. Groups are built. `CLAUDE.md` describes the current state.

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
| Spoken languages (multi-select in onboarding and My Profile). | **Built on this branch** (see "Spoken languages" below). Needs migration `008` applied before the new backend is deployed. | Apply `backend/db/migrations/008_profile_languages.sql` on the team's database (NOT applied by this branch). |
| `gender`, `moveIn` | **Saved to the database** (`012_profile_gender_move_in.sql`; see CLAUDE.md). A gender filter hides people who did not say; a move-in filter keeps Flexible people. | Apply migration `012` before deploying the new backend. |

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
- **Per-chat options menu** is limited to what exists today (unmatch, which ends the match for both sides; see CLAUDE.md "Unmatching"). Block/report/mute need backend support.

## Spoken languages (built on `feat/mary-ui-languages`)

- **Identifiers**: lowercase ISO 639 codes (`he`, `en`, `ru`, `ar`, `fr`, `es`), never translated labels. Offered ids and the validation pattern are in `frontend/src/data/languages.ts`; labels are `languages.<id>` in `src/i18n`. Adding a language needs no migration.
- **Frontend**: `Profile.languages?: string[]`. `LanguagePicker` is used in onboarding step 1 and in My Profile (saved immediately). Shown on the Discover card, on the card preview and in the data sent to the backend (`toRow` in `store/cloud.ts`). Stored in canonical order.
- **Persistence**: local (`shutafit-v1`) always. In the database: new column `profiles.languages text[] not null default '{}'` with a max-12 check (`backend/db/migrations/008_profile_languages.sql`, **written but not applied**). `PUT /profile` now accepts `languages` and validates it (`languageIds` in `backend/src/routes.ts`: array of at most 12 codes matching `^[a-z]{2,3}$`, else 400). RLS and grants from 001 already cover a new column.
- **Login sync** (`hydrate` in `useApp.ts`, state flags `languagesDirty` / `languagesAware`): once the column exists the database is the source of truth, **including an empty list** (so a selection cleared on one device is not restored by another). Two exceptions: (1) a local change the database never confirmed (e.g. cleared while offline) is kept and uploaded again, because `languagesDirty` stays set until the write succeeds; (2) the first time a device sees the column, selections that exist only locally (made before the migration) are kept and uploaded. A database without the column returns no `languages` field, which is treated as "unknown" (local selection kept), and an older backend ignores the field, so the frontend is safe to run before the migration. All of this is covered by `frontend/src/store/languages.test.ts` with a mocked database write (failure, retry, cleared selection).
- **Deploy order**: migration 008 first (Railway pre-deploy runs `npm run migrate`), then the backend that lists `languages` in `PROFILE_COLUMNS`. A new backend against a database without the column fails every profile save with a 500.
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
- Run migration `008_profile_languages.sql` before deploying the backend (the pre-deploy `npm run migrate` does this); until then every `PUT /profile` fails (unknown column). The frontend works against an older backend/DB (it keeps the local selection).
- Photo upload / swipe behaviour untouched. Swipe directions stay physical (right = Like) in both languages.
- Wording: Hebrew and English dictionaries are in `src/i18n/he.ts` / `en.ts` (same keys, enforced by a test).

Still Hebrew in the English UI (data, not UI chrome): demo profile names, occupations and bios (`seedProfiles.ts` and the 20 DB demo rows) and users' own free text; the legal accessibility statement (`/accessibility`, needs a reviewed translation and its `[להשלמה]` placeholders filled); the Hebrew words returned by `hardFilters.ts` reasons (mapped in the UI).

## Conditions and lifestyle (final design: five conditions × three states, eight lifestyle chips)

**What the code did before:** `HardFilters` mixes the person's own practice (`smokes`, `hasPet`, `keepsKosher`, `keepsShabbat`) with what they tolerate (`okWithSmoker`, `okWithPet`, `kosherIsDealBreaker`, `shabbatIsDealBreaker`). `hardFilters.ts` blocks a pair only for: smokers when `!okWithSmoker`, pets when `!okWithPet`, and kosher/Shabbat when I keep it, mark it a deal-breaker and the other person does not. "Lifestyle" was never stored: `cardTraits()` derived five traits from the 1–5 habit answers.

**What changed (all additive, nothing deleted or renamed):** `src/matching/conditions.ts` is the one place that maps the design to the data.
- Each of the five conditions (smoking, pets, Shabbat, kosher, hosting romantic partners overnight) is `required`, `excluded` or `neutral` for the *roommate*. Choosing it on one side clears the other; unselected chips are gray. Used by onboarding step 3, My Profile, Discover cards and the Discover filters (`ConditionUI.tsx` is the shared presentation).
- The existing fields stay the source of truth for what the engine already enforces (smoking excluded → `okWithSmoker=false`, pets excluded → `okWithPet=false`, kosher/Shabbat required → `keeps*` + `*IsDealBreaker`). Turning "required kosher" off does not reset `keepsKosher` (the person's own practice is kept).
- Everything the old fields cannot express (required smoking/pets, excluded kosher/Shabbat, both states of hosting) is stored in new optional `Profile.conditionPrefs`. Own practice for hosting is `Profile.hostsPartners`. The eight lifestyle chips are `Profile.lifestyle` (`workFromHome, quiet, earlyBird, nightOwl, hostsFriends, lgbtq, vegetarian, vegan`); when it is undefined (old profiles, the demo profiles) the five habit-derived traits are shown, so nothing disappears. Choosing chips never changes the habit answers.
- Discover filters: separate sections for budget, age, area, gender, spoken languages (new, matches people who speak at least one selected language; people who did not say are hidden while it is on), required conditions and not-for-me conditions (now all five), and lifestyle (all eight).

**Update:** onboarding step 3 now shows only required / deal-breaker / lifestyle chips; the separate own-habits yes/no questions were removed from the UI (data and matching untouched). Consequences for new users are in `docs/michelle-handover.md`, section 10.

**Purely UI (done):** the three-section step 3, shared chip components, filter sections, dark-mode label contrast, translations (`conditionNames.*`, `lifestyleNames.*`, `filters.languages*`, `onboarding.step3.*`).

**New profile fields, local-only for now:** `conditionPrefs`, `hostsPartners`, `lifestyle` are saved on the device and kept across the login sync, but **not sent to the database**, because that needs a migration. A proposal is in `docs/proposed-migrations/NNN_profile_conditions_lifestyle.sql` (deliberately outside `backend/db/migrations`; syntax-checked on a throwaway database; not applied anywhere). To adopt it: move it, add the three columns to `PROFILE_COLUMNS` with validation in `backend/src/routes.ts`, and to `toRow`/`fromRow` in `cloud.ts`; deploy migration → backend → frontend.

**Needs Michelle (matching is untouched):**
1. States the engine does **not** enforce yet: required smoking, required pets, excluded kosher, excluded Shabbat, and both hosting states. They show on profiles and work in the Discover filters, but a "required" there does not remove people from the deck. Decide whether `hardFilters.ts` should enforce them (that changes who sees whom) and how.
2. "Required kosher/Shabbat" is read as "I keep it and a roommate who does not is a deal-breaker" (existing semantics); choosing the chip therefore also sets my own `keepsKosher`/`keepsShabbat`. Should a deal-breaker be possible without keeping it myself?
3. Wording: "required smoking" means the roommate must smoke. Confirm that is intended, or hide that chip.
4. Hosting needs data for every profile: `hostsPartners` is unknown for the 20 demo profiles and existing users (a "required hosting" filter hides them, "not for me" keeps them).
5. Lifestyle chips and the habit scales can disagree (chip "quiet home" vs noise answer 4). The score still reads only the habit scales. Decide whether chips should ever feed the score (not done) or stay descriptive.
