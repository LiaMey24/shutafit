# Handover for Michelle: conditions, lifestyle and spoken languages

> Note (27 Dec 2026): written on `feat/mary-ui-languages`. When the branch was merged into `Dev`, some of it changed: the languages migration is `008_profile_languages.sql`, and the questionnaire wording, the own-practice questions, the personality display, the 0% default minimum and the filters on Matches stayed as in `Dev`. Groups are built. `CLAUDE.md` describes the current state.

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
  2. (Removed from the UI.) The old "my own habits" yes/no questions are no longer shown in onboarding, see section 10.
  3. Not representable in an enforced way: "I do not keep Shabbat but I need a Shabbat-observant roommate".
  4. A profile with `*IsDealBreaker=true` and `keeps*=false` (none exist in the 20 demo profiles) is treated as no preference by both the engine and the UI.
  **Decision for you:** keep the coupling, or make the deal-breaker independent of own practice (then `oneWay()` would need `a.shabbatIsDealBreaker && !b.keepsShabbat`, which changes who sees whom and needs a data check of existing users).

## 3. New fields (all optional on `Profile`, all local-only today)

| Field | Meaning | Where it lives now |
|---|---|---|
| `conditionPrefs` | `{smoking|pets|shabbat|kosher|hosting: 'required'|'excluded'}` for the states the legacy fields cannot express | device (localStorage `shutafit-v1`) |
| `hostsPartners` | own practice: hosts a romantic partner overnight (no longer asked anywhere in the UI, see section 10; kept in the model and in the demo profile) | device |
| `lifestyle` | up to 8 chips: `workFromHome, quiet, earlyBird, nightOwl, hostsFriends, lgbtq, vegetarian, vegan` | device |
| `languages` | spoken languages, ids `he,en,ru,ar,fr,es` | **database** (migration 008, drafted, not applied) |

`src/matching/conditions.ts` maps the UI onto the legacy fields: smoking/pets *excluded* write `okWithSmoker/okWithPet=false`; kosher/Shabbat *required* write `keeps* + *IsDealBreaker`; everything else goes to `conditionPrefs`. `conditionState(p, id)` reads it back (legacy fields win).

## 4. Proposed migration

`docs/proposed-migrations/NNN_profile_conditions_lifestyle.sql`: `condition_prefs jsonb not null default '{}'`, `hosts_partners boolean` (null = unknown), `lifestyle text[]` (null = never chosen). It is **outside** `backend/db/migrations` on purpose; it was only syntax-checked on a throwaway in-memory Postgres. Nothing was applied to Neon.

## 5. Matching decisions we need from you

1. **Enforcement.** Not enforced today: required smoking/pets, excluded kosher/Shabbat, both hosting states. They are visible on cards/profile and usable in Discover's filters, but "required" does not remove anyone from the deck. Enforce (changes who sees whom), or keep descriptive?
2. **Kosher/Shabbat coupling** (section 2).
3. **"Required smoking/pets" semantics:** the roommate must smoke / must have a pet. Keep, or hide those two chips?
4. **Score:** lifestyle chips do not affect `matchScore`; only the five habit scales do. `categoryScores` is unchanged.
5. **Spoken languages:** shown and filterable (any-of), not scored. Say if you want it in the score.

## 6. Missing-data handling (current behaviour)

- `hostsPartners` unknown (demo profiles, existing users, and now every new user): "required hosting" filter **hides** them, "not for me" hosting **keeps** them.
- `lifestyle` undefined: the five traits derived from habit answers are shown/filtered; the three new chips (LGBTQ+, vegetarian, vegan) are simply absent, so a filter on them hides such profiles.
- `languages` missing/empty: hidden while a language filter is on.
- `conditionPrefs` undefined = all neutral. `normalize()`-style safety: every reader tolerates `undefined`.
- Gender and move-in are saved in the database since migration `012`; `detailsAware` in `useApp` is an example of moving local-only values there.

## 7. Lifestyle conflicts

A chip and a habit scale can disagree (chip "quiet home", noise answer 4). Nothing reconciles them: the chips are what the person *says* (shown on cards, used by the lifestyle filter), the scales are what the *score* uses. Choosing chips never edits the scales, and the questionnaire answers are never deleted. If you want consistency: either derive chips from scales only (drop the free choice), or add a "conflict" hint in the match-details tab. The only chips with a matching scale are the first five.

## 8. Backend work still needed for cross-device persistence

1. Decide section 5, then move the proposal to `backend/db/migrations/NNN_...sql` (deploy order: migration, backend, frontend).
2. `backend/src/routes.ts`: add `condition_prefs`, `hosts_partners`, `lifestyle` to `PROFILE_COLUMNS`; validators like `languageIds()` (object with only the five keys and `required|excluded`; ids from the eight; boolean). `PUT /profile` is a full-row upsert, so the frontend must always send the three fields.
3. `frontend/src/store/cloud.ts`: add them to `toRow`/`fromRow` (`fromRow` returns `undefined` when the column is absent, as for languages, so the frontend still works against an old backend).
4. `useApp.hydrate`: today the three fields are copied from the local profile on login. Switch them to the languages rules (`dirty`/`aware`: database wins once the column exists; first sync uploads local-only values).
5. Demo rows: backfill `hosts_partners` (and optionally `lifestyle`) for the 20 `is_demo` profiles in a data migration, or keep treating them as unknown.
6. Tests: backend validation tests; an end-to-end run on an isolated database like the languages one (PGlite works); frontend sync tests for the three fields.
7. No RLS change needed (the policies are row-level and cover new columns).

