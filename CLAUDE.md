# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Shutafit is a university MVP prototype of a roommate-matching app: people are matched by lifestyle compatibility *before* looking for an apartment. The repo has two folders, each its own npm package and its own Railway service:

- `frontend/`: the web app (React 18 + TypeScript + Vite + Tailwind 3 + Zustand + Framer Motion). All `src/...` paths below are under `frontend/`.
- `backend/`: a thin Node/Express API (`/api/health`, `/api/db`) holding the server-side `DATABASE_URL`. The frontend does **not** go through it; it still talks to Neon directly. See "Deployment (Railway)".
- `db/migrations/`: shared SQL, applied with the Neon CLI + `backend/scripts/migrate.mjs`.

Login and data go to a shared Neon project (Neon Auth + Postgres via the Neon Data API, see "Database and login"); `localStorage` stays as the local cache/fallback, and the "other users" are 20 hard-coded demo profiles (also present in the DB with is_demo=true). The UI is **Hebrew, right-to-left** (`<html dir="rtl" lang="he">`), sized for mobile (max width 430px).

## Commands

Frontend (run inside `frontend/`):

```bash
npm run dev                                  # dev server on http://localhost:5173
npm run build                                # tsc -b type-check, then vite build
npm test                                     # vitest run (all tests)
npx vitest run src/matching/matching.test.ts # one file
npx vitest run -t "gives 100"                # tests whose name matches
npm start                                    # serve dist/ on $PORT (what Railway runs)
```

Backend (run inside `backend/`):

```bash
npm run dev     # node --watch, reads backend/.env.local (copy from .env.example)
npm test        # node --test
npm start       # what Railway runs
```

There is no linter. `npm run build` is the type check (strict mode, `noUnusedLocals`/`noUnusedParameters` on).

Node.js was installed via winget during setup. Shells started before that install may not have it on PATH. If `node` isn't found, refresh PATH first: `$env:Path = [Environment]::GetEnvironmentVariable('Path','Machine') + ';' + [Environment]::GetEnvironmentVariable('Path','User')`. `.claude/launch.json` points at `C:\Program Files\nodejs\npm.cmd` for the same reason.

## Architecture

The product spec's "3-layer questionnaire" drives the whole data model and matching engine:

- **Layer 1, hard filters** (`Profile.filters`): budget, areas, smoking, pets, kosher, Shabbat. `src/matching/hardFilters.ts` applies them **symmetrically**: each side's deal-breakers are checked against the other. A clash means the profiles never see each other. Kosher/Shabbat only block when the user marks them as a deal-breaker.
- **Layer 2, living habits** (`Profile.habits`): five 1–5 scales.
- **Layer 3, personality** (`Profile.personality`): social battery (1–5), weekend style, and tag lists (hobbies, shows, music).

`src/matching/score.ts` computes the 0–100 score: 60% weighted habit similarity (`1 - |a-b|/4`) and 40% personality (Jaccard overlap on tags, neutral 0.5 when a list is empty). The weights are exported constants. `src/matching/insights.ts` produces "shared" strings and "gap" items (a habit difference of ≥ 2 points). These appear on the swipe card, the profile detail page and the chat header.

`src/data/questions.ts` is the single source for every option list and Hebrew label. Each scale question has two label arrays: `options` (the long behavioral scenario answers shown in onboarding) and `levels` (short labels used on cards and in gap text). The option at index *i* is value *i + 1*. Adding a habit means updating the `Habits` type, `HABIT_QUESTIONS`, `HABIT_WEIGHTS` (keep the sum at 1), and the seed profiles.

`src/data/seedProfiles.ts` builds demo users with the compact helper `p(...)`. Habits are a 5-digit string, and deal-breakers are a flags string (`S/s` smoking, `P/p` pets, `k/K` kosher, `b/B` Shabbat, where the uppercase letter of kosher/Shabbat means deal-breaker). See the comment at the top of that file.

`src/store/useApp.ts` is the one Zustand store, persisted under the localStorage key `shutafit-v1` (change the key if the state shape changes incompatibly). It also exports `buildDeck` (hard filter → remove already-swiped → sort by score) and the demo behavior: seed users "like back" with a probability tied to the match score, and the chat sends a canned reply after a delay. Zustand v5 is in use: selectors must not return a new object or array on every call, or rendering loops. Select primitives separately.

A mutual match opens `src/components/MatchModal.tsx`: a full-screen pastel mint overlay (Tailwind `mint-200` background, `mint-700` text) with a large "MATCH!" headline, both avatars, and buttons to open the chat or keep browsing. It is shown from `Discover.tsx` and `CandidateDetail.tsx` when `swipe()` returns true. To test it without onboarding, seed a `me` profile into `localStorage` under `shutafit-v1`.


