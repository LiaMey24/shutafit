# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Shutafit is a university MVP prototype of a roommate-matching app: people are matched by lifestyle compatibility *before* looking for an apartment. The repo has two folders: `frontend/` (React 18 + TypeScript + Vite + Tailwind 3 + Zustand + Framer Motion) and `backend/` (Node + Express + Postgres). Login is Neon Auth; data goes through the backend to Neon (see "Database and login"), `localStorage` stays as the local cache/fallback, and the demo "other users" are 20 hard-coded profiles (also in the DB with is_demo=true). Paths below that start with `src/` are inside `frontend/`. The UI is **Hebrew, right-to-left** by default (`<html dir="rtl" lang="he">`), with an English left-to-right option (see "Localization"), sized for mobile (max width 430px).

## Commands

Run inside `frontend/` or `backend/` (each has its own `package.json`):

```bash
npm run dev       # frontend: http://localhost:5173 · backend: port 3001, needs backend/.env
npm run build     # type-check and build
npm test          # vitest
npm run migrate   # backend only: apply db/migrations to DATABASE_URL
```

There is no linter. `npm run build` is the type check (strict mode, `noUnusedLocals`/`noUnusedParameters` on).

Node.js was installed via winget during setup. Shells started before that install may not have it on PATH. If `node` isn't found, refresh PATH first: `$env:Path = [Environment]::GetEnvironmentVariable('Path','Machine') + ';' + [Environment]::GetEnvironmentVariable('Path','User')`. `.claude/launch.json` points at `C:\Program Files\nodejs\npm.cmd` for the same reason.

## Architecture

The product spec's "3-layer questionnaire" drives the whole data model and matching engine:

- **Layer 1, hard filters** (`Profile.filters`): budget, areas, smoking, pets, kosher, Shabbat. Pets have three answers (`petAttitude`: yes / preferNot / no); only `no` sets `okWithPet: false` and blocks, the other two do not affect matching or score. Pet owners can add `petTypes` (`PET_TYPES`, multi-select) and `petDetails` (up to 100 chars), shown on profiles; the DB columns are added by `005_pet_details.sql`. `src/matching/hardFilters.ts` applies them **symmetrically**: each side's deal-breakers are checked against the other. A clash means the profiles never see each other. Kosher/Shabbat only block when the user marks them as a deal-breaker.
- **Layer 2, living habits** (`Profile.habits`): six 1–5 scales. Hosting is two separate habits: `guests` = how often friends visit, `partner` = how often a partner visits (each weighs 0.1). `partner` is optional: profiles saved before the split have none, so the score, insights and the group house profile skip it, and the scale shows "not answered" until the user edits their profile. The partner question has a `hint` under it ("no partner? choose prefer not to"), because the scale shows only its end labels before an answer is chosen. It is separate from the "hosting" condition (`hostsPartners`, partners staying overnight).
- **Layer 3, personality** (`Profile.personality`): social battery (1–5), weekend style (multi-select, scored by overlap like the tags; `toWeekends` in `questions.ts` reads old single answers), and tag lists (hobbies, shows, music).

`src/matching/score.ts`: the score the app shows is `livingScore`, the weighted similarity of the six living habits only (`1 - |a-b|/4`). The screens show `matchPercent` (`preferences.ts`): that score less 5 points per "prefer not" clash from step 3. It orders the deck, and is used on Matches, Chat, the match screen and group pairs; hobbies and personality never change it. `personalityCompat` (only answers both people gave) is built and tested but hidden (`SHOW_PERSONALITY_SCORE`) until the team agrees the minimum number of comparable answers. The weights are exported constants. Social energy is optional: 0 in the app, NULL in the database (`010_optional_social_energy.sql`). `src/matching/insights.ts` produces "shared" strings and "gap" items (a habit difference of ≥ 2 points). These appear on the swipe card, the profile detail page, the match screen and the chat header.

`src/data/questions.ts` is the single source for every option list and Hebrew label. Each scale question has two label arrays: `options` (the long behavioral scenario answers shown in onboarding) and `levels` (short labels used on cards and in gap text). The option at index *i* is value *i + 1*. Adding a habit means updating the `Habits` type, `HABIT_QUESTIONS`, `HABIT_WEIGHTS` (keep the sum at 1), the seed profiles, the English texts in `src/i18n/labels.ts`, the `habitScale` titles in both dictionaries, the row mapping in `src/store/cloud.ts`, `PROFILE_COLUMNS` in `backend/src/routes.ts`, and a migration that adds the column and fills the demo rows. Existing users have no answer to a new habit, so make it optional like `partner`.

Areas (`src/data/areas.ts`) are stored as a city id, a `city:neighborhood` id, or free text typed by the user (`src/components/AreaPicker.tsx`, a free-text box with suggestions in onboarding). Matching treats a whole city as overlapping each of its neighborhoods (`areasOverlap`); free text matches only the identical text.

`src/data/seedProfiles.ts` builds demo users with the compact helper `p(...)`. Habits are a 6-digit string, and deal-breakers are a flags string (`S/s` smoking, `P/p` pets, `k/K` kosher, `b/B` Shabbat, where the uppercase letter of kosher/Shabbat means deal-breaker). See the comment at the top of that file.

`src/store/useApp.ts` is the one Zustand store, persisted under the localStorage key `shutafit-v1` (change the key if the state shape changes incompatibly). It also exports `buildDeck` (hard filter → remove already-swiped → sort by score) and the demo behavior: seed users "like back" with a probability tied to the match score, and the chat sends a canned reply after a delay. Zustand v5 is in use: selectors must not return a new object or array on every call, or rendering loops. Select primitives separately.

A mutual match opens `src/components/MatchModal.tsx`: a full-screen lavender "It's a FIT!" / "יש פיט!" overlay with both avatars, the score, what the two share, and buttons to open the chat or keep browsing. It is shown from `Discover.tsx` and `CandidateDetail.tsx` when `swipe()` returns true. To test it without onboarding, seed a `me` profile into `localStorage` under `shutafit-v1`.


`src/components/HomeButton.tsx` is a global Home button rendered once in `App.tsx`. It is pinned (`fixed`, `z-[60]`, above `MatchModal`) to the top start corner of the 430px app column on every route except the landing page, `/onboarding`, `/login` and the two password reset screens, and navigates to `/discover`. Tab screens use `PageTitle` (`ui.tsx`), whose sticky bar reserves room for it; keep that in mind when adding screens or headers. `Discover.tsx` clears the match overlay when the location key changes, so tapping Home while on `/discover` dismisses it.
Routing uses `HashRouter` (`src/App.tsx`). `/` (`Start` in `App.tsx`) sends a user with a profile to `/discover`, a signed-in user without one to `/onboarding`, and shows everyone else the landing page `src/screens/Landing.tsx`, which is also always at `/welcome`. Its "Get started" button opens the sign-up form (`/login` with state `signup`) for someone without an account, and "I already have an account" opens sign-in. Its illustration (`src/components/LivingRoom.tsx`) and match badge are decorative, not real data, and it uses literal colour values with their own `dark:` variants. Routes other than `/onboarding` and `/accessibility` are wrapped in `RequireProfile`, which redirects to onboarding when there is no `me`. Onboarding also serves as "edit profile" (it starts from the existing `me`).