## 9. Demo mode (no sign-in)

Without `VITE_NEON_*` the app runs offline. Onboarding offers "Try it with a demo profile" (`src/data/demoProfile.ts`), My Profile can edit languages, conditions and lifestyle in place, "Restore demo profile" returns to the sample, "Reset demo data" clears everything. `loadDemoProfile` is a no-op when login is configured, and nothing is ever sent to the database without a signed-in user.

## 10. Onboarding Step 3 now asks only three things (and what that leaves unanswered)

Step 3 contains only: five green *required* chips, the same five red *deal-breaker* chips, and eight yellow *lifestyle* chips. The separate "my own habits" yes/no section (I smoke, I have a pet, I keep kosher, I observe Shabbat, I host a partner overnight) was removed from the visible UI. **Nothing was deleted or changed in the data model, the matching logic or the questionnaire**: `smokes`, `hasPet`, `keepsKosher`, `keepsShabbat` and `hostsPartners` still exist, are still read by matching, still saved and synced (all but `hostsPartners`), and an existing profile keeps its values when edited.

**The dependency this creates (no answers are invented, the existing defaults apply):** a *new* user never states their own practice, so those fields keep the defaults from `emptyProfile()` (`false`) and are written to the database as `false`, indistinguishable from a real "no". The only exception is kosher/Shabbat: choosing them as *required* sets the own flag to true (the legacy coupling, section 2). Where matching reads the other person's own practice:
- `hardFilters.ts`: `b.smokes` / `b.hasPet` against my "not for me" smoking/pets. A new user who smokes or has a pet is never blocked by someone excluding smokers/pets.
- `cardData.categoryScores` "conditions" percentage: compares the four practices of both people, so it reports agreement on defaults (display only, not the score).
- Discover filters "required/not for me" for smoking, pets, Shabbat, kosher, hosting: new users look like non-smokers / pet-free / non-observant / unknown host.
- `CandidateDetail` shows "does not smoke" etc. from the same fields.
- Hosting: `hostsPartners` is now `undefined` for every new user (the "required hosting" filter hides them).
Options (your call, none implemented): ask these five questions somewhere else (e.g. a "my habits" section in My Profile, or step 1), make the database columns nullable so "unknown" is distinguishable, or accept the defaults.

## 11. Step 4 and what the matching algorithm really uses

Step 4 ("life at home") holds the **original questionnaire**, unchanged: five habit scenarios, the social-energy question, weekend style, hobbies, series/films, music.

| Question | Field | Used by |
|---|---|---|
| Cleanliness and order | `habits.cleanliness` | score, weight 0.25 of the habits block |
| Sleep hours | `habits.sleep` | score, 0.20 (also the "morning/night person" derived chips) |
| Hosting (guests) | `habits.guests` | score, 0.20 (derived "hosts friends" chip) |
| Noise at home | `habits.noise` | score, 0.20 (derived "quiet home" chip) |
| Time at home | `habits.presence` | score, 0.15 (derived "works from home" chip) |
| Social energy | `personality.socialBattery` | score, 0.25 of the personality block |
| Typical weekend | `personality.weekend` | score, 0.15 (same 1, mixed 0.6, else 0.2) |
| Hobbies | `personality.hobbies` | score, 0.30 (Jaccard) |
| Series and films | `personality.shows` | score, 0.15 (Jaccard) |
| Music | `personality.music` | score, 0.15 (Jaccard) |

`matchScore = 60% habits block + 40% personality block` (`score.ts`). The same answers feed the "shared / points to align" insights (`insights.ts`: habit gaps of 2+, same weekend, common hobbies/shows/music) and the match-details percentages. **None of step 4 is used by the hard filters.** The hard filters (who is shown at all) read step 2 (budget, areas) and step 3 / the own-practice fields (smoking, pets, kosher, Shabbat).

**Is step 4 necessary for creating a profile? As data, yes; as screen rules, partly.**
- The database makes the five habits, `social_battery` and `weekend` `NOT NULL` (with range checks) and `matchScore` computes `NaN` without them, so every profile needs these seven answers.
- `hobbies`, `shows`, `music` are optional for the algorithm and the database (`default '{}'`; an empty list scores a neutral 0.5). The onboarding screen additionally **requires at least one hobby** — that is a UI rule, not an algorithmic or database one; shows and music are optional there.
- So Step 4 cannot be removed or made optional without either defaulting the seven required answers (which would invent data) or changing the score and the schema.