`src/components/HomeButton.tsx` is a global 🏠 button rendered once in `App.tsx`. It is pinned (`fixed`, `z-[60]`, above `MatchModal`) to the top-right of the 430px app column on every route except `/onboarding` and `/login`, and navigates to `/discover`. Screen headers reserve right padding (`ps-12`/`ps-16`) so they don't sit under it; keep that in mind when adding new screens or headers. `Discover.tsx` clears the match overlay when the location key changes, so tapping Home while on `/discover` dismisses it.
Routing uses `HashRouter` (`src/App.tsx`). Routes other than `/onboarding` and `/accessibility` are wrapped in `RequireProfile`, which redirects to onboarding when there is no `me`. Onboarding also serves as "edit profile" (it starts from the existing `me`).

## Database and login

- Neon project `round-king-23647417`, two branches: `dev` (development, the Railway `dev` environment, local work) and `production` (the Railway `production` environment only). Both have Neon Auth, the Data API and migrations 001–004. Do development and schema experiments on `dev`; change `production` only by applying a migration that is already proven on `dev`. Auth = Neon Auth (managed Better Auth), email+password; passwords are never handled by us. The browser talks to Postgres through the Neon Data API with the user's JWT; **access control is Row Level Security**: every public table has RLS and policies. No DB password or connection string ever goes in the browser or git.
- Tables (public): `app_users` (id = auth user id, email, display_name, created_at, last_login_at; the login identification table, upserted from the app on each login because triggers on `neon_auth` are not permitted), `profiles` (id = owner_user_id = auth user id for real users; demo rows have is_demo=true), `swipes`, `matches` (profile_a < profile_b), `messages`. Policies use `public.current_uid()` (reads the JWT `sub` claim), not `auth.user_id()` (the `authenticated` role cannot use schema `auth` here).
- Code: `src/lib/neon.ts` (client), `src/auth/useAuth.ts` (session store: login, sign-up, logout, post-login sync), `src/screens/Login.tsx` (`/login`), `src/store/cloud.ts` (profile/swipe/match/message mapping; writes are queued in order). `useApp` still renders from local state and writes through to the DB; it is hydrated from the DB on login and reset on logout. All routes except `/login` and `/accessibility` need login (`RequireAuth`); with no env vars the app runs offline without login.
- Setup for teammates: get invited to the Neon org, copy `frontend/.env.example` to `frontend/.env.local` (untracked) and fill `VITE_NEON_AUTH_URL` and `VITE_NEON_DATA_API_URL` from the Neon console or `neonctl neon-auth enable` / `neonctl data-api get --branch dev` (dev branch), then `npm run dev` in `frontend/`. For a new table: write a migration (DDL, enable RLS, policies, GRANT to `authenticated`), apply it to dev, then to production, and run `neonctl data-api refresh-schema` on that branch.

## Deployment (Railway)

Railway project `shutafit` (created with the Railway CLI, `railway login` needed once per machine). Two environments, each with a `frontend` and a `backend` service from GitHub repo `LiaMey24/shutafit`:

| Environment | Git branch | Neon branch | Frontend | Backend |
|---|---|---|---|---|
| `production` | `master` | `production` | https://frontend-production-53a92850.up.railway.app | https://backend-production-e7d0f142.up.railway.app |
| `dev` | `Dev` | `dev` | https://frontend-dev-6499af8e.up.railway.app | https://backend-dev-202504b5.up.railway.app |

- A push to `master` / `Dev` redeploys that environment. Watch paths (`/frontend/**`, `/backend/**`) mean only the service whose folder changed rebuilds.
- Service settings (root directory `/frontend` or `/backend`, build/start command, health check `/` or `/api/health`) are set on the Railway service, not in files: Railway rejects `railway.json` now ("Config as Code is deprecated"). The CLI's `environment edit --service-config` did not apply them, so they were set with `railway api` (`serviceInstanceUpdate`); the per-environment branch is set with `deploymentTriggerUpdate`.
- Variables: frontend `VITE_NEON_AUTH_URL`, `VITE_NEON_DATA_API_URL` (read at build time, so change them and redeploy); backend `DATABASE_URL` (pooled Neon URL, piped from `neonctl cs <branch> --pooled` into `railway variable set DATABASE_URL --stdin`, never printed), `APP_ENV`, `FRONTEND_ORIGIN` (CORS, comma-separated).
- Each frontend domain is a Neon Auth trusted domain on its branch (`neonctl neon-auth domain add <url> --branch <branch>`). A new or custom domain must be added there too, or login fails.
- To try a branch on `dev` without merging: `railway up -s <service> -e dev --ci` from the repo root (uploads the working tree; the next push to `Dev` replaces it).

## Accessibility

The app targets Israeli Standard IS 5568 part 1 (WCAG 2.0 AA, aiming for 2.1 AA), as Israeli accessibility law requires. The layer lives in `src/a11y/`:

- `useA11y.ts`: a separate Zustand store persisted under `shutafit-a11y` (not `shutafit-v1`) holding text size, high contrast, link/button highlighting, readable font and stop animations. `useApplyA11y()` applies them to `<html>` as a font size and the classes `a11y-contrast`, `a11y-links`, `a11y-font` and `a11y-no-motion`, which `src/index.css` styles. `useMotionOff()` combines the OS reduced-motion setting with "stop animations". `App.tsx` wraps everything in Framer Motion's `MotionConfig`.
- `A11yToolbar.tsx`: the floating "תפריט נגישות" button and its dialog.
- `useDialog.ts`: shared modal behavior: focus trap, Escape, and focus return. `MatchModal` uses it too.
- `RouteA11y.tsx`: the skip link, which is a button that focuses `<main id="main">` because the hash belongs to HashRouter. It also sets a Hebrew `document.title` per route and moves focus to the screen's h1 on navigation.

