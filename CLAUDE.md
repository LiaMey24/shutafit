# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Shutafit is a university MVP prototype of a roommate-matching app: people are matched by lifestyle compatibility *before* looking for an apartment. The repo has two folders: `frontend/` (React 18 + TypeScript + Vite + Tailwind 3 + Zustand + Framer Motion) and `backend/` (Node + Express + Postgres). Login is Neon Auth; data goes through the backend to Neon (see "Database and login"), `localStorage` stays as the local cache/fallback, and the demo "other users" are 20 hard-coded profiles (also in the DB with is_demo=true). Paths below that start with `src/` are inside `frontend/`. The UI is **Hebrew, right-to-left** by default (`<html dir="rtl" lang="he">`), with an English left-to-right option (see "Localization and design tokens"), sized for mobile (max width 430px).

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

A mutual match opens `src/components/MatchModal.tsx`: the "It's a FIT!" screen (lavender overlay) with both avatars and a heart badge, the match percentage (`matchScore`), up to two shared traits from `buildInsights`, and buttons to open the chat or keep discovering. It is shown from `Discover.tsx` and `CandidateDetail.tsx` when `swipe()` returns true. To test it without onboarding, seed a `me` profile into `localStorage` under `shutafit-v1`.


`src/components/HomeButton.tsx` is a global 🏠 button rendered once in `App.tsx`. It is pinned (`fixed`, `z-[60]`, above `MatchModal`) to the top-right of the 430px app column on every route except `/onboarding` and `/login`, and navigates to `/discover`. Screen headers reserve right padding (`ps-12`/`ps-16`) so they don't sit under it; keep that in mind when adding new screens or headers. `Discover.tsx` clears the match overlay when the location key changes, so tapping Home while on `/discover` dismisses it.
Routing uses `HashRouter` (`src/App.tsx`). Routes other than `/onboarding` and `/accessibility` are wrapped in `RequireProfile`, which redirects to onboarding when there is no `me`. Onboarding also serves as "edit profile" (it starts from the existing `me`).

## Database and login