When a questionnaire option is removed, the `to*` filters in `questions.ts` drop it from saved profiles (used in `cloud.ts` and the `useApp` persist `migrate`), and a migration must update the database rows. In the TV question, `none` and `any` are exclusive (`pickShows`), and `any` scores as neutral and is not shown on other people's profiles. Onboarding steps keep their hint: it is the only explanation of a disabled button.

## Database and login

- Neon project `round-king-23647417` (owned by Lia's account; the team's database). Branches `dev` (Railway `dev` environment and local work) and `production` (Railway `production` only). Auth = Neon Auth, email+password, enabled on both branches. Each new site origin must be added with `neonctl neon-auth domain add <url> --project-id round-king-23647417 --branch <branch>`. (PR #13 was first built against a separate project, `snowy-frost-45468642`; that one is not used by the team setup.)
- `public.schema_migrations` records which files of `backend/db/migrations/` are applied on each branch. 000–003 were already in effect on `round-king` before the runner existed, so they were registered there as applied (000's `grant authenticated to current_user` would fail there anyway: Neon's Data API created that role and already gave `neondb_owner` SET on it, without the ADMIN option needed to grant it again). The runner only applies newer files.
- The browser logs in with Neon Auth and sends the JWT to the backend (`backend/src/routes.ts`). The backend verifies it and runs every query as the `authenticated` role (`backend/src/db.ts`), so **Row Level Security** decides access. No DB password ever goes to the browser or git.
- Schema changes: add a new file in `backend/db/migrations/` (never edit an applied one), with RLS, policies and GRANTs. Neon's default privileges give `authenticated` select/insert/update/delete on every new table, and the Data API exposes the tables directly, so a new table needs `revoke all ... from authenticated` before its GRANTs. It is applied before each backend deploy.
- The Data API also lets signed-in users call every function in `public` they may execute: a `security definer` function must only answer about the caller (`current_uid()`), as `is_matched` does since `009_privacy_fixes.sql`. That file also hides passes (I can read likes on me, not passes) and allows only embedded pictures in `profiles.photo` (`validPhoto` in `backend/src/routes.ts` checks the same): a web address would let its owner track everyone who sees the card.
- `owner` in `useApp` is the account the local data belongs to. `claim()` runs at login, before the sync, and clears the data of another account, because a session can expire without a logout. Data without an owner is kept only when the session was already open.
- Demo profiles d1–d20 live in both `frontend/src/data/seedProfiles.ts` and the database; a new one also needs a migration. d21–d24 exist only in offline mode (`swipes` has a foreign key to `profiles`).
- Frontend code: `src/lib/neon.ts` (auth client), `src/lib/api.ts` (backend calls), `src/store/cloud.ts` (row mapping, ordered writes). With no `.env.local` the app runs offline without login.

## Deployment

Railway project `shutafit` in Lia's Railway account (built with the Railway CLI; `railway login` once per machine). Two environments, each with services `frontend` and `backend` from GitHub repo `LiaMey24/shutafit`:

| Environment | Git branch | Neon branch | Frontend | Backend |
|---|---|---|---|---|
| `production` | `master` | `production` | https://frontend-production-53a92850.up.railway.app | https://backend-production-e7d0f142.up.railway.app |
| `dev` | `Dev` | `dev` | https://frontend-dev-6499af8e.up.railway.app | https://backend-dev-202504b5.up.railway.app |

- A push to `master` / `Dev` redeploys that environment; watch paths (`/frontend/**`, `/backend/**`) rebuild only the service whose folder changed.
- Settings live on the Railway services, not in files (Railway rejects `railway.json`: "Config as Code is deprecated"). Frontend: root `/frontend`, build `npm run build`, start `npm start`, health check `/`. Backend: root `/backend`, build `npm run build`, pre-deploy `npm run migrate`, start `npm start`, health check `/health`. `railway environment edit --service-config` did not apply them, so they were set with `railway api` (`serviceInstanceUpdate`); the per-environment git branch is set with `deploymentTriggerUpdate`.
- Variables: frontend `VITE_NEON_AUTH_URL`, `VITE_API_URL` (the backend URL; both read at build time, so redeploy after changing them). Backend `DATABASE_URL` (direct Neon URL, piped from `neonctl cs <branch>` into `railway variable set DATABASE_URL --stdin`, never printed), `NEON_AUTH_URL`, `FRONTEND_ORIGIN` (CORS, comma-separated). Railway sets `PORT`.
- Each frontend domain is a Neon Auth trusted domain on its branch; add any new domain there too, or login fails.
- Try the working tree on `dev` without merging: `railway up -s <service> -e dev --ci` from the repo root (the next push to `Dev` replaces it).

## Rate limits and security headers

- `backend/src/limits.ts`, per minute and counted in memory (a restart resets it; several instances would each count separately): 1200 signed-in requests per **account**, 300 rejected tokens per **address**, 120 health checks per address. An address is never used to limit a signed-in request, so a shared network or a proxy address cannot block real users, and a bad-token flood does not touch them. Raise `LIMITS.user` if polling gets heavier (today: two calls per 15 s plus one per real match, and one per 3 s in an open chat).
- The address comes from `X-Real-IP` only on Railway (`RAILWAY_ENVIRONMENT_NAME` is set), whose proxy writes it; anywhere else it is the socket address. `X-Forwarded-For` and `trust proxy` are not used.
- `app.ts` sends Helmet's headers with `default-src 'none'` (the backend only answers JSON) and `Cache-Control: private, no-cache` on `/api` (not `no-store`: polling relies on ETags, so an unchanged answer is an empty 304). The rejected-token limit counts, it does not block: the token is still checked, only the answer becomes 429. `requireUser` passes a rejected token to the error handler, which counts it. Helmet stays on 8 while `engines` allows Node 20.

## Lazy screens

- `App.tsx` loads every screen with `lazy()` except `Landing` and `NotFound`; a new screen should be lazy too. Two `Suspense` boundaries show `components/ScreenLoading.tsx`: one around the routes, one inside `WithNav` so the bottom bar stays.
- While it shows, the brand splash does not complete (`usePendingScreens`, still capped at 8 s) and route focus waits on `<main>`, then moves to the h1 unless the person moved it (`focusHeading` in `RouteA11y.tsx`; it looks for `data-screen-loading`, because React keeps the previous screen hidden in the page meanwhile). Titles do not depend on the screen's code.
- The loading text is announced by `LoadingAnnouncer`, a live region that is always mounted. A dialog on the hidden previous screen is still mounted, so `useDialog` ignores keys while it is not displayed and does not take focus back once something else has it.
- A screen whose code cannot be downloaded (offline, or an old tab after a new deploy) shows the crash screen; its reload button fixes it. Covered by `e2e/tests/code-splitting.spec.ts`.

## Saving the profile

- A change is saved locally, then sent as the whole profile (`cloud.ts`). Until the database confirms it, `profileDirty` in `useApp` (persisted) keeps it: a login or reload does not replace it with the database copy, and it is sent again. A failure is shown above every screen except the two chats, which fill the window (`components/SaveStatus.tsx`; onboarding has its own message) with the reason: retried by itself (`useProfileRetry`), refused by the server (400/403/413, not retried by itself), or no valid login (401). Swipes and messages are still fire-and-forget.
- Logging out waits up to 8 s for queued writes. If the profile is still unsaved it asks first; logging out anyway discards the change. The waiting and the question are in the auth store (`leaving`, `unsaved`) and `components/LogoutStatus.tsx` at the app root, so they survive leaving My Profile. A queued write is dropped when the account changed. Data of another account is never uploaded: `claim` clears it at login, and `api()` (`lib/api.ts`) refuses every call whose token is not of the account the window shows (`setCloudUser`), because a login in another tab changes the token under an open one.
- When the load at login fails and the browser has no profile, `components/LoadFailed.tsx` offers to load again (auth status `failed`). The empty questionnaire must never show then: saving it would overwrite the stored profile.
- Gender and move-in month are columns (`021_profile_gender_move_in.sql`). Answers that were kept only on a device are uploaded, until a load shows them in the database (`detailsAware`). An old "not for me" for kosher / Shabbat that only `conditionPrefs` holds is uploaded the same way. `conditionPrefs` is not a column: "not for me" for kosher / Shabbat is stored in `roommate_prefs` and rebuilt on load.
- A new profile field needs: `toRow`/`fromRow`, `PROFILE_COLUMNS` with validation, a migration, the privacy page, and an answer in `e2e/tests/profile-persistence.spec.ts` (it fails when a column stays empty).
- **Known open issue: a stale window or device overwrites newer answers.** Every save sends the whole profile, and an open window does not reload it (only a login or page load does). So a window or device left open, or an unsaved change retried later, replaces what was saved elsewhere meanwhile. Not fixed: the team left it out of the 2027-01-02 save fixes. A fix would send only changed fields, or refuse a write based on an older `updated_at`. Two narrower cases of it: a gender or move-in month cleared on one device can be uploaded again by a device that set it and has not loaded since; and an old window of another account rewrites the shared browser storage when it retries (nothing is sent), which can discard the new account's unsaved change at its next reload.

## Accessibility

The app targets Israeli Standard IS 5568 part 1 (WCAG 2.0 AA, aiming for 2.1 AA), as Israeli accessibility law requires. The layer lives in `src/a11y/`:

- `useA11y.ts`: a separate Zustand store persisted under `shutafit-a11y` (not `shutafit-v1`) holding text size, high contrast, link/button highlighting, readable font and stop animations. `useApplyA11y()` applies them to `<html>` as a font size and the classes `a11y-contrast`, `a11y-links`, `a11y-font` and `a11y-no-motion`, which `src/index.css` styles. `useMotionOff()` combines the OS reduced-motion setting with "stop animations". `App.tsx` wraps everything in Framer Motion's `MotionConfig`.
- `A11yToolbar.tsx`: the floating accessibility button (top end corner, bottom end on Discover and the card preview) and its dialog.
- `useDialog.ts`: shared modal behavior: focus trap, Escape, and focus return. `MatchModal` uses it too.
- `RouteA11y.tsx`: the skip link, which is a button that focuses `<main id="main">` because the hash belongs to HashRouter. It also sets a localized `document.title` per route and moves focus to the screen's h1 on navigation.

Link/button highlighting draws a solid black frame and bold text, and turns text links black and underlined. Buttons with a colored fill keep their text color for contrast, and the frame turns white in high-contrast mode.

Text can be 200% (the largest size in the menu) on a 320px screen: let rows wrap (`flex-wrap`, `min-w-0`), and never pin bars that could fill the screen. Onboarding pins its header and buttons only while they take at most 60% of the height, and keeps a spacer so the floating buttons never cover the name. `e2e/tests/large-text.spec.ts` checks every sign-up step in both languages.

`PageTitle` keeps the floating buttons' corners clear with floats sized in px (the buttons are px), so at large text a title that does not fit between them moves below. Reduced motion turns a font-size change into a 0.01ms transition, so a test that enlarges text must add `* { transition: none !important }` before reading widths, or it may measure the old size (`e2e/tests/large-text.spec.ts` covers sign-up and the titled screens).

Discover and the card preview (`/me/card`) use minimum heights, not fixed ones: the card area is `min-h-[calc(52rem-592px)]` (240px at normal text, 1072px at 200%) and holds an absolute card, so the photo keeps its share. Large text scrolls the screen instead of squeezing or cutting the card; a short phone at normal text still gets a cramped card, and the Skip and Like buttons stay in view.

The legally required accessibility statement is `src/screens/AccessibilityStatement.tsx` at `/accessibility`. The only link to it is inside the accessibility menu (`A11yToolbar`), whose button is on every screen. Its only contact detail is an email address (the team chose not to list a coordinator or phone number), and its update date must change when the statement changes. When adding UI, keep to these rules:
- real buttons and links, with translated `aria-label`s on icon-only controls
- alt text on images
- radiogroup semantics for option pickers
- `aria-live` for dynamic messages
- logical RTL classes (`ms-`/`me-`/`start-`/`end-`)
- 4.5:1 text contrast

## Scope

Done (phase 1): onboarding, hard filters, score, shared/friction insights, swipe deck, profile detail, mutual match (full-screen "It's a FIT!" screen), chat, a global Home button, and the simulated freemium limit of 10 swipes a day.

Roommate groups are built (see "Roommate groups"). Still phase 2: scoring a single candidate against a group's house profile, for existing apartments. Per the spec, auto-generated ice-breaker sentences, advanced pet profiles (beyond the kind of pet and a short note), and verification are out of scope.

Hebrew UI text uses slash forms for gender (`מחפש/ת`). Every UI string goes through `src/i18n` in both languages (see "Localization").

## Unmatch

- Unmatching applies to both people. `019_unmatch.sql`: `unmatch(peer)` (security definer, only the caller's own match) deletes the match and both likes, sets `messages.hidden_at` (hidden from both by RLS, never deleted), records the pair in `unmatches` (not who did it), takes the caller out of every group the other is in and cancels pending invitations between the two. A group left without a real member is deleted by the trigger of 004, group chat included. A new match needs both to like again and starts with an empty chat.
- `authenticated` cannot update or delete matches or messages, nor set `hidden_at`. Triggers take a per-pair lock, so a message or match sent while the other side unmatches is refused. A new function that writes either must take `pair_lock` too.
- API: `POST /api/unmatch/:profileId`; `/state` and `/social` return `unmatches` (read first), `/social` also my swipes. `useApp` applies each record once (`unmatchedAt`). `unmatched` holds unmatches not yet confirmed, sent again on every sync (also those an older version kept on one device); meanwhile the person cannot be swiped, and logging out discards them. (In the offline demo the ids simply stay.) A social answer requested before an unmatch is discarded. A device that sees a newer record drops its pending one, so it cannot end a newer match.
- The other device catches up at its next social refresh (15 s), and says the match ended (status text on Chats after an open chat, or on the open profile). Offline demo: the profile returns to Discover and the demo groups with that person are removed. Covered by `store/unmatch.test.ts` and `e2e/tests/unmatch.spec.ts`.

## Age limit

Ages are whole numbers from 18 to 99. `src/data/age.ts` (`MIN_AGE`, `MAX_AGE`, `isValidAge`) is the single source for the onboarding label, hint and check; use it anywhere else an age is entered. The backend refuses anything else (`validAge` in `backend/src/routes.ts`; the database itself allows 18–120). `RequireProfile` in `App.tsx` sends a saved profile with an invalid age back to onboarding, prefilled, with the error shown under the age field.

## Profile size limits

- A profile can be written through the API and through the Data API, so the limits are in both: `routes.ts` and `020_profile_limits.sql`. Name and occupation 100 characters, bio 200, photo 400,000 (the crop step stays under 200,000), at most 200 areas. Every list entry is at most 30 characters and not NULL or nested (a bad area would crash the deck of everyone who sees it); hobbies 5, languages 12, lifestyle 8, other lists 20. Change the numbers together; `backend/src/profileLimits.test.ts` compares them.

## Roommate groups

- Groups have no name: every screen calls a group after its other members (`useNamedGroups`). The `groups.name` column is a leftover.
- Built from my mutual matches. A real person is only `invited` and must accept; demo profiles join at once. At most 4 members, invited included (older groups may hold 5). Only accepted members read or post in the group chat or invite (their own matches). A group with no real member left is deleted.
- The database enforces all of this (`backend/db/migrations/004_groups.sql`: RLS, column grants, triggers; `007_group_grants.sql` takes away the extra rights Neon grants by default); `backend/src/groups.ts` is the API. The backend's pre-deploy step applies both.
- **Group chat gate**: the chat (read and write) is open only when at least two members have accepted and every two accepted members have a mutual match and at least 60% `matchPercent`. `014_group_chat_gate.sql` enforces it (`group_pairs`, `group_chat_open`, the `group_messages` policies) and repeats the score calculation in SQL (`pair_match_percent`): change it together with `preferences.ts` / `score.ts` in a new migration, or `e2e/tests/group-chat.spec.ts` fails. `GROUP_MIN_SCORE` (`matching/group.ts`) mirrors the 60. Two demo profiles count as matched, and co-members see whether each pair matched. The group screen shows every pair's status; creating and inviting show the scores first. An unmatch takes the one who unmatched out of the shared groups (see "Unmatch").
- **Group matches and group size**: a group starts with up to three people (`START_GROUP_SIZE`) and holds at most four. The group match is me and the two matches that make the strongest qualifying three (`matching/groupMatches.ts` over `my_group_match_pairs()`, `015_group_matches.sql`); Matches shows it above the personal ones and the Group tab in Chats starts its chat (real people must still accept). A fourth joins only when all three have accepted and qualify, and the newcomer qualifies with each: `016_group_of_three.sql` enforces it and `group_fourth_candidates()` lists who may.
- Frontend: `src/store/useGroups.ts` (server state, not persisted, polled), `src/screens/Groups.tsx` and `GroupDetail.tsx`, `src/matching/group.ts` (pairwise scores, deal-breaker clashes, averaged house profile). In the offline demo (no login configured) the same screens work: `src/store/demoGroups.ts` computes group matches and the chat gate from the demo matches, groups and their messages are kept in `localStorage` under `shutafit-demo-groups` (cleared by "reset demo"), everyone in a group has joined, and members answer with canned messages. A change to the group rules must be made there too.

## End-to-end tests

`cd e2e && npm install && npm test`: the real frontend, backend and migrations against a throwaway local Postgres, with the login service stubbed (`frontend/e2e/neon.stub.ts`). Uses the installed Chrome. It never touches Neon. `e2e/server.ts` copies Neon's default privileges, so the tests also catch missing revokes.

## Continuous integration

- `.github/workflows/ci.yml` runs on every pull request into `Dev` or `master`: `npm ci`, `npm test` and `npm run build` in `frontend/` and `backend/` (one job each), and the e2e tests in a third job (the runner's installed Chrome, throwaway local Postgres). It has `permissions: contents: read` and uses no secrets; `e2e/tests/ci-workflow.spec.ts` checks these. It only reports: no branch protection rule requires it to pass.

## Privacy page

- `src/screens/Privacy.tsx` at `/privacy` is public (no login), Hebrew and English (`privacy` block in the dictionaries). It is linked from the sign-up form and the first sign-up step (new tab, so typed answers stay) and from the bottom of My Profile (`components/PrivacyLink.tsx`).
- Every sentence describes what the code does today. **A change to what is collected, stored, or who can read it (a migration, `routes.ts`, `groups.ts`, `cloud.ts`, a new outside service) must update the text and its `UPDATED` date.** The app has no account deletion: the page asks people to email the address used in the accessibility statement, so the team handles such requests by hand.
- The floating Home, theme and language buttons are sized in px (like the accessibility button), so large text never makes them cover each other.

## Real-user deck, matching and chat

- The deck (`buildDeck` in `src/store/useApp.ts`, pure logic in `src/store/deck.ts` with tests) merges the 20 demo profiles with real users (`profiles` rows with is_demo=false, not me), loaded into the store as `others`. Ids of real users are their auth user ids. `getProfile` looks in demo profiles first, then `others`.
- `src/store/sync.ts`: `refreshSocial()` (other users, who liked me, matches) runs on login, when Discover opens, every 15 s and on tab focus; `refreshChat()` polls incoming messages every 3 s while a real-user chat is open (no Realtime). Messages from matched real users are also pulled in the 15 s refresh.
- A like on a real user is a match when they already liked me (`likedMe`), or when the post-write DB check finds their like; the match is created in `matches` and the FIT screen shows (`pendingMatchId` also surfaces matches created from the other side). Demo users keep the simulated like-back and canned replies; real users never get canned replies.
- DB changes live in `backend/db/migrations/` (`000_roles.sql` lets the backend act as `authenticated`, `001_initial_schema.sql` is the base schema, `002_real_user_deck.sql` tightens the matches INSERT policy: a match with a real user needs their like on record, `003_demo_profiles.sql` seeds the demo rows, `006_questionnaire_answers.sql` makes `weekend` a list and updates saved answers to the current options, `008_profile_languages.sql` adds the spoken `languages` ids, `009_privacy_fixes.sql` closes the leaks described in "Database and login", `011_partner_habit.sql` adds `profiles.partner`). The backend's pre-deploy step applies new files on each environment's branch.

## Subagents

Project subagents live in `.claude/agents/`.

- `accessability` (`.claude/agents/accessability.md`): audits and fixes accessibility against WCAG 2.1 AA / IS 5568, with a focus on Hebrew RTL, screen-reader labels, keyboard and focus (including the swipe deck and `MatchModal`), contrast and reduced motion. It works under the Dev workflow (feature branches off `Dev`) and runs `npm run build` and `npm test` after changes.
- `PFP` (`.claude/agents/pfp.md`): owns the profile picture feature (see "Profile picture"). It works on feature branches off `Dev` and runs the builds and tests after changes.
- `questionnaire-changes` (`.claude/agents/questionnaire-changes.md`): reviews and clarifies the onboarding questionnaire (`src/data/questions.ts`, `src/screens/Onboarding.tsx`) on feature branches off `Dev`. Wording rule: every question is about the person answering (the habit questions ask what the person prefers or is comfortable with; see `docs/habit-question-wording.md`), and its options must answer it. Option order, count and meaning are fixed, because answers are stored as values (option *i* = value *i + 1*). The kosher/Shabbat deal-breaker labels say "only with someone who keeps kosher/Shabbat" because that is what `hardFilters.ts` checks.
- `feature-reviewer` (`.claude/agents/feature-reviewer.md`): read-only review of a feature branch for bugs, missing tests, broken CLAUDE.md rules and Hebrew/English accessibility problems. Its tools are only Read, Grep and Glob (`e2e/tests/reviewer-agent.spec.ts` checks this), so the caller commits first (the diff holds only committed changes), writes the diff to a file outside the repository with `git diff --output=<file> origin/Dev...HEAD` (a PowerShell `>` can garble Hebrew) and gives it the path. A newly added agent file may not be callable until a new session; then run a general-purpose subagent with the file's instructions, tell it to use only Read, Grep and Glob and to change nothing, and say so in the PR.

## Workflow

`Dev` is the working branch: feature branches start from it and merge back into it. `master` is protected and is updated only by a pull request from `Dev`. Never push directly to `master` or `Dev` (and do not use the admin bypass).

Every new feature goes through these steps in order:

1. **New branch.** Build each feature on its own new branch, created from an up-to-date `origin/Dev`.
2. **End-to-end and regression tests.** Once the feature is built, test it end-to-end in the running app, and run regression tests to confirm existing flows still work, including `npm test` and `npm run build` in both `frontend/` and `backend/`. The tests in `e2e/` (`npm test` there) find fields and buttons by their visible text, so a change to a UI string or screen needs the matching test change.
3. **Security review.** Run Claude's built-in `security-review` skill (`/security-review`) on the branch's changes.
4. **Subagent review** (every feature). After building and testing, a fitting subagent reviews the change (usually `feature-reviewer`; any other is told to report only and change nothing). Update this file and commit before the review. Fix the real problems it finds, commit, rerun the checks (the security review included), and review again if the fixes are more than small. The PR description says which subagent ran, what it found and what was fixed; never claim a subagent ran if it did not.
5. **Pull request.** Only after steps 1–4 have all passed, push the branch and open a pull request into `Dev` on GitHub. If a step fails, fix the problem and repeat the checks first.

Update this `CLAUDE.md` with every final push: before the last push of a branch (the one that goes up for review), make sure this file documents what the branch added or changed, and include that update in the same push.

## Crash screen

- `src/components/ErrorBoundary.tsx` wraps the whole app in `main.tsx`: a render error shows a message and a reload button instead of a white screen. It does not catch errors in event handlers or async code.

## Unknown addresses

- Any other route shows `src/screens/NotFound.tsx` (heading and a link to "/"), instead of redirecting. Its title comes from `titleFor` in `src/a11y/RouteA11y.tsx`, which keeps its own `ROUTES` list: add every new route of `App.tsx` there, or it is titled "page not found".

## Login

- `src/screens/Login.tsx` is both sign-in and sign-up. The password field has a show/hide button (`login.showPassword` / `hidePassword`, the label says what pressing does); its wrapper is `dir="ltr"` like the field, so the button sits after the text in both languages.

## Email verification

- **Off in Neon on both branches today**, and the app behaves then exactly as before. Whether it is required is set only in Neon; the app has no flag and learns it from the answers: a sign-up that leaves no session (`token: null`), or a sign-in refused with `EMAIL_NOT_VERIFIED`. Never gate on `emailVerified`: it is false for every account made while it was off. The backend does not check it.
- `components/VerifyEmail.tsx` is a step inside `Login.tsx` (no route): the code from the email, "send a new code" after 60 s (the spoken name of the button does not count down), and links to sign-in and password reset after a sign-up (the service answers a taken address like a new one and sends it no code). Calls and error mapping: `auth/emailVerification.ts`. The method is a code, not a link: Neon's shared sender cannot send links. A reload leaves the step; signing in again brings it back.
- After the code, `finishVerification` (`useAuth.ts`) signs in with the password typed on the form and signs out if that fails. A marker in `localStorage` (`shutafit-unchecked-code`) is set before the code is sent and removed only by a password sign-in, so that a tab closed in between is signed out at the next load. This protects an address somebody else signed up first: its owner gets the code with "send a new code", which verifies the account that still has the other person's password, so they are told to reset it. Keep this check.
- **To switch it on** (per Neon branch, only after this code is deployed there; an older build or tab shows "no connection" after sign-up): "require email verification" and "verify at sign-up" on, method code, and leave "verify at sign-in" off (the app sends that code itself; both would send two). Also turn "auto sign in after verification" **off** (on today: the code alone would make a session before the password check) and "revoke sessions on password reset" **on** (otherwise whoever signed an address up first keeps their session after the owner resets the password). Existing accounts are all unverified and get a code at their next sign-in; one with a made-up address is locked out. Sessions already open stay. The shared sender is rate-limited (no published number) and meant for development.
- **Tried with verification on, 2027-01-02**, on a temporary Neon branch copied from `dev` (deleted afterwards), with the app run locally, the settings above and the shared sender. Passed:
  - A new account got its code by email (accepted 43 s after sign-up). Wrong codes were refused; the right one signed in without retyping the password and opened the questionnaire.
  - An existing unverified account: its password sign-in was refused as unverified, exactly one code was sent, and after the code it was verified and signed in.
  - A sign-up with a taken address showed the code step and sent nothing, as expected. The screen still says to enter the code that was sent, and the tester waited for an email although a line further down says no code may have been sent.
  - A password reset ended every session of the account (two, in two browsers).
- **Not tried against Neon:** "send a new code"; an expired code or too many wrong ones; the English screens; an address somebody else signed up first (the "different password" notice); a tab closed between the code and the password check; the sender's limit; a deployed site (`localhost` only). What "To switch it on" says about open sessions, made-up addresses, older builds and the settings left the other way still comes from Neon's docs and the installed library. Try further changes on a new temporary Neon branch, not on `dev`.
- Covered by `auth/emailVerification.test.ts` (the installed client against a fake service) and `e2e/tests/email-verification.spec.ts` (stub: addresses starting `verify-` or `taken-` need a code, `123456` is right, `000000` expired).

## Password rules

- A password being chosen (sign-up, reset and change password) needs at least 8 characters, only printable ASCII without spaces, and an uppercase and a lowercase English letter; digits and symbols are optional. The rules live only in `src/auth/passwordRules.ts`; `components/PasswordRules.tsx` lists them under the first field, marked met or not by icon and screen-reader text.
- **Sign-in checks nothing**, so accounts with older passwords still work. Keep it that way.
- **The check is in the app only.** Neon Auth has no password policy setting and its webhooks never receive the password, so a direct call to the auth service skips these rules; the service itself only limits the length.
- Covered by `auth/passwordRules.test.ts` and `e2e/tests/password-rules.spec.ts`. Test sign-up passwords need both cases.

## Confirm password

- A new password is typed twice, on sign-up, on the reset screen and in "Change password"; sign-in has one field. The second field is `PasswordField` with `confirm` (id `password-confirm`, its own show/hide labels). `components/useConfirmPassword.ts` shows the mismatch message only after the person leaves the field (its button included) or sends the form, and clears it when either field changes. A mismatch is never sent to the login service. Covered by `e2e/tests/confirm-password.spec.ts`.

## Change password

- "Change password" in the account section of My Profile (`components/ChangePassword.tsx`, calls in `auth/changePassword.ts`): current password, new password and its copy, with the sign-up rules and components. Real accounts only; the offline demo does not show it. The current password is not checked against the rules.
- It always passes `revokeOtherSessions: true` (the team chose to always sign out other devices). A signed-out device keeps working until its short-lived token expires, and the app does not send it to the login screen by itself.
- Never log, store or put a password anywhere but the call to Neon Auth. The fields exist only while the form is open.
- Covered by `auth/changePassword.test.ts` and `e2e/tests/change-password.spec.ts` (stub: `Wrong-pass1` is wrong, `Offline-pass1` has no connection). Only a real account can verify that the password really changes and that other devices are signed out.

## Password reset

- `/forgot-password` and `/reset-password` are public screens (`screens/ForgotPassword.tsx`, `ResetPassword.tsx`), linked from the sign-in form. Calls and error mapping are in `src/auth/passwordReset.ts`. A new password follows "Password rules" below, as at sign-up; `components/PasswordField.tsx` is shared with the login form.
- The request answers the same whether or not the address has an account: only no connection, 429 and 403 are reported, everything else shows the "sent" text. Keep it that way.
- The emailed link returns to `/?reset-password=1&token=…` (or `&error=INVALID_TOKEN`), a query and not a `#/` route. `captureResetLink()` in `main.tsx` reads it before the router, keeps the token in memory only and replaces the address with `#/reset-password`. A reload loses it; opening the email link again works.
- Neon Auth sends the email (shared sender, link valid one hour); each site origin must be a trusted domain. No setting was changed for this. "Revoke sessions on password reset" is off, so devices already signed in stay signed in. The e2e stub accepts only the token `good-token`; real delivery and the link can only be checked with a real email.

## Housing answers

- `Profile.roommateCount` (additional roommates: `1`, `2`, `3`, `4+`, `any`; shown through `roommateCountText`, which keeps "4+" in order in Hebrew) and `housingType` (`sharedApartment`, `room`, `sharedStudio`), ids in `src/data/housing.ts`. Both optional: asked in onboarding step 2 and edited in My Profile (`HousingFields`), shown on another person's profile only when answered. They are not in the score, the hard filters or the filter sheet, and not in My Profile's list of missing parts (the housing section shows "not set").
- Columns `roommate_count` / `housing_type` (text with checks, `017_housing_preferences.sql`); the API validates them in `routes.ts`. `toRow` sends null for no answer, so an answer can be removed.

## Reporting a user

- "Report user" at the bottom of another person's profile (`components/ReportUser.tsx`): a reason (`src/data/reports.ts`), an optional note up to 500 characters, then a confirmation step. Shown only to a signed-in account (not in the offline demo) and never for myself. Demo profiles are reported like real ones (they are rows in `profiles`; filter by `is_demo` when reading).
- `POST /api/reports` (`backend/src/reports.ts`) validates and inserts; a repeat for the same person answers 200 and keeps the first report. The insert uses `on conflict do nothing` with no target and no `returning`, because both would need SELECT.
- Table `reports` (`018_reports.sql`): users may only insert as themselves (no select, update, delete or `created_at`), so the reported person cannot know. No foreign keys, so deleting a reported profile keeps the reports; an account deletion request must decide about them by hand. The team reads it in the database, there is no admin screen. Covered by `e2e/tests/report.spec.ts`.

## Share preview and home screen

- `frontend/index.html` has the description and Open Graph tags, and `frontend/public/manifest.webmanifest` lets the app be added to the home screen (icon: `icon.svg`, no service worker). Link readers do not run the app, so these texts are fixed Hebrew, outside `src/i18n`; keep the description the same in both files. The PNGs in `public/` (`apple-touch-icon.png`, `icon-192.png`, `icon-512.png`, `og-image.png`) were drawn from `icon.svg`; redraw them if it changes. `og:image` needs a full address, so `frontend/shareImage.ts` (a Vite plugin) adds it at build time from `RAILWAY_PUBLIC_DOMAIN` (each environment gets its own domain) or `SITE_URL`; with neither there is no tag.

## Profile picture

- `src/photo/PhotoPicker.tsx` is the one picker, used in Onboarding (updates the draft) and MyProfile (saves at once). Its dialog has four steps: `view` (large picture, replace, remove), `choose` (gallery or camera), `camera` and `crop`. Nothing is saved before the crop step is confirmed. The dialog is `z-[65]`: above the Home and theme buttons, below the accessibility dialog.
- `CameraStep.tsx` shows a live `getUserMedia` preview (needs HTTPS or localhost) and stops the stream whenever it unmounts. When the camera is missing, denied or busy it offers `<input capture="user">` and the gallery. The front camera preview is mirrored, the saved picture is not.
- `CropStep.tsx`: drag, pinch, wheel, zoom slider, arrow buttons, and the keyboard (arrows, +, -). The geometry is pure code in `cropMath.ts`, with tests. A photo that was just taken also gets "צילום מחדש": after the live camera it reopens the same camera (front/back), after the device's camera app it reopens that app and keeps the current photo if the person cancels. Gallery photos don't show it.
- `image.ts`: files up to 30MB are redrawn on a canvas of at most 2048px (upright per EXIF, metadata dropped). The result is a square JPEG data URL of up to 512px and about 160K characters in `Profile.photo`, saved through `saveProfile` to localStorage and `profiles.photo`. Photos are processed only in the browser.
- `Avatar` and `Hero` (`src/components/ui.tsx`) show a silhouette on the person's gradient when there is no photo.
- `src/store/safeStorage.ts` wraps localStorage for `useApp`: when it is full it drops the cached `others` and retries, and never throws. `saveProfile` returns false when the profile was stored nowhere (storage full and not logged in); the screens then restore the previous picture and say so.
- Overlays drawn over a photo need the `photo-overlay` class, or high contrast paints them solid black.
- **Adjust picture** (`view` step): reopens the same crop editor on the SAVED picture (`sourceFromDataUrl` in `image.ts`, which accepts only the `data:image/(jpeg|png|webp);base64,` pictures the server accepts). Only the cropped square is stored, so adjusting can only move and zoom inside it; the `choose` step and the adjust crop both say that areas outside the earlier crop need the original photo again (`photo.keepOriginalNote`, `photo.adjustNote`). It is not a retake: no camera button in this mode, and the one-picture limit is unchanged. Covered by `src/photo/adjust.test.tsx` and `e2e/tests/photo-adjust.spec.ts`.

## Search, filters, theme, splash

- `src/components/SearchBar.tsx` + `FilterSheet.tsx` (pure logic and tests in `src/matching/searchFilters.ts`) filter the Discover deck (state in `src/store/useFilters.ts`) and the Matches list (its own local state, so Discover filters never hide a match). `Profile.gender` and `Profile.moveIn` are optional; real users without them are hidden when a gender or move-in filter is active (see "Saving the profile"). The sheet offers budget, age, gender, move-in and spoken languages only, the same on both screens: there are no condition, area, lifestyle or minimum-compatibility filters.
- Matches: sort, All / No chat yet tabs, `unmatch` in `useApp` (a button at the bottom of the match's profile and the chat menu, confirmed in `ConfirmUnmatch.tsx`; the Matches cards have no options menu). It applies to both people (see "Unmatch").
- Dark mode (`shutafit-theme`, dark palette remapped in `src/index.css`) is toggled by `src/components/ThemeToggle.tsx`, the floating button. The default is light whatever the device setting.
- **Brand and splash** (`src/components/brand/`): `geometry.ts` holds the approved heart, house-cutout and liquid-track paths and the brand purple `#7845b5`; `Logo.tsx` has the reusable `HeartMark` and `Wordmark` (the i is a dotless ı and a small solid heart docks on its stem, measured from the rendered font); `BrandAnimation.tsx` is the loading animation (liquid circulating clockwise along the real curved track, masked to heart minus house) plus the completion sequence (the liquid stops where it is and the rest of the heart turns purple at once in 250 ms around the stationary house, then shrink and dock onto the i, then recede); `BrandSplash.tsx` mounts it once at the app root (never on ordinary navigation) and completes when the page, the brand font and the auth/session sync are ready (8 s safety cap). Reduced motion (OS setting or the accessibility menu) shows a static wordmark that only fades. `/dev/brand` is a development-only preview with manual loading/ready controls and a frame scrubber (not in the production bundle). Timings and the stream formula are tested in `brand.test.ts`.

## Localization

- `src/i18n/he.ts` is the source of truth for UI strings; `en.ts` must have the same keys (typed, checked by `i18n.test.ts`). Use `const { t, tp, lang, locale } = useT()`; placeholders are `{name}`, and `tp('base', n)` picks `baseOne` / `baseTwo` (Hebrew dual) / `baseOther`. The language is kept in `localStorage` key `shutafit-lang` (default `he`), `index.html` applies `<html lang dir>` before first paint, and it is changed with the language button.
- Option lists and habit texts are Hebrew in `src/data/questions.ts`; their English is in `src/i18n/labels.ts` (`optionLabel`, `localized`, `habitQuestion`, ...), and area names are in `src/data/areasEn.ts` (`areaLabel(id, lang)`). `edgeCases.test.ts` fails when an option, a habit text or an area has no English. Stored ids never change with the language. The matching engine returns deal-breaker reasons as Hebrew words; show them with `reasonLabels(lang, ...)`.
- **Direction rules** (checked by `direction.test.ts`): logical classes only (no `ml/mr/pl/pr`, `left/right`, `text-left/right`, `row-reverse`), DOM order is the visual order, directional icons flip with `ltr:`/`rtl:`. The one exception: swipe right = like and left = skip in both languages. User-written text is isolated with `<bdi>`; chat text uses `dir="auto"`.
- Money goes through `formatShekel`, months through `monthLabel` (always a four-digit year), relative days through `Intl` with the interface locale. The accessibility statement is Hebrew-only legal text and always renders right-to-left.

## Design and screens

- Design tokens (Stitch "Shutafit — Final UI"): the purple brand scale and the semantic colours `ok` (required), `no` (excluded), `life` (lifestyle), `fem`/`masc` are in `tailwind.config.js`, with the rules in `src/design/tokens.ts` (never colour alone). Reusable pieces: `design.tsx` (`Chip`, `SegmentedControl`), `icons.tsx` (wraps `lucide-react`), `ConfirmDialog.tsx`, `OptionsMenu.tsx`, `SortMenu.tsx`.
- The bottom nav has four tabs: My profile, Matches, Chats, Discover. Its Matches badge counts matches not seen yet (`seenMatches`, local to the device); the Chats badge counts group invitations, which are answered on `/groups`. Chats has Private and Group tabs. Every screen has a round language button (`LanguageToggle`) in its top end corner, beside the accessibility button; it is the only language switcher. Every screen also has a round sun/moon theme button that shares the setting with My Profile > Appearance.
- **Discover**: `SwipeCard.tsx` is the photo section, `DiscoverCardBody.tsx` the lower card with three tabs; only the photo area starts a swipe. Card data comes from `src/matching/cardData.ts`; its per-category percentages only explain the result, the score is always `matchScore`. There is no area row, because a shared area is already a deal-breaker. `DailyLimit.tsx` shows when the free swipes are used up; the swipe day is the date in Israel (`swipeDate` in `src/store/swipeDay.ts`, `Asia/Jerusalem`), so the limit resets at Israeli midnight wherever the device is.
- **Mutual-match screen** (`components/MatchModal.tsx`): heading, both photos, percentage, what is shared and the two actions. It has no badge or "mutual match" subtitle; the sentence that the chat is open is for screen readers only.
- **Matches / Chats**: "New" means created less than 48 hours ago (`isNewMatch`); it is a badge only, the tabs on Matches are "all" and "no chat yet". `Chats.tsx` lists conversations that have messages; there are no unread counters because no read state exists (`docs/chats-unread-status.md`).
- **Back from a conversation**: the group screen's arrow goes to the previous history entry, like the private chat (opened directly: to Chats, group tab). Chats writes the chosen tab into its history entry (`replace`, `state.tab`), so going back lands on the same tab.
- **Group chat screen** (`/groups/:id/chat`, `screens/GroupChat.tsx`): the Chats list opens the conversation directly. The group match card in Matches says "to the group" and opens the group screen (creating the group, and so inviting its members, if there is none yet); an open chat has a button fixed at the bottom of that screen, styled like the one on a match's profile. The chat's header button opens the group screen (members, scores, leaving), which links back to it. The Group chats tab lists only groups that have a message, and offers no group to start. On Matches, the "no chat yet" tab also shows the group match while its group has no message (`filterGroupMatches`). The group match card shows the latest message with its sender, or the same "say hi" line as a personal match; an active search shows individual matches only. A locked chat redirects to the group screen. Each member's name and picture on the group screen opens their profile (my own row opens my card as others see it, `/me/card`, whose button then goes back to the group). There is no manual "new group" form and no link to one: groups start from a mutual group match, and `/groups` only answers invitations and lists my groups (reached from the invitations banner). `POST /api/groups` is unchanged. Both chat screens share `components/useKeyboardViewport.ts`.
- **Onboarding** has four steps (details, own practices and optional hobbies; housing; the preference scales; the six everyday scenarios) and also serves as "edit profile". The last step uses `saveProfileChecked`: local save, then it waits for the database, with a retry state; `StorageFullError` means nothing was saved and the picture is rolled back. **My Profile** is read-only with a pencil per section, and holds the optional Hobbies (18 choices, up to five, also checked by `backend/src/hobbies.ts`) and Personality sections. Optional sign-up parts that are still empty (gender, occupation, the free text, hobbies, spoken languages) are listed at the top of My Profile, each with an add button that edits it in place. A missing photo is added through the picture in the header, with no extra button. Move-in month left as "flexible" counts as answered. There is no pop-up prompt elsewhere. Both use the same fields: `ProfileFields.tsx` (`HousingFields`, `PracticeFields`, `HabitFields`), `Personality.tsx`, `ConditionUI.tsx`, `LanguageMultiSelect.tsx`. `/me/card` previews the card others see. The "אורח חיים" row of the match details compares six own practices (smoking, pets, Shabbat, kosher, vegetarian, vegan; a vegan counts as vegetarian) (`categoryScores`); it explains only and does not change the match percentage. Another person's full profile lists all six under "אורח חיים": green ✓ when they do it, red ✕ when they don't (`PracticeTags full`). It has no settings section and no personality section: language and appearance are the header buttons, and weekend, social energy, shows and music are not asked or shown anywhere (stored answers are kept). Profile screens show what sign-up asks, in the same groups: details (with gender), languages, the own practices as "Lifestyle", hobbies, housing, conditions, habits.
- **Step 3 preferences**: smoking, pets, Shabbat, a partner staying over, keeping kosher, a vegetarian and a vegan kitchen are each answered on four levels, shown from "works for me" to "not for me" (`Profile.roommatePrefs`: 1 not for me, 2 prefer not, 3 neutral, 4 works for me) in `src/matching/preferences.ts`. Level 1 is a deal-breaker in both directions (`passesDealBreakers`); each level 2 clash, in either direction, takes 5 points off the match percentage (`matchPercent`: the living score less those points), which every screen shows and the Discover deck is ordered by; kosher and Shabbat can also be marked a must. `withPreference` keeps the older hard-filter fields in step, and `conditions.ts` still gives the required / excluded view used by cards and the Discover filters. Only kosher and Shabbat can be required: a "required" smoking / pets answer left in `conditionPrefs` by an older build is ignored. `roommate_prefs`, `hosts_partners` and `lifestyle` are database columns (migration 012). The own-practice questions (smoking, kosher, Shabbat, pets, partner staying over, vegetarian, vegan) must stay in sign-up (step 1), because deal-breakers are checked against them. A new profile starts neutral, except that it does not accept a smoker.
- **Lifestyle chips**: profiles have no lifestyle section. Vegetarian and vegan (still asked at sign-up) show with the own-practice tags (`PracticeTags`); works from home and LGBTQ+ friendly (`LIFESTYLE_IDS`) remain only as Discover filters, and stored data is kept.
- **Living habits** are shown with the shared `HabitScale` (value 1 at the start edge; you = circle, candidate = diamond).
- **Spoken languages** are ISO ids (`src/data/languages.ts`, up to 12) in `profiles.languages`. `languagesDirty` / `languagesAware` in `useApp` keep an unsaved local choice from being overwritten at login (`docs/integration-gaps.md`).
- **Offline demo mode** (no login configured): onboarding offers a sample profile (`demoProfile.ts`) with demo matches (`demoMatches.ts`); My Profile has restore and reset, which accounts never see.
- **Brand splash** (`src/components/brand/`): `BrandSplash.tsx` is mounted once at the app root and completes when the page, the font and the login sync are ready (8 s cap); reduced motion shows a static wordmark. `/dev/brand` and `/dev/short-questionnaire` are development-only previews.
- Open product questions and proposals (scoring, a shorter questionnaire, unread state) are in `docs/`; proposals there are not decisions.

- **Follow-up on Dev (`feat/followups-on-dev`)**: the score on Discover, Matches, Chat, the match screen and group pairs is `livingScore` (the five living habits only; it also orders the deck and feeds the 60 % filter); hobbies and personality never change it. `personalityCompat` exists but is hidden (`SHOW_PERSONALITY_SCORE`) until the minimum comparable answers is agreed. Sign-up asks the five habits plus optional hobbies (step 3 also asks own smoking, kosher, Shabbat and pets); hobbies (18 choices, up to five, validated by the server) and personality are optional sections in My Profile (the prompt to fill them was later removed); hobbies show under the bio on the full profile only. Chats has Private/Group tabs and the bottom bar has four pages. Migration `010_optional_social_energy.sql` makes social energy optional. Details: `docs/followup-notes.md`.
- **Habit wording and log out**: the five living-habit questions are preference/comfort based (`docs/habit-question-wording.md`); each scale shows its title once, then the question, the two endpoints and one description of the selected answer; the same strings feed sign-up, My Profile and the full-profile comparison. Values, direction, validation and scoring are unchanged. My Profile has Log out for real accounts and in the offline demo; both go to the landing page (`/welcome`), and the demo keeps its data on the device.
- **Sign-up back to the landing page**: the first onboarding step shows a "Back to start" (`onboarding.backToStart`) button for a new person (`step === 0 && !existing`), which goes to `/welcome`; nothing is saved at that point. Someone editing keeps Cancel. Covered by `frontend/src/screens/myProfile.test.tsx` and `e2e/tests/signup-navigation.spec.ts`.
- **Step 4 is "everyday scenarios"**: six scales (cleanliness, social battery, weekday presence, friends, partners staying over, noise), all in the living score (`HABIT_WEIGHTS`); sleep hours is gone. Social battery is stored in `personality.socialBattery`; use `scaleValue` / `withScale`. `REVERSED_SCALES` (social battery, partner) show value 5 at the start edge, so stored values keep their old meaning. The weekend out/home scale was removed too: the `weekend_home` column (migration `013_step4_scenarios.sql`) stays in the database but the app no longer reads or writes it.
- **Sign-up step 1** holds the "Lifestyle" (אורח חיים) practice questions, then the optional hobbies, then the free text. Step 4 has the scenarios only.
- **Partner hosting exists only as the step 4 `partner` scenario**, which affects the score and nothing else: it was removed from the step 3 preferences, the Discover conditions, My Profile and the cards (`hosts_partners` stays in the database for old clients, unused).
- **Noise question wording**: the `noise` scenario now asks about roommates in the living room talking, listening to music or watching TV (Hebrew in `questions.ts`, English in `labels.ts`). The five answers and the two end labels (מפריע לי / כיף לי) were reworded too; stored values and scoring are unchanged.
- **Social scale title**: the `socialBattery` scale is titled אנרגיה חברתית / Social energy (was אווירה חברתית / Social vibe).
- **Scale direction** (replaces the earlier `REVERSED_SCALES` note): the quiet, reserved end of social battery, partners, friends and noise is at the start edge and the open end at the other. Only `presence` is in `REVERSED_SCALES`, so "mostly out" sits with the open end. Stored values and scoring are unchanged.
- **Dishes answers wording**: the first two `cleanliness` answers swapped their openings (לא מתרגש/ת … / לא מפריע לי במיוחד …), in Hebrew and English. Values and scoring are unchanged.
