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

`src/matching/score.ts`: the score the app shows is `livingScore`, the weighted similarity of the six living habits only (`1 - |a-b|/4`). It orders the deck, feeds the minimum-compatibility filter (default 60%) and is used on Matches, Chat, the match screen and group pairs; hobbies and personality never change it. `personalityCompat` (only answers both people gave) is built and tested but hidden (`SHOW_PERSONALITY_SCORE`) until the team agrees the minimum number of comparable answers. The weights are exported constants. Social energy is optional: 0 in the app, NULL in the database (`010_optional_social_energy.sql`). `src/matching/insights.ts` produces "shared" strings and "gap" items (a habit difference of ≥ 2 points). These appear on the swipe card, the profile detail page, the match screen and the chat header.

`src/data/questions.ts` is the single source for every option list and Hebrew label. Each scale question has two label arrays: `options` (the long behavioral scenario answers shown in onboarding) and `levels` (short labels used on cards and in gap text). The option at index *i* is value *i + 1*. Adding a habit means updating the `Habits` type, `HABIT_QUESTIONS`, `HABIT_WEIGHTS` (keep the sum at 1), the seed profiles, the English texts in `src/i18n/labels.ts`, the `habitScale` titles in both dictionaries, the row mapping in `src/store/cloud.ts`, `PROFILE_COLUMNS` in `backend/src/routes.ts`, and a migration that adds the column and fills the demo rows. Existing users have no answer to a new habit, so make it optional like `partner`.

Areas (`src/data/areas.ts`) are stored as a city id, a `city:neighborhood` id, or free text typed by the user (`src/components/AreaPicker.tsx`, a free-text box with suggestions in onboarding). Matching treats a whole city as overlapping each of its neighborhoods (`areasOverlap`); free text matches only the identical text.

`src/data/seedProfiles.ts` builds demo users with the compact helper `p(...)`. Habits are a 6-digit string, and deal-breakers are a flags string (`S/s` smoking, `P/p` pets, `k/K` kosher, `b/B` Shabbat, where the uppercase letter of kosher/Shabbat means deal-breaker). See the comment at the top of that file.

`src/store/useApp.ts` is the one Zustand store, persisted under the localStorage key `shutafit-v1` (change the key if the state shape changes incompatibly). It also exports `buildDeck` (hard filter → remove already-swiped → sort by score) and the demo behavior: seed users "like back" with a probability tied to the match score, and the chat sends a canned reply after a delay. Zustand v5 is in use: selectors must not return a new object or array on every call, or rendering loops. Select primitives separately.

A mutual match opens `src/components/MatchModal.tsx`: a full-screen lavender "It's a FIT!" / "יש פיט!" overlay with both avatars, the score, what the two share, and buttons to open the chat or keep browsing. It is shown from `Discover.tsx` and `CandidateDetail.tsx` when `swipe()` returns true. To test it without onboarding, seed a `me` profile into `localStorage` under `shutafit-v1`.


`src/components/HomeButton.tsx` is a global Home button rendered once in `App.tsx`. It is pinned (`fixed`, `z-[60]`, above `MatchModal`) to the top start corner of the 430px app column on every route except the landing page, `/onboarding` and `/login`, and navigates to `/discover`. Tab screens use `PageTitle` (`ui.tsx`), whose sticky bar reserves room for it; keep that in mind when adding screens or headers. `Discover.tsx` clears the match overlay when the location key changes, so tapping Home while on `/discover` dismisses it.
Routing uses `HashRouter` (`src/App.tsx`). `/` (`Start` in `App.tsx`) sends a user with a profile to `/discover`, a signed-in user without one to `/onboarding`, and shows everyone else the landing page `src/screens/Landing.tsx`, which is also always at `/welcome`. Its illustration (`src/components/LivingRoom.tsx`) and match badge are decorative, not real data, and the page is always light (literal colour values). Routes other than `/onboarding` and `/accessibility` are wrapped in `RequireProfile`, which redirects to onboarding when there is no `me`. Onboarding also serves as "edit profile" (it starts from the existing `me`).

