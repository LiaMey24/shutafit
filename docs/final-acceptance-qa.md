# Shutafit: final acceptance QA (branch `feat/mary-ui-languages`)

> Note (27 Dec 2026): written on `feat/mary-ui-languages`. When the branch was merged into `Dev`, some of it changed: the languages migration is `008_profile_languages.sql`, and the questionnaire wording, the own-practice questions, the personality display, the 0% default minimum and the filters on Matches stayed as in `Dev`. Groups are built. `CLAUDE.md` describes the current state.

Nothing was committed, pushed, merged, deployed, or migrated on a shared database.

## How this was tested

- **Browser, isolated state.** All interactive tests ran in the in-app browser on a separate origin (`http://localhost:5173`), so the
  reviewer's own data on `http://127.0.0.1:5173` was never touched. Result of the final check: the reviewer's `shutafit-v1`,
  language and theme values are byte-identical to the snapshot taken before testing. The test origin's storage was cleared and
  its tab closed afterwards.
- **156 browser checks** (real clicks, typing, drags, reloads, geometry measurements), each recorded with expected and actual
  values: 156 PASS. During the run 4 checks first failed because of the test script (a `<select>` needs a `change` event, a
  smooth scroll measured too early, a modal covering the next screen, an expectation about a simulated reply); each was
  re-run correctly and passed. Separately, **real defects were found and fixed** (see "Bugs found").
- **Independent oracle.** The unchanged `matchScore`, `buildDeckFrom`, `matchesSearch` and `meetsMinScore` were run in Node on
  the same profile and candidate pool; the browser's compatibility scores and all 13 Discover filter counts equal them exactly.
- **Isolated database.** Migrations 000-004 were applied to an in-memory PostgreSQL (PGlite) and the real backend API was driven
  with signed test tokens (see "Database").
- **Browser emulation is not a real device.** 360px results are Chromium viewport emulation. No real phone, no Safari, no
  on-screen keyboard.

## 1. The three original responsibilities

| # | Responsibility | Result | Why |
|---|---|---|---|
| 1 | UI/UX alignment, consistency, functionality | **PASS** (minor open items below) | Onboarding, My Profile (all sections), Discover, Matches, Chats, conversation, full profile and dev preview exercised end to end. 32 screen x mode combinations at desktop and at 360px: no horizontal overflow, no overlap with the floating accessibility button, navigation order correct. |
| 2 | Hebrew/English, switching, RTL/LTR | **PASS** (login/signup unverified) | Physical positions measured in both languages; repeated switching keeps route, drafts, saved data and scores; spoken languages independent. Login/signup cannot be opened offline (redirect), so they were not viewed. |
| 3 | Spoken-language multi-select, persistence | **PARTIAL** | Frontend verified end to end (onboarding, My Profile, Discover filter, persistence, reload). Database path verified only on an isolated database. Cross-device / other-user visibility works only after migration 008 is applied on the shared databases. |

## 2. QA matrix

Legend: **N** = newly tested in this run, **P** = previously verified earlier in this branch (evidence reused, not re-run), **U** = unverified.

