# Matches: "seen" status needs backend support to work across devices

> Note (27 Dec 2026): written on `feat/mary-ui-languages`. When the branch was merged into `Dev`, some of it changed: the languages migration is `008_profile_languages.sql`, and the questionnaire wording, the own-practice questions, the personality display, the 0% default minimum and the filters on Matches stayed as in `Dev`. Groups are built. `CLAUDE.md` describes the current state.

Reported separately, as requested. **Nothing here is applied** (no migration, no backend change).

## What exists now (local to this device only)

The bottom-nav Matches counter shows **unseen matches**: matches whose id is not in `seenMatches` (persisted in
`localStorage` with the rest of `shutafit-v1`). Opening the Matches screen adds every current match to `seenMatches`
(`markMatchesSeen` in `useApp.ts`). It is independent of:

- the 48-hour **New** label (`isNewMatch`, from `Match.createdAt`),
- unread chat messages (not counted anywhere yet, see `docs/integration-gaps.md`).

Because the list is stored in the browser, a match seen on one device still counts as unseen on another, and clearing
browser storage makes every match unseen again. After this change ships, existing users see their current matches as
unseen once, until they open Matches.

## What cross-device support needs (not implemented)

1. A per-participant `seen_at` for each match. The `matches` table has one row per pair (`profile_a`, `profile_b`), so
   either two nullable columns `seen_by_a_at` / `seen_by_b_at`, or a small table `match_seen(match_id, profile_id, seen_at)`.
2. RLS: a participant may read and update only their own seen marker (policy on `current_uid()`).
3. API: include the marker in the matches response and a `POST /api/matches/seen` that stamps the caller's
   unseen matches (idempotent). Note that `matches` has no UPDATE/DELETE policy, and `013_unmatch.sql` revokes both rights (a match ends only through `unmatch()`), so a seen column there needs a narrow column grant.
4. Frontend: replace the local `seenMatches` with the database value in `cloud.ts` / `applySocial`, keeping the
   local list as an offline fallback.
5. Unread **messages** would need the same kind of per-participant read marker on `messages` (or a `last_read_at` per
   conversation); that is a separate decision and counter.

Decision for the team (Lia owns migrations and deploys; Michelle owns matching): whether the seen marker belongs in
`matches` or a separate table, and whether unread messages should be done in the same migration.
