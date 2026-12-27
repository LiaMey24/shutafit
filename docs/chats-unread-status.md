# Chats: unread messages are not supported yet (backend work needed)

> Note (27 Dec 2026): written on `feat/mary-ui-languages`. When the branch was merged into `Dev`, some of it changed: the languages migration is `008_profile_languages.sql`, and the questionnaire wording, the own-practice questions, the personality display, the 0% default minimum and the filters on Matches stayed as in `Dev`. Groups are built. `CLAUDE.md` describes the current state.

Reported separately. **Nothing here is applied.** The Chats list deliberately shows **no** bold previews and no
unread counters, and nothing simulates them for real users.

## Audit

- `Message` is `{ id, from, text, ts }`: no read flag, no read time.
- No local read marker exists (the store keeps no "last opened" time per conversation).
- The database `messages` table has no read column, and RLS only lets the sender and recipient read rows; there is no
  update policy that would let the recipient mark a message as read.
- `refreshChat` / `refreshSocial` pull messages but cannot tell new from read.

## What a reliable implementation needs

1. A per-conversation read marker for the *reader*: either `messages.read_at` (nullable, set by the recipient) or a table
   `conversation_read(profile_id, other_profile_id, last_read_at)`. The second is cheaper (one write per open) and keeps
   `messages` immutable.
2. RLS: the recipient may set only their own marker; the sender never writes it.
3. API: include unread counts (or `last_read_at`) in the conversations/matches response, and an idempotent
   `POST /api/chats/:id/read` called when a conversation is open and visible.
4. Frontend: replace nothing locally; read the marker in `cloud.ts`/`sync.ts`, then show a bold preview and a small
   brand-purple counter on the Chats list, and optionally a separate unread counter on the Chats tab.
5. Demo/offline mode: a local marker is fine there (the demo users are simulated), but it must not be used for real
   accounts.

Decision for the team (Lia: migrations and deploys; Michelle: backend/API contract): marker in `messages` or a separate
table, and whether the same migration should also carry the matches "seen" marker (`docs/matches-seen-status.md`).
