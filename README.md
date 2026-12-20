# Shutafit — MVP prototype

A roommate-matching web app (Hebrew, RTL, mobile-sized). `frontend/` is the React app, `backend/` is the API on top of Neon Postgres.

## Run
Copy `backend/.env.example` to `backend/.env` and `frontend/.env.example` to `frontend/.env.local`, then in two terminals:
```
cd backend && npm install && npm run dev
```
```
cd frontend && npm install && npm run dev   # http://localhost:5173
```
Without `frontend/.env.local` the app runs offline (localStorage only).

## What's in v1
- 4-step onboarding: profile, deal-breakers (layer 1), behavioral habit scenarios (layer 2), personality and vibe (layer 3)
- Hard filtering: clashing profiles never appear (`src/matching/hardFilters.ts`)
- Match score: 60% habits + 40% personality (`src/matching/score.ts`)
- Shared points and friction points on every card (`src/matching/insights.ts`)
- Swipe deck, full profile, mutual match, chat with conversation starters from the gaps
- Freemium demo: 10 swipes a day, simulated Premium

Phase 2: roommate groups and house profiles with group compatibility.