- Neon project `round-king-23647417` (owned by Lia's account; the team's database). Branches `dev` (Railway `dev` environment and local work) and `production` (Railway `production` only). Auth = Neon Auth, email+password, enabled on both branches. Each new site origin must be added with `neonctl neon-auth domain add <url> --project-id round-king-23647417 --branch <branch>`. (PR #13 was first built against a separate project, `snowy-frost-45468642`; that one is not used by the team setup.)
- `public.schema_migrations` records which files of `backend/db/migrations/` are applied on each branch. 000–003 were already in effect on `round-king` before the runner existed, so they were registered there as applied (000's `grant authenticated to current_user` would fail there anyway: Neon's Data API created that role and already gave `neondb_owner` SET on it, without the ADMIN option needed to grant it again). The runner only applies newer files.
- The browser logs in with Neon Auth and sends the JWT to the backend (`backend/src/routes.ts`). The backend verifies it and runs every query as the `authenticated` role (`backend/src/db.ts`), so **Row Level Security** decides access. No DB password ever goes to the browser or git.
- Schema changes: add a new file in `backend/db/migrations/` (never edit an applied one), with RLS, policies and GRANTs. It is applied before each backend deploy.
- Demo profiles live in both `frontend/src/data/seedProfiles.ts` and the database; a new one also needs a migration.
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
- DB changes live in `backend/db/migrations/` (`000_roles.sql` lets the backend act as `authenticated`, `001_initial_schema.sql` is the base schema, `002_real_user_deck.sql` tightens the matches INSERT policy: a match with a real user needs their like on record, `003_demo_profiles.sql` seeds the demo rows). The backend's pre-deploy step applies new files on each environment's branch.

## Subagents

Project subagents live in `.claude/agents/`.

- `accessability` (`.claude/agents/accessability.md`): audits and fixes accessibility against WCAG 2.1 AA / IS 5568, with a focus on Hebrew RTL, screen-reader labels, keyboard and focus (including the swipe deck and `MatchModal`), contrast and reduced motion. It works under the Dev workflow (feature branches off `Dev`) and runs `npm run build` and `npm test` after changes.

## Workflow

`master` is protected. Never push directly to `master` (and do not use the admin bypass). Work on a feature branch, push that branch, and open a pull request into `master` for review and merge.

Update this `CLAUDE.md` with every final push: before the last push of a branch (the one that goes up for review), make sure this file documents what the branch added or changed, and include that update in the same push.

## Search, filters, theme, splash

- `src/components/SearchBar.tsx` + `FilterSheet.tsx` (state in `src/store/useFilters.ts`, pure logic and tests in `src/matching/searchFilters.ts`) filter the Discover deck and the Matches list. `Profile.gender` and `Profile.moveIn` are local-only optional fields (no DB column): they are kept across the login sync, and real users without them are hidden when a gender or move-in filter is active.
- Matches: sort, new/chatting chips, `unmatch` in `useApp`. The DB has no delete policy for matches, so unmatched ids are kept in `unmatched` (persisted) and filtered out of every refresh.
- `src/components/ThemeToggle.tsx` (end corner: top-left in Hebrew, top-right in English) toggles dark mode (`shutafit-theme`, dark palette remapped in `src/index.css`); the Home button is at the start corner (top-right in Hebrew). Screen headers reserve `ps-12`/`pe-12` for them.
- `SplashIcon.tsx` shows a decorative splash (aria-hidden) for about 1.8 s per page load.

## Localization and design tokens (branch `feat/mary-ui-languages`, phase 1)

- **i18n**: `src/i18n/he.ts` is the source of truth for UI strings; `en.ts` must have the same keys (typed, and checked by `i18n.test.ts`). Use `const { t, lang, locale } = useT()` and `t('nav.discover')`; placeholders are `{name}`. The language is stored in `localStorage` key `shutafit-lang` (plain `he`/`en`, default `he`) and `index.html` applies `<html lang dir>` before first paint; `useLang().setLang()` flips them live. Use logical classes (`ms-`/`start-`/`end-`, `rtl:`/`ltr:` variants) so layouts mirror. Phase 1 translates the shell only (navigation, Settings, onboarding chrome, profile screen chrome, route titles, Like/Skip labels); the rest of the screens and the option labels in `src/data/questions.ts` are still Hebrew-only.
- **Language switch**: `LanguageSwitch` (`src/components/design.tsx`) is in Settings on the profile screen and in the onboarding header.
- **Physical swipe directions never mirror**: swipe right = Like, swipe left = Skip in both languages. The Like/Skip buttons in `Discover.tsx` sit in a `dir="ltr"` row (Skip left, Like right) and the card stamps use physical `left`/`right`.
- **Design tokens** (Stitch "Shutafit — Final UI"): brand purple scale and the semantic colours `ok` (required ✓), `no` (excluded ✕), `life` (lifestyle ○), `fem`/`masc` (gender) are in `tailwind.config.js`; role mapping and rules (unselected = neutral gray, never purple for semantic chips, never colour alone) are in `src/design/tokens.ts`. Reusable pieces: `Chip`, `SegmentedControl`, `LanguageSwitch` (`src/components/design.tsx`), icons (`icons.tsx`). The Home button sits at the start corner and the theme toggle at the end corner.
- **Discover card (phase 2, Stitch screens 07–09)**: `SwipeCard.tsx` is the fixed upper section (photo, name/age, occupation, match ring, area/budget/move-in strip) and `DiscoverCardBody.tsx` is the lower card with three tabs (about me / conditions and lifestyle / match details; ARIA tablist, arrow keys, dots). Moving between tabs (tap, keys, or a sideways swipe in the lower card) never likes or skips: the lower card stops pointer-down so only the photo area starts the card drag. Card data comes from `src/matching/cardData.ts` (`cardConditions` from the profile's deal-breakers, `cardTraits` from the habit scales, `categoryScores` for the per-category percentages; they only explain the result, the overall score is still `matchScore`). English labels for the option lists and habit levels live in `src/i18n/labels.ts`; `buildInsights(me, other, lang)` takes an optional language (default Hebrew). `Profile.languages` (optional, local-only) feeds the "languages" chips; nothing sets it yet.
- **Filters, match and limit screens (phase 2)**: `FilterSheet.tsx` follows Stitch screen 12: budget/age range sliders, gender (♀ / ♂ / no preference), searchable multi-select areas (checkbox = include, ✕ button = exclude), move-in as three modes (next month / specific month / flexible, stored as the same month window in `SearchFilters.moveIn`, see `moveInMode`), conditions as two chip sections (required / not for me, a condition is disabled on one side while chosen on the other), and lifestyle chips (now five conditions, eight chips and a spoken-languages section, see "Conditions and lifestyle" below). `DailyLimit.tsx` is the Discover state when the free swipes are used up. Not in the data, so not built: the "how many roommates" and "number of rooms" filters, free-text Israeli localities (only the 8 `AREAS`), and the conversation starter on the match screen (the spec excludes auto-generated ice-breakers). The swipe counter's day is the UTC date (`today()` in `useApp.ts`), so it renews at 02:00/03:00 Israel time, not midnight; the limit screen therefore says "tomorrow".
- **Matches, Chats, Chat (phase 2, Stitch screens 15–17)**: the bottom nav has four tabs (Discover, Matches, Chats, My profile). `Matches.tsx` keeps search, filters, new/chatting chips, sorting and unmatch, and shows each match as a card (photo, name/age, match %, area, budget, chat button, `OptionsMenu` with full profile / unmatch). `Chats.tsx` (`/chats`) lists conversations that have messages, newest first (`matching/chatList.ts`). `Chat.tsx` is restyled (incoming bubbles on the start side, outgoing purple on the end side, options menu, "points to align" banner kept); `ConfirmUnmatch.tsx` is shared by Matches and Chat. Not built, because the data does not exist: groups / Three-way FIT / create group / group chat, unread counts, read ticks, sender names (see `docs/integration-gaps.md`). The demo auto-replies in `useApp.ts` (`randomReply`) are still Hebrew-only.
- **Onboarding, My Profile and spoken languages (phase 2)**: `Onboarding.tsx` is the four-step Stitch flow (every question of the original questionnaire is kept) and also serves as "edit profile"; the last step uses `saveProfileChecked` (local save, then wait for the database, with loading and retry states). `MyProfile.tsx` follows the Stitch screen; `/me/card` previews the card others see (`ProfileCardHead` + `DiscoverCardBody` without a viewer). Spoken languages are stable ids (`src/data/languages.ts`, labels `languages.<id>`), edited with `LanguagePicker`, shown on the cards, and kept across refresh, editing and login sync; the DB column and API validation are in `backend/db/migrations/004_profile_languages.sql` and `backend/src/routes.ts` (the migration is NOT applied by the branch; deploy order in `docs/integration-gaps.md`). The Login screen is translated and has a language switch. Spoken-languages login sync is described in `docs/integration-gaps.md` (`languagesDirty` / `languagesAware` in `useApp.ts`). `i18n` has plural forms: `tp('base', n)` picks `baseOne` / `baseTwo` (Hebrew dual) / `baseOther`.
- **Conditions and lifestyle**: five conditions (smoking, pets, Shabbat, kosher, hosting) × required / excluded / neutral, plus eight lifestyle chips, are mapped in `src/matching/conditions.ts` onto the existing hard-filter fields (still what `hardFilters.ts` reads) and the optional local-only `Profile.conditionPrefs` / `hostsPartners` / `lifestyle`. `ConditionUI.tsx` is the shared presentation (onboarding, My Profile, cards, filters). Onboarding step 3 shows only the green, red and yellow chip sections; the own-practice questions (`smokes`, `hasPet`, `keepsKosher`, `keepsShabbat`, `hostsPartners`) are no longer asked (they keep their defaults for new users, see `docs/michelle-handover.md` section 10). Only some states are enforced by matching; see `docs/integration-gaps.md` and the unapplied proposal `docs/proposed-migrations/005_profile_conditions_lifestyle.sql`.
- **Demo mode (offline, no sign-in)**: onboarding offers a one-click sample profile (`src/data/demoProfile.ts`, `loadDemoProfile` in `useApp`, a no-op when login is configured). My Profile edits languages, conditions and lifestyle in place (saved immediately), "Restore demo profile" resets to the sample and "Reset demo data" clears everything; both confirm with the in-page `ConfirmDialog` (native `confirm()` is blocked in some browsers and silently answers cancel). Handover for the matching owner: `docs/michelle-handover.md`.
- Not built yet: notification settings, groups, unread counts (see `docs/integration-gaps.md`).
