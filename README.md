# Shutafit — MVP prototype

A roommate-matching web app, sized for mobile. The UI is Hebrew (right-to-left) by default, with an English option. People are matched by lifestyle before looking for an apartment.

`frontend/` is the React app, `backend/` is the API on top of Neon Postgres (login by Neon Auth), `e2e/` holds the end-to-end tests.

## Run
Needs Node 20 or later. Copy `backend/.env.example` to `backend/.env` and `frontend/.env.example` to `frontend/.env.local`, fill in the values, then in two terminals:
```
cd backend && npm install && npm run dev    # port 3001
```
```
cd frontend && npm install && npm run dev   # http://localhost:5173
```
Without `frontend/.env.local` the app runs as an offline demo: no login, data stays in the browser, and no backend is needed.

Database changes are in `backend/db/migrations/`; `npm run migrate` (in `backend/`) applies them.

## Test
```
npm test && npm run build      # in frontend/ and in backend/
cd e2e && npm install && npm test
```
The end-to-end tests use the installed Chrome and a throwaway local Postgres; they never touch Neon.

## What's in v1
- 4-step sign-up (also used to edit the profile): personal details and own practices (hobbies optional); housing; how you feel about shared-flat conditions; six everyday scenarios
- Deal-breakers: budget, area and "not for me" answers, checked in both directions, so clashing people never appear (`src/matching/hardFilters.ts`, `preferences.ts`)
- Match percentage: weighted similarity of the six living-habit answers, minus 5 points for each "prefer not" clash (`src/matching/score.ts`, `preferences.ts`). Hobbies and personality do not change it
- Shared points and gaps on cards, profiles and chat (`src/matching/insights.ts`)
- Swipe deck with search and filters, full profile, mutual match, chat
- Demo profiles alongside real users
- Freemium demo: 10 swipes a day, simulated Premium
- Roommate groups (up to 4): invitations by consent, and a group chat that opens only when every two accepted members are a mutual match with at least 60%
- Profile picture, dark mode, accessibility menu and statement

Paths starting with `src/` are inside `frontend/`. More detail is in `CLAUDE.md`.

Phase 2: scoring one candidate against a group's house profile.