When a questionnaire option is removed, the `to*` filters in `questions.ts` drop it from saved profiles (used in `cloud.ts` and the `useApp` persist `migrate`), and a migration must update the database rows. In the TV question, `none` and `any` are exclusive (`pickShows`), and `any` scores as neutral and is not shown on other people's profiles. Onboarding steps keep their hint: it is the only explanation of a disabled button.

## Database and login

- Neon project `round-king-23647417` (owned by Lia's account; the team's database). Branches `dev` (Railway `dev` environment and local work) and `production` (Railway `production` only). Auth = Neon Auth, email+password, enabled on both branches. Each new site origin must be added with `neonctl neon-auth domain add <url> --project-id round-king-23647417 --branch <branch>`. (PR #13 was first built against a separate project, `snowy-frost-45468642`; that one is not used by the team setup.)
- `public.schema_migrations` records which files of `backend/db/migrations/` are applied on each branch. 000–003 were already in effect on `round-king` before the runner existed, so they were registered there as applied (000's `grant authenticated to current_user` would fail there anyway: Neon's Data API created that role and already gave `neondb_owner` SET on it, without the ADMIN option needed to grant it again). The runner only applies newer files.
- The browser logs in with Neon Auth and sends the JWT to the backend (`backend/src/routes.ts`). The backend verifies it and runs every query as the `authenticated` role (`backend/src/db.ts`), so **Row Level Security** decides access. No DB password ever goes to the browser or git.
- Schema changes: add a new file in `backend/db/migrations/` (never edit an applied one), with RLS, policies and GRANTs. Neon's default privileges give `authenticated` select/insert/update/delete on every new table, and the Data API exposes the tables directly, so a new table needs `revoke all ... from authenticated` before its GRANTs. It is applied before each backend deploy.
- The Data API also lets signed-in users call every function in `public` they may execute: a `security definer` function must only answer about the caller (`current_uid()`), as `is_matched` does since `009_privacy_fixes.sql`. That file also hides passes (I can read likes on me, not passes) and allows only embedded pictures in `profiles.photo` (`validPhoto` in `backend/src/routes.ts` checks the same): a web address would let its owner track everyone who sees the card.
- `owner` in `useApp` is the account the local data belongs to. `claim()` runs at login, before the sync, and clears the data of another account, because a session can expire without a logout. Data without an owner is kept only when the session was already open, or when the account has unsaved changes in the outbox (clearing it would drop them). `useApp.reset()` (and so `claim()`) never touches the outbox.
- Demo profiles d1–d20 live in both `frontend/src/data/seedProfiles.ts` and the database; a new one also needs a migration. d21–d24 exist only in offline mode (`swipes` has a foreign key to `profiles`).
- Frontend code: `src/lib/neon.ts` (auth client), `src/lib/api.ts` (backend calls), `src/store/cloud.ts` (row mapping, reads and writes), `src/store/outbox.ts` (unsaved writes, see "Failed saves"). With no `.env.local` the app runs offline without login.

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

## Accessibility

The app targets Israeli Standard IS 5568 part 1 (WCAG 2.0 AA, aiming for 2.1 AA), as Israeli accessibility law requires. The layer lives in `src/a11y/`:

- `useA11y.ts`: a separate Zustand store persisted under `shutafit-a11y` (not `shutafit-v1`) holding text size, high contrast, link/button highlighting, readable font and stop animations. `useApplyA11y()` applies them to `<html>` as a font size and the classes `a11y-contrast`, `a11y-links`, `a11y-font` and `a11y-no-motion`, which `src/index.css` styles. `useMotionOff()` combines the OS reduced-motion setting with "stop animations". `App.tsx` wraps everything in Framer Motion's `MotionConfig`.
- `A11yToolbar.tsx`: the floating accessibility button (top end corner, bottom end on Discover and the card preview) and its dialog.
- `useDialog.ts`: shared modal behavior: focus trap, Escape, and focus return. `MatchModal` uses it too.
- `RouteA11y.tsx`: the skip link, which is a button that focuses `<main id="main">` because the hash belongs to HashRouter. It also sets a localized `document.title` per route and moves focus to the screen's h1 on navigation.

Link/button highlighting draws a solid black frame and bold text, and turns text links black and underlined. Buttons with a colored fill keep their text color for contrast, and the frame turns white in high-contrast mode.

Text can be 200% (the largest size in the menu) on a 320px screen: let rows wrap (`flex-wrap`, `min-w-0`), and never pin bars that could fill the screen. Onboarding pins its header and buttons only while they take at most 60% of the height, and keeps a spacer so the floating buttons never cover the name. `e2e/tests/large-text.spec.ts` checks every sign-up step in both languages.

The legally required accessibility statement is `src/screens/AccessibilityStatement.tsx` at `/accessibility`. Its only contact detail is an email address (the team chose not to list a coordinator or phone number), and its update date must change when the statement changes. When adding UI, keep to these rules:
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

## Age limit

Ages are whole numbers from 18 to 99. `src/data/age.ts` (`MIN_AGE`, `MAX_AGE`, `isValidAge`) is the single source for the onboarding label, hint and check; use it anywhere else an age is entered. The backend refuses anything else (`validAge` in `backend/src/routes.ts`; the database itself allows 18–120). `RequireProfile` in `App.tsx` sends a saved profile with an invalid age back to onboarding, prefilled, with the error shown under the age field (linked to the field and, on that visit, to the step heading that takes focus).

## Roommate groups

- Built from my mutual matches. A real person is only `invited` and must accept; demo profiles join at once. At most 5 members, invited included. Only accepted members read or post in the group chat or invite (their own matches). A group with no real member left is deleted.
- The database enforces all of this (`backend/db/migrations/004_groups.sql`: RLS, column grants, triggers; `007_group_grants.sql` takes away the extra rights Neon grants by default); `backend/src/groups.ts` is the API. The backend's pre-deploy step applies both.
- Frontend: `src/store/useGroups.ts` (server state, not persisted, polled), `src/screens/Groups.tsx` and `GroupDetail.tsx`, `src/matching/group.ts` (pairwise scores, deal-breaker clashes, averaged house profile). Offline (no login configured) the screens only explain that groups need an account.

## End-to-end tests

`cd e2e && npm install && npm test`: the real frontend, backend and migrations against a throwaway local Postgres, with the login service stubbed (`frontend/e2e/neon.stub.ts`). Uses the installed Chrome. It never touches Neon. `e2e/server.ts` copies Neon's default privileges, so the tests also catch missing revokes.

## Gender and move-in month

- Columns `profiles.gender` ('f' / 'm') and `profiles.move_in` ('YYYY-MM') come from `012_profile_gender_move_in.sql`, both nullable (no month = Flexible). The API accepts null or a valid value (`validGender`, `validMoveIn`), and `toRow` always sends both, so clearing works. The migration must run before the new backend.
- A month that has passed counts as Flexible: `currentMoveIn` (`src/data/moveIn.ts`) is applied when a profile is loaded (database and localStorage) and saved. The database keeps the old value until the next save, and has no rule tying it to today.
- Login sync (`hydrate`, flag `detailsAware`): while the columns are absent the local values are kept. The first time a device sees them, the database value wins, else the local one is kept and uploaded through the outbox. After that the database wins, including empty.
- My Profile shows the move-in month but has no gender line; gender is seen and changed in "edit profile". Demo profiles take both from `seedProfiles.ts`; their database rows are empty.

## Real-user deck, matching and chat

- The deck (`buildDeck` in `src/store/useApp.ts`, pure logic in `src/store/deck.ts` with tests) merges the 20 demo profiles with real users (`profiles` rows with is_demo=false, not me), loaded into the store as `others`. Ids of real users are their auth user ids. `getProfile` looks in demo profiles first, then `others`.
- `src/store/sync.ts`: `refreshSocial()` (other users, who liked me, matches) runs on login, when Discover opens, every 15 s and on tab focus; `refreshChat()` polls incoming messages every 3 s while a real-user chat is open (no Realtime). Messages from matched real users are also pulled in the 15 s refresh.
- A like on a real user is a match when they already liked me (`likedMe`), or when the post-write DB check finds their like; the match is created in `matches` and the FIT screen shows (`pendingMatchId` also surfaces matches created from the other side). Demo users keep the simulated like-back and canned replies; real users never get canned replies.
- DB changes live in `backend/db/migrations/` (`000_roles.sql` lets the backend act as `authenticated`, `001_initial_schema.sql` is the base schema, `002_real_user_deck.sql` tightens the matches INSERT policy: a match with a real user needs their like on record, `003_demo_profiles.sql` seeds the demo rows, `006_questionnaire_answers.sql` makes `weekend` a list and updates saved answers to the current options, `008_profile_languages.sql` adds the spoken `languages` ids, `009_privacy_fixes.sql` closes the leaks described in "Database and login", `011_partner_habit.sql` adds `profiles.partner`, `012_profile_gender_move_in.sql` adds `gender` and `move_in`, `013_unmatch.sql` adds unmatching). The backend's pre-deploy step applies new files on each environment's branch.

## Unmatching

- Unmatching ends the match for both: neither can send private messages, the old chat is hidden from both (kept in the database, `messages.hidden_at`) and stays hidden if they match again, both likes are deleted so each can show up in the other's Discover, and a new match needs both to like again. Groups are not touched. There is no notification.
- Database (`013_unmatch.sql`): `unmatch(peer)` is the only way to end a match. It acts for the caller and only when a match exists, and records the time in `unmatches` (one row per pair). Signed-in users cannot update or delete `matches` or `messages`. `pair_lock` plus insert triggers on both tables stop a message or match that races an unmatch. API: `POST /api/unmatch/:id`; `/state` and `/social` return `unmatches` (`/social` also my swipes).
- Each swipe, match and message write carries `since`: the last unmatch with that person that the device knew of. The server ignores a write made before a later unmatch, so an offline device cannot restore a like or post into a new chat. No client clocks are compared with the server's.
- Frontend: the unmatch is an outbox write (`kind: 'unmatch'`, retried like the others, also on a 404 from an older backend); while it waits, refreshes cannot bring the match back. A waiting swipe or match is sent before it, so the database has a match to end; unsent messages are dropped. `unmatchApplied` (persisted) makes each new record apply once: match, chat, my swipe and their like are dropped, then whatever the same answer holds (a rematch) is taken. The old `unmatched` list (unmatches kept on one device) is sent once at the next login and emptied.
- Offline demo mode does the same locally, and restoring the sample profile does not bring an unmatched demo match back.

## Subagents

Project subagents live in `.claude/agents/`.

- `accessability` (`.claude/agents/accessability.md`): audits and fixes accessibility against WCAG 2.1 AA / IS 5568, with a focus on Hebrew RTL, screen-reader labels, keyboard and focus (including the swipe deck and `MatchModal`), contrast and reduced motion. It works under the Dev workflow (feature branches off `Dev`) and runs `npm run build` and `npm test` after changes.
- `PFP` (`.claude/agents/pfp.md`): owns the profile picture feature (see "Profile picture"). It works on feature branches off `Dev` and runs the builds and tests after changes.
- `questionnaire-changes` (`.claude/agents/questionnaire-changes.md`): reviews and clarifies the onboarding questionnaire (`src/data/questions.ts`, `src/screens/Onboarding.tsx`) on feature branches off `Dev`. Wording rule: every question is about the person answering (the habit questions ask what the person prefers or is comfortable with; see `docs/habit-question-wording.md`), and its options must answer it. Option order, count and meaning are fixed, because answers are stored as values (option *i* = value *i + 1*). The kosher/Shabbat deal-breaker labels say "only with someone who keeps kosher/Shabbat" because that is what `hardFilters.ts` checks.

## Workflow

`Dev` is the working branch: feature branches start from it and merge back into it. `master` is protected and is updated only by a pull request from `Dev`. Never push directly to `master` or `Dev` (and do not use the admin bypass).

Every new feature goes through these steps in order:

1. **New branch.** Build each feature on its own new branch, created from an up-to-date `origin/Dev`.
2. **End-to-end and regression tests.** Once the feature is built, test it end-to-end in the running app, and run regression tests to confirm existing flows still work, including `npm test` and `npm run build` in both `frontend/` and `backend/`.
3. **Security review.** Run Claude's built-in `security-review` skill (`/security-review`) on the branch's changes.
4. **Pull request.** Only after steps 1–3 have all passed, push the branch and open a pull request into `Dev` on GitHub. If a step fails, fix the problem and repeat the checks first.

Update this `CLAUDE.md` with every final push: before the last push of a branch (the one that goes up for review), make sure this file documents what the branch added or changed, and include that update in the same push.

Bug fixes go through one collecting branch: `fix/bug-fixes`, created from `origin/Dev`. Each bug gets its own sub-branch from it (e.g. `fix/age-range`), passes the same steps 2–3, and is merged into `fix/bug-fixes` by pull request. When all the bugs are done, merge the latest `Dev` into `fix/bug-fixes`, run every check again, and open one pull request from it into `Dev`.

## Failed saves

- Every write of the profile, a swipe, a match or a chat message goes through `src/store/outbox.ts` (the `push*` functions in `cloud.ts`; there is no other way to the backend for these). **New writes must too**: add a kind to `Write` and a case to `send` in `cloud.ts`, and make the backend route safe to repeat (a retry can arrive twice; `POST /messages` ignores a known id). Groups are the exception: they wait for the server and show their own errors.
- The outbox is one ordered list, sent one at a time, and an entry is removed only after success. It lives in memory and in localStorage under `shutafit-outbox`, together with the user id it belongs to (kept even when the list is empty, so `enter()` can tell that the local data is another account's and clear it; this works together with `owner` in `useApp`, see "Database and login"). Before every send the owner is compared with the logged-in user and with the token's `sub`. Tabs share the list; a tab reloads as soon as the list stops being its account's (sign-out or another login in another tab), so it never writes the old account's data back.
- `profile` is only a marker: the current `me` is read when it is sent. Saving again replaces the marker, also while a request is on its way. When the database accepts it, the spoken languages that were sent are no longer `languagesDirty`, also if that happens after a reload.
- `saveProfileChecked` (the last onboarding step) waits for the first attempt (`saveNow`) and rejects if the profile is still queued; the write is retried like any other. Onboarding shows its own error too, so a second failure is announced (the banner text does not change).
- Network errors, timeouts (20 s, `api.ts`) and 5xx/408/429: retried after 3 s, growing to 60 s, and on `online`, tab focus and the banner's button. 400/403/413: a swipe, match or message is dropped and the user is told; a profile stays and blocks the rest until it is saved again. 401 or no token: everything is kept until the user logs in again (`loginAgain` keeps the local data).
- `hydrate` never runs while changes are unsaved, or with a copy loaded before a newer change (`pull` in `useAuth.ts`); it runs once the outbox drains. Sign out asks first if changes remain (`signOut()` resolves false and My Profile shows a `ConfirmDialog`; `signOut(true)` discards them). Sign out and the demo reset (`resetLocal`) clear the outbox; `useApp.reset()` alone does not.
- `src/components/SaveStatus.tsx` is the banner, shown only after a failure. It sits in the page flow before `<main>` (sticky, `z-30`, in the row between the floating Home, accessibility and theme buttons), so it never covers a screen header. A sticky header must stick at `top-[var(--save-banner,0px)]` (`PageTitle`, onboarding), and a full-height screen must subtract `var(--save-banner)` (chat, Discover, card preview, `WithNav`, landing). Its texts are `saveStatus.*` in `src/i18n`. Its `role="status"` element is always mounted so each outage is announced once.
- Tests: `src/store/outbox.test.ts`, `src/store/owner.test.ts`, `e2e/tests/failed-saves.spec.ts` and `e2e/tests/security.spec.ts`.

## Profile picture

- `src/photo/PhotoPicker.tsx` is the one picker, used in Onboarding (updates the draft) and MyProfile (saves at once). Its dialog has four steps: `view` (large picture, replace, remove), `choose` (gallery or camera), `camera` and `crop`. Nothing is saved before the crop step is confirmed. The dialog is `z-[65]`: above the Home and theme buttons, below the accessibility dialog.
- `CameraStep.tsx` shows a live `getUserMedia` preview (needs HTTPS or localhost) and stops the stream whenever it unmounts. When the camera is missing, denied or busy it offers `<input capture="user">` and the gallery. The front camera preview is mirrored, the saved picture is not.
- `CropStep.tsx`: drag, pinch, wheel, zoom slider, arrow buttons, and the keyboard (arrows, +, -). The geometry is pure code in `cropMath.ts`, with tests. A photo that was just taken also gets "צילום מחדש": after the live camera it reopens the same camera (front/back), after the device's camera app it reopens that app and keeps the current photo if the person cancels. Gallery photos don't show it.
- `image.ts`: files up to 30MB are redrawn on a canvas of at most 2048px (upright per EXIF, metadata dropped). The result is a square JPEG data URL of up to 512px and about 160K characters in `Profile.photo`, saved through `saveProfile` to localStorage and `profiles.photo`. Photos are processed only in the browser.
- `Avatar` and `Hero` (`src/components/ui.tsx`) show a silhouette on the person's gradient when there is no photo.
- `src/store/safeStorage.ts` wraps localStorage for `useApp`: when it is full it drops the cached `others` and retries, and never throws. `saveProfile` returns false when the profile was stored nowhere (storage full and not logged in); the screens then restore the previous picture and say so.
- Overlays drawn over a photo need the `photo-overlay` class, or high contrast paints them solid black.

## Search, filters, theme, splash

- `src/components/SearchBar.tsx` + `FilterSheet.tsx` (pure logic and tests in `src/matching/searchFilters.ts`) filter the Discover deck (state in `src/store/useFilters.ts`) and the Matches list (its own local state, so Discover filters never hide a match). `Profile.gender` and `Profile.moveIn` are optional and saved to the database (see "Gender and move-in month"). A gender filter hides people who did not say; a move-in filter (a specific month or "soon") keeps Flexible people (no month). The area filter offers only the 8 cities of `AREAS`.
- Matches: sort, All / New / No chat yet tabs, `unmatch` in `useApp` (confirmed in `ConfirmUnmatch.tsx`, shared with Chat). Unmatching ends the match for both people (see "Unmatching").
- Dark mode (`shutafit-theme`, dark palette remapped in `src/index.css`) is the Appearance button in My Profile > Settings. `src/components/ThemeToggle.tsx` is the floating version, at the top of the main screens (login, onboarding, Discover, Matches, Chats, My Profile, card preview); `SaveStatus.tsx` leaves room for it.
- **Brand and splash** (`src/components/brand/`): `geometry.ts` holds the approved heart, house-cutout and liquid-track paths and the brand purple `#7845b5`; `Logo.tsx` has the reusable `HeartMark` and `Wordmark` (the i is a dotless ı and a small solid heart docks on its stem, measured from the rendered font); `BrandAnimation.tsx` is the loading animation (liquid circulating clockwise along the real curved track, masked to heart minus house) plus the completion sequence (the liquid stops where it is and the rest of the heart turns purple at once in 250 ms around the stationary house, then shrink and dock onto the i, then recede); `BrandSplash.tsx` mounts it once at the app root (never on ordinary navigation) and completes when the page, the brand font and the auth/session sync are ready (8 s safety cap). Reduced motion (OS setting or the accessibility menu) shows a static wordmark that only fades. `/dev/brand` is a development-only preview with manual loading/ready controls and a frame scrubber (not in the production bundle). Timings and the stream formula are tested in `brand.test.ts`.

## Localization

- `src/i18n/he.ts` is the source of truth for UI strings; `en.ts` must have the same keys (typed, checked by `i18n.test.ts`). Use `const { t, tp, lang, locale } = useT()`; placeholders are `{name}`, and `tp('base', n)` picks `baseOne` / `baseTwo` (Hebrew dual) / `baseOther`. The language is kept in `localStorage` key `shutafit-lang` (default `he`), `index.html` applies `<html lang dir>` before first paint, and it is changed on login, in onboarding and in My Profile > Settings.
- Option lists and habit texts are Hebrew in `src/data/questions.ts`; their English is in `src/i18n/labels.ts` (`optionLabel`, `localized`, `habitQuestion`, ...), and area names are in `src/data/areasEn.ts` (`areaLabel(id, lang)`). `edgeCases.test.ts` fails when an option, a habit text or an area has no English. Stored ids never change with the language. The matching engine returns deal-breaker reasons as Hebrew words; show them with `reasonLabels(lang, ...)`.
- **Direction rules** (checked by `direction.test.ts`): logical classes only (no `ml/mr/pl/pr`, `left/right`, `text-left/right`, `row-reverse`), DOM order is the visual order, directional icons flip with `ltr:`/`rtl:`. The one exception: swipe right = like and left = skip in both languages. User-written text is isolated with `<bdi>`; chat text uses `dir="auto"`.
- Money goes through `formatShekel`, months through `monthLabel` (always a four-digit year), relative days through `Intl` with the interface locale. The accessibility statement is Hebrew-only legal text and always renders right-to-left.

## Design and screens

- Design tokens (Stitch "Shutafit — Final UI"): the purple brand scale and the semantic colours `ok` (required), `no` (excluded), `life` (lifestyle), `fem`/`masc` are in `tailwind.config.js`, with the rules in `src/design/tokens.ts` (never colour alone). Reusable pieces: `design.tsx` (`Chip`, `SegmentedControl`), `icons.tsx` (wraps `lucide-react`), `ConfirmDialog.tsx`, `OptionsMenu.tsx`, `SortMenu.tsx`.
- The bottom nav has four tabs: My profile, Matches, Chats, Discover. Its Matches badge counts matches not seen yet (`seenMatches`, local to the device); the Chats badge counts group invitations, which are answered on `/groups`. Chats has Private and Group tabs. The main screens have a round sun/moon theme button that shares the setting with My Profile > Appearance.
- **Discover**: `SwipeCard.tsx` is the photo section, `DiscoverCardBody.tsx` the lower card with three tabs; only the photo area starts a swipe. Card data comes from `src/matching/cardData.ts`; its per-category percentages only explain the result, the score is always `matchScore`. The minimum-compatibility filter (`SearchFilters.minScore`, default 0 = everyone, Discover only) hides people below it. `DailyLimit.tsx` shows when the free swipes are used up; the swipe day is the UTC date.
- **Matches / Chats**: "New" means created less than 48 hours ago (`isNewMatch`). `Chats.tsx` lists conversations that have messages; there are no unread counters because no read state exists (`docs/chats-unread-status.md`).
- **Onboarding** has four steps (details; housing; own practices, conditions and lifestyle; the six living habits and optional hobbies) and also serves as "edit profile". The last step uses `saveProfileChecked`: local save, then it waits for the database, with a retry state; `StorageFullError` means nothing was saved and the picture is rolled back. **My Profile** is read-only with a pencil per section, and holds the optional Hobbies (18 choices, up to five, also checked by `backend/src/hobbies.ts`) and Personality sections, with a dismissible prompt after sign-up. Both use the same fields: `ProfileFields.tsx` (`HousingFields`, `PracticeFields`, `HabitFields`), `Personality.tsx`, `ConditionUI.tsx`, `LanguageMultiSelect.tsx`. `/me/card` previews the card others see.
- **Conditions**: smoking, pets, Shabbat, kosher and hosting are each required / excluded / neutral, mapped in `src/matching/conditions.ts` onto the hard-filter fields, plus the optional local-only `Profile.conditionPrefs` / `hostsPartners` / `lifestyle` (no DB columns; plan in `docs/conditions-persistence-plan.md`). **Only the states that map to a hard filter affect matching** (smoking or pets excluded, kosher or Shabbat required); the others are shown and can be filtered by, but never block. The own-practice questions (smoking, kosher, Shabbat, pets) must stay in step 3 of sign-up, because the hard filters compare them with other people's deal-breakers. Use `withPetAttitude` / `withPractice` / `tidyPets` so `petAttitude`, `okWithPet` and the deal-breakers never disagree. A new profile starts neutral, except that it does not accept a smoker.
- **Lifestyle chips**: only works from home, vegetarian, vegan and LGBTQ+ friendly (`LIFESTYLE_IDS`); the retired ones stay in stored data but are hidden.
- **Living habits** are shown with the shared `HabitScale` (value 1 at the start edge; you = circle, candidate = diamond).
- **Spoken languages** are ISO ids (`src/data/languages.ts`, up to 12) in `profiles.languages`. `languagesDirty` / `languagesAware` in `useApp` keep an unsaved local choice from being overwritten at login (`docs/integration-gaps.md`).
- **Offline demo mode** (no login configured): onboarding offers a sample profile (`demoProfile.ts`) with demo matches (`demoMatches.ts`); My Profile has restore and reset, which accounts never see.
- **Brand splash** (`src/components/brand/`): `BrandSplash.tsx` is mounted once at the app root and completes when the page, the font and the login sync are ready (8 s cap); reduced motion shows a static wordmark. `/dev/brand` and `/dev/short-questionnaire` are development-only previews.
- Open product questions and proposals (scoring, a shorter questionnaire, unread state) are in `docs/`; proposals there are not decisions.

- **Follow-up on Dev (`feat/followups-on-dev`)**: the score on Discover, Matches, Chat, the match screen and group pairs is `livingScore` (the five living habits only; it also orders the deck and feeds the 60 % filter); hobbies and personality never change it. `personalityCompat` exists but is hidden (`SHOW_PERSONALITY_SCORE`) until the minimum comparable answers is agreed. Sign-up asks the five habits plus optional hobbies (step 3 also asks own smoking, kosher, Shabbat and pets); hobbies (18 choices, up to five, validated by the server) and personality are optional sections in My Profile with a dismissible prompt; hobbies show under the bio on the full profile only. Chats has Private/Group tabs and the bottom bar has four pages. Migration `010_optional_social_energy.sql` makes social energy optional. Details: `docs/followup-notes.md`.
- **Habit wording and log out**: the five living-habit questions are preference/comfort based (`docs/habit-question-wording.md`); each scale shows its title once, then the question, the two endpoints and one description of the selected answer; the same strings feed sign-up, My Profile and the full-profile comparison. Values, direction, validation and scoring are unchanged. My Profile has Log out for real accounts and in the offline demo; both go to the landing page (`/welcome`), and the demo keeps its data on the device.
