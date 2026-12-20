# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Shutafit is a university MVP prototype of a roommate-matching app: people are matched by lifestyle compatibility *before* looking for an apartment. The repo has two folders: `frontend/` (React 18 + TypeScript + Vite + Tailwind 3 + Zustand + Framer Motion) and `backend/` (Node + Express + Postgres). Login is Neon Auth; data goes through the backend to Neon (see "Database and login"), `localStorage` stays as the local cache/fallback, and the demo "other users" are 20 hard-coded profiles (also in the DB with is_demo=true). Paths below that start with `src/` are inside `frontend/`. The UI is **Hebrew, right-to-left** (`<html dir="rtl" lang="he">`), sized for mobile (max width 430px).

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

- Neon project `shutafit` (`snowy-frost-45468642`), branches `production` and `dev`. Auth = Neon Auth, email+password. Each new site origin must be added with `neon neon-auth domain add`.
- The browser logs in with Neon Auth and sends the JWT to the backend (`backend/src/routes.ts`). The backend verifies it and runs every query as the `authenticated` role (`backend/src/db.ts`), so **Row Level Security** decides access. No DB password ever goes to the browser or git.
- Schema changes: add a new file in `backend/db/migrations/` (never edit an applied one), with RLS, policies and GRANTs. It is applied before each backend deploy.
- Demo profiles live in both `frontend/src/data/seedProfiles.ts` and the database; a new one also needs a migration.
- Frontend code: `src/lib/neon.ts` (auth client), `src/lib/api.ts` (backend calls), `src/store/cloud.ts` (row mapping, ordered writes). With no `.env.local` the app runs offline without login.

## Deployment

Railway project `shutafit`: environments `production` (git `master`) and `dev` (git `Dev`), each with services `frontend` and `backend` (root directories `/frontend`, `/backend`; build and start settings are saved in Railway). Automatic deploys need the Railway GitHub App installed by the repo owner. Manual deploy from the repo root: `railway up . --path-as-root --service backend --environment dev`.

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

Roommate groups are built (see "Roommate groups"). Still phase 2: scoring a single candidate against a group's house profile, for existing apartments. Per the spec, auto-generated ice-breaker sentences, advanced pet profiles, and verification are out of scope.

UI text is Hebrew, using slash forms for gender (`מחפש/ת`). Keep new strings consistent with that.

## Roommate groups

- Built from my mutual matches. A real person is only `invited` and must accept; demo profiles join at once. At most 5 members, invited included. Only accepted members read or post in the group chat or invite (their own matches). A group with no real member left is deleted.
- The database enforces all of this (`backend/db/migrations/004_groups.sql`: RLS, column grants, triggers); `backend/src/groups.ts` is the API. Apply migration 004 to a Neon branch before deploying this backend to it.
- Frontend: `src/store/useGroups.ts` (server state, not persisted, polled), `src/screens/Groups.tsx` and `GroupDetail.tsx`, `src/matching/group.ts` (pairwise scores, deal-breaker clashes, averaged house profile).

## End-to-end tests

`cd e2e && npm install && npm test`: the real frontend, backend and migrations against a throwaway local Postgres, with the login service stubbed (`frontend/e2e/neon.stub.ts`). Uses the installed Chrome. It never touches Neon.

## Real-user deck, matching and chat

- The deck (`buildDeck` in `src/store/useApp.ts`, pure logic in `src/store/deck.ts` with tests) merges the 20 demo profiles with real users (`profiles` rows with is_demo=false, not me), loaded into the store as `others`. Ids of real users are their auth user ids. `getProfile` looks in demo profiles first, then `others`.
- `src/store/sync.ts`: `refreshSocial()` (other users, who liked me, matches) runs on login, when Discover opens, every 15 s and on tab focus; `refreshChat()` polls incoming messages every 3 s while a real-user chat is open (no Realtime). Messages from matched real users are also pulled in the 15 s refresh.
- A like on a real user is a match when they already liked me (`likedMe`), or when the post-write DB check finds their like; the match is created in `matches` and the MATCH! screen shows (`pendingMatchId` also surfaces matches created from the other side). Demo users keep the simulated like-back and canned replies; real users never get canned replies.
- DB changes live in `db/migrations/` (`001_initial_schema.sql` documents the existing schema, `002_real_user_deck.sql` tightens the matches INSERT policy: a match with a real user needs their like on record). Apply on Neon branch `dev` only.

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