| Area | Feature | Status | Evidence |
|---|---|---|---|
| Onboarding | required fields, age 15 rejected, Continue gating | N | disabled/enabled checks |
| Onboarding | Back/Forward keeps draft (name, housing, move-in) | N | values equal after round trip |
| Onboarding | searchable language multi-select: search by English and Hebrew name, no-result message, add/remove chips, Escape, Arrow+Enter, >70 options, pinned six first | N | 9 checks |
| Onboarding | compact interface-language dropdown (no big buttons), 4 switches keep unsaved draft | N | draft identical after each switch |
| Onboarding | conditions: nothing preselected, required/excluded mutually exclusive, 4 lifestyle tags only | N | |
| Onboarding | five habit scales: simplified questions, descriptions follow the position, unanswered start (no default), Finish blocked until all answers (production rule unchanged) | N | |
| Onboarding | answers transferred exactly into stored profile and My Profile | N | 7 field checks |
| Short questionnaire preview | five questions only, CTA "Find my fit"/"למצוא את הפיט שלי", disabled until five answered, saves nothing | N | stored state byte-identical |
| My Profile | edit/save/cancel/navigate/reload for personal details, languages, housing, conditions, lifestyle, five habits | N | exact values; reload gives identical profile JSON |
| My Profile | Preview Card reflects saved data; no habit scales or personality on the card | N | |
| My Profile | language and theme switching leave data and scores unchanged | N | |
| Compatibility | habit edit changes scores exactly per the existing formula | N | browser == Node oracle for 5 candidates, before and after |
| Discover | card layout, tabs, ring, conditions/lifestyle (no scales) | N/P | screenshots; verified before |
| Discover | filters: minimum %, gender, age, budget, languages (it, it+he, ja), required/excluded conditions; reset to 60% | N | 13 counts equal the Node oracle |
| Discover | descending order, below-threshold state with "lower the minimum", no-results state, daily limit, match creation + "It's a FIT!" | N | |
| Discover | physical drag right = like, left = pass; buttons | N | first left drag was swallowed during a busy animation, second registered |
| Discover | eligibility responds to profile edits (kosher+Shabbat required = 0 eligible; cleared = 21) | N | |
| Matches | All / New / No chat yet, 48 h New independent of unseen counter, 4 sorts vs independent sort, search, empty states | N | |
| Matches | card/profile navigation, chat button, menu, unmatch cancel and confirm (isolated), No-chat status unchanged by opening a chat, first message removes it | N | |
| Matches | rings equal the full-profile ring and follow habit edits | N | |
| Chats | order, You: prefix, today/yesterday labels, truncation, search, no-result state | N | |
| Conversation | whitespace blocked, long mixed message kept, demo reply, date separators, scroll to latest, persistence | N | |
| Layout | 4 modes x 8 routes at desktop and 360px: overflow, accessibility-button overlap, nav order | N | |
| i18n | physical mirroring, plural/currency/date formats, bidi, arrow keys by direction | P + N | see `direction.test.ts`, `edgeCases.test.ts` |
| Branding | no splash replay on route changes; favicon is the brand SVG; dev brand route | N | |
| Branding | loading animation, completion, reduced motion, dark | P | earlier in this branch (brand tests + browser) |
| Keyboard | sort dropdown arrows/Escape/focus return; language multi-select keys; scale arrow keys (unit test) | N | visible focus ring is a global rule, not individually inspected |
| Database | migrations 000-004 on an isolated DB; API create/edit/read/clear/reload; other user sees languages; validation | N | see below |
| Authentication | sign-in/up/out | **U** | no safe auth environment; code reviewed only |
| Real devices, Safari, native keyboard | | **U** | emulation only |

## 3. Bugs found and fixed in this run (with evidence)

1. **Conversation page grew taller than the window** (reproduced at 360px): the log's screen-reader-only labels were absolutely
   positioned without a positioned ancestor, so the document became 1012px tall in a 740px window and "scroll to latest"
   scrolled the whole page, leaving a blank gap under the composer. Fix: the log is `relative`. After: document height 740,
   composer bottom 740, scrollY 0. Regression test added.
2. **Chat viewport height could go stale** (hardening): the visual-viewport height was applied permanently after any resize. It is
   now applied only while the message box has focus and dropped on blur. Regression test added. (Behaviour with a real
   keyboard is unverified.)
3. **Accessibility statement under the floating button in English**: its back link sat under the accessibility button. Top padding
   increased. Regression test added.
4. **Discover search row only 2px from the accessibility button**: spacing increased (4px more).
5. **Discover title vs swipe counter at 360px**: counter wrapped unevenly, then (first attempt with no-wrap) overlapped the
   title; final: small gap, counter wraps cleanly. Regression test added.
6. Dev-server note (not a product bug): after hot-reloading source files, one dev session showed mixed Hebrew navigation and
   English page text until a full reload. A full reload always showed consistent text; production has no hot reload.

## 4. Remaining issues, prioritised

**Critical (blocks real cross-user use)**
- Migration 008 (spoken languages) is not applied on the shared databases; until then languages are saved only on the device.
- Conditions (non-legacy states), lifestyle tags, the own hosting answer, matches "seen" status are
  local-only; other users do not see them (table below). Move-in month and gender are saved to the database since
  migration `011` (added after this audit), which must be applied before the new backend is deployed.

**Important**
- Kosher/Shabbat "required" silently sets the person's own "I keep kosher / Shabbat" to true, and clearing the requirement
  does not reset it (observed again in this run: after clearing, both own practices stayed true). Decision for Michelle.
- `scaleSimilarity` is not clamped for out-of-range answers (documented, not changed).
- Habit/condition "unanswered" for new users relies on defaults for the own-practice fields that the questionnaire no longer asks.
- Login/signup/sign-out and real-device behaviour are unverified.

**Optional / visual**
- The floating Home button still overlaps the first heading while scrolling on the full profile (only the three tab pages have
  the sticky title bar). It duplicates the Discover tab on screens with the bottom bar and is the only quick way back on the full
  profile, conversation and accessibility statement. Not removed (needs approval).
- Matches card budget wraps to two lines at 360px.
- The development dictionary strings for the short-questionnaire preview ship in the production bundle (text only; the route and
  component do not).
- The accessibility statement is Hebrew-only legal text (always right-to-left). Login/auth error text outside the translated list
  would show untranslated.

## 5. Persistence status of new and modified fields