Link/button highlighting draws a solid black frame and bold text, and turns text links black and underlined. Buttons with a colored fill keep their text color for contrast, and the frame turns white in high-contrast mode.

The legally required accessibility statement is `src/screens/AccessibilityStatement.tsx` at `/accessibility`. Its contact details are `[להשלמה]` placeholders the team must fill in, and its update date must change when the statement changes. When adding UI, keep to these rules:
- real buttons and links, with Hebrew `aria-label`s on icon-only controls
- alt text on images
- radiogroup semantics for option pickers
- `aria-live` for dynamic messages
- logical RTL classes (`ms-`/`me-`/`start-`/`end-`)
- 4.5:1 text contrast

## Scope

Done (phase 1): onboarding, hard filters, score, shared/friction insights, swipe deck, profile detail, mutual match (full-screen mint "MATCH!" screen), chat, a global Home button, and the simulated freemium limit of 10 swipes a day.

Phase 2, planned and not built: roommate groups and a "house profile" (group compatibility = pairwise scores of all members; a house profile = members' habits averaged, so a candidate gets one score against it). Per the spec, auto-generated ice-breaker sentences, advanced pet profiles, and verification are out of scope.

UI text is Hebrew, using slash forms for gender (`מחפש/ת`). Keep new strings consistent with that.

## Real-user deck, matching and chat

- The deck (`buildDeck` in `src/store/useApp.ts`, pure logic in `src/store/deck.ts` with tests) merges the 20 demo profiles with real users (`profiles` rows with is_demo=false, not me), loaded into the store as `others`. Ids of real users are their auth user ids. `getProfile` looks in demo profiles first, then `others`.
- `src/store/sync.ts`: `refreshSocial()` (other users, who liked me, matches) runs on login, when Discover opens, every 15 s and on tab focus; `refreshChat()` polls incoming messages every 3 s while a real-user chat is open (no Realtime). Messages from matched real users are also pulled in the 15 s refresh.
- A like on a real user is a match when they already liked me (`likedMe`), or when the post-write DB check finds their like; the match is created in `matches` and the MATCH! screen shows (`pendingMatchId` also surfaces matches created from the other side). Demo users keep the simulated like-back and canned replies; real users never get canned replies.
- DB changes live in `db/migrations/` (`001_initial_schema.sql` documents the existing schema, `002_real_user_deck.sql` tightens the matches INSERT policy: a match with a real user needs their like on record), `003_seed_demo_profiles.sql` (the 20 demo rows, exported from dev by `backend/scripts/export-demo.mjs`), `004_role_grants.sql` (schema/function grants for `authenticated`). Apply with the Neon CLI and the runner, never pasting the URL anywhere: `$env:DATABASE_URL = (neonctl cs <branch> --project-id round-king-23647417 | Select-String '^postgres').Line; node backend/scripts/migrate.mjs db/migrations/00X_....sql; Remove-Item Env:DATABASE_URL`.

## Subagents

Project subagents live in `.claude/agents/`.

- `accessability` (`.claude/agents/accessability.md`): audits and fixes accessibility against WCAG 2.1 AA / IS 5568, with a focus on Hebrew RTL, screen-reader labels, keyboard and focus (including the swipe deck and `MatchModal`), contrast and reduced motion. It works under the Dev workflow (feature branches off `Dev`) and runs `npm run build` and `npm test` after changes.

## Workflow

`master` is protected. Never push directly to `master` (and do not use the admin bypass). Work on a feature branch, push that branch, and open a pull request into `master` for review and merge.

Update this `CLAUDE.md` with every final push: before the last push of a branch (the one that goes up for review), make sure this file documents what the branch added or changed, and include that update in the same push.

## Search, filters, theme, splash

- `src/components/SearchBar.tsx` + `FilterSheet.tsx` (state in `src/store/useFilters.ts`, pure logic and tests in `src/matching/searchFilters.ts`) filter the Discover deck and the Matches list. `Profile.gender` and `Profile.moveIn` are local-only optional fields (no DB column): they are kept across the login sync, and real users without them are hidden when a gender or move-in filter is active.
- Matches: sort, new/chatting chips, `unmatch` in `useApp`. The DB has no delete policy for matches, so unmatched ids are kept in `unmatched` (persisted) and filtered out of every refresh.
- `src/components/ThemeToggle.tsx` (top-left) toggles dark mode (`shutafit-theme`, dark palette remapped in `src/index.css`); the Home button is top-right. Screen headers reserve `ps-12`/`pe-12` for them.
- `SplashIcon.tsx` shows a decorative splash (aria-hidden) for about 1.8 s per page load.