| Field | This device | Database / other users |
|---|---|---|
| Spoken languages (expanded list, up to 12, ISO codes) | yes | column `languages` from migration 008; **not applied** on shared DBs. Verified on an isolated DB. |
| Living habits (5 values) | yes | existing columns, works |
| Budget, areas | yes | existing columns, works |
| Smoking/pets not suitable; kosher/Shabbat required | yes | existing legacy columns, works |
| Smoking/pets required; kosher/Shabbat not suitable; hosting (any state); own hosting answer | yes (`conditionPrefs`, `hostsPartners`) | none (migration NNN is a proposal) |
| Lifestyle tags (4 visible; 4 retired kept in stored data) | yes | none (migration NNN) |
| Move-in month, gender | yes | columns `gender`, `move_in` from migration `011` (added after this audit; verified by unit and end-to-end tests on a local database, not on the shared ones). Flexible people are shown under a move-in filter |
| Name, age, occupation, bio | yes | existing columns, works |
| Matches "seen" marker | yes | none (see `docs/matches-seen-status.md`) |
| Unread messages | none | none (see `docs/chats-unread-status.md`) |
| Interface language, theme | yes | none (by design) |
| Minimum-compatibility filter | memory only | none |
| Premium plan | yes (demo toggle) | none |
| Demo matches / demo users d21-d24 | yes, offline only | none (database foreign keys) |

## 6. Migrations and deployment order

1. `008_profile_languages.sql` on the dev Neon branch, then production after verification.
2. Deploy the backend (already validates `languages`: `^[a-z]{2,3}$`, at most 12, de-duplicated; accepts the whole expanded list).
3. Deploy the frontend.
4. Later, after Michelle's decisions: `NNN_profile_conditions_lifestyle.sql` (proposal), then backend validation, then frontend
   sync; matches-seen and unread markers need their own columns. Plan: `docs/conditions-persistence-plan.md`.
5. Lia applies and deploys. `lucide-react` is the only new frontend dependency.

## 7. Decisions needed

**Michelle:** which condition states should affect matching; the kosher/Shabbat own-practice coupling; unclamped
`scaleSimilarity`; 60% default minimum (user-adjustable as built); equal-weight habits-only score
(`docs/scoring-simplification-proposal.md`); the shortened five-question onboarding and what replaces the personality
inputs (`docs/short-questionnaire-proposal.md`: `social_battery` and `weekend` are NOT NULL in the database).
**Lia:** apply 008 on dev then production; migrations for NNN/seen/unread when approved; whether to seed d21-d24 in the shared
demo; dependency review for `lucide-react`.
**Team:** whether to drop the floating Home button; whether the shortened questionnaire replaces the current one.

## 8. Database readiness (isolated, not shared)

PGlite in memory; `npm run migrate` applied 000, 001, 002, 003, 004; the real Express app ran with signed JWTs.

| Step | Result |
|---|---|
| create with `he,it,ja,fil` | 200; read back identical |
| edit to `yi,ti,zu,sw,he` | 200; read back identical |
| save without the `languages` key | 200; languages kept |
| another user's `/social` shows them | yes, including the cleared state |
| clear to `[]` and reload | stored empty |
| exactly 12 languages | accepted; 13 rejected (400) |
| `xx1`, `EN`, `"he"` (string), `[1]`, SQL text | all 400 |
| duplicates | de-duplicated |
| no token | 401 |

Frontend and backend use the same pattern and limit (a frontend test checks every offered code against it).
Backend tests: 6 pass. Authentication flows: unverified.

## 9. Test and build results

- Frontend: **230 tests pass** (24 files). Type check clean. Production build OK.
- Backend: **6 tests pass**; type check clean.
- Production bundle: the dev-only routes (`/dev/brand`, `/dev/short-questionnaire`) are absent.

## 10. Git status (nothing committed)

Branch `feat/mary-ui-languages`, last commit `494fe55`. Working tree: 51 modified, 3 deleted (`AppIcon.tsx`, `SplashIcon.tsx`,
`LanguagePicker.tsx`), 29 untracked paths (new components, tests, docs, `docs/qa-screenshots/`). No debug output or stray files
were found (the only `console.log` is the original server start-up line). Dependency change: `lucide-react` added to
`frontend/package.json` and the lockfile. Backend diff: one test file. Ready for commit and review once the decisions above are
taken; it is large and should be reviewed in the logical groups listed in `CLAUDE.md`.

## 11. Screenshot contact sheet

`docs/qa-screenshots/index.html` (9 images: Discover, Matches, conversation, full profile with scales, My Profile, settings;
Hebrew/light and English/dark; 360px and desktop). Unresolved visual items visible there: Home button overlap on the scrolled full
profile; two-line budget in Matches cards at 360px.
