import { Router } from 'express';
import type { Query, User } from './db.js';
import { groups } from './groups.js';
import { BadRequest, handle, text } from './http.js';
import { hobbyIds } from './hobbies.js';

/** Profile columns a user may write. id / owner / is_demo always come from the token. */
export const PROFILE_COLUMNS = [
  'name', 'age', 'occupation', 'bio', 'photo', 'max_budget', 'areas', 'smokes', 'ok_with_smoker', 'has_pet',
  'ok_with_pet', 'pet_attitude', 'pet_types', 'pet_details', 'keeps_kosher', 'kosher_is_deal_breaker', 'keeps_shabbat', 'shabbat_is_deal_breaker',
  'cleanliness', 'sleep', 'presence', 'guests', 'partner', 'noise', 'social_battery', 'weekend', 'hobbies', 'shows', 'music',
  'languages', 'gender', 'move_in',
] as const;

/** Spoken languages are stored as lowercase ISO 639 codes ("he", "en", ...), at most 12. */
const LANGUAGE_ID = /^[a-z]{2,3}$/;
export function languageIds(value: unknown): string[] {
  if (!Array.isArray(value) || value.length > 12 || value.some((v) => typeof v !== 'string' || !LANGUAGE_ID.test(v))) throw new BadRequest('invalid languages');
  return [...new Set(value as string[])];
}

/** Ages are whole numbers from 18 to 99, as in the questionnaire (frontend/src/data/age.ts). */
export function validAge(value: unknown): number {
  if (!Number.isInteger(value) || (value as number) < 18 || (value as number) > 99) throw new BadRequest('invalid age');
  return value as number;
}

/** Gender is optional; null clears it. */
export function validGender(value: unknown): 'f' | 'm' | null {
  if (value !== null && value !== 'f' && value !== 'm') throw new BadRequest('invalid gender');
  return value;
}

/** The desired move-in month, "YYYY-MM"; null means flexible. Past months are accepted (the frontend reads them as flexible). */
const MONTH = /^[0-9]{4}-(0[1-9]|1[0-2])$/;
export function validMoveIn(value: unknown): string | null {
  if (value !== null && (typeof value !== 'string' || !MONTH.test(value))) throw new BadRequest('invalid move-in month');
  return value as string | null;
}

/** A photo is stored in the profile itself. A web address would let its owner track everyone who sees the card. */
const EMBEDDED_PHOTO = /^data:image\/(jpeg|png|webp);base64,/;
export function validPhoto(value: unknown): string | null {
  if (value !== null && (typeof value !== 'string' || !EMBEDDED_PHOTO.test(value))) throw new BadRequest('invalid photo');
  return value as string | null;
}

export const api = Router();
api.use('/groups', groups);

/** Identification row: created on first login, last_login_at refreshed on each login. */
api.put('/me', handle(async (q, user, req) => {
  const name = typeof req.body?.name === 'string' ? req.body.name.slice(0, 100) : '';
  await q(
    `insert into app_users (id, email, display_name, last_login_at) values ($1, $2, $3, now())
     on conflict (id) do update set email = excluded.email, display_name = excluded.display_name, last_login_at = now()`,
    [user.id, user.email, name],
  );
}));

const mySwipes = (q: Query, user: User) => q('select to_profile_id, direction from swipes where from_profile_id = $1', [user.id]);
const myMatches = (q: Query) => q('select profile_a, profile_b, created_at from matches order by created_at desc');
/** Read this before the matches and likes: they are then at least as new as the unmatches that came with them. */
const myUnmatches = (q: Query) => q('select profile_a, profile_b, unmatched_at from unmatches');

const lastUnmatch = async (q: Query, user: User, peer: string) =>
  (await q('select unmatched_at as at from unmatches where profile_a = least($1::text, $2::text) and profile_b = greatest($1::text, $2::text)', [user.id, peer]))[0]?.at as Date | undefined;

/**
 * Locks the pair (see 013_unmatch.sql) and tells whether this write is out of date: `since` is the time of the last
 * unmatch with `peer` that the sender knew of when making it (null: none). A later one means the write belongs to a
 * match that has ended, so it is ignored. Without `since` (an older frontend) nothing is ignored.
 */
async function outdated(q: Query, user: User, peer: string, since: unknown): Promise<boolean> {
  await q('select pair_lock($1, $2)', [user.id, peer]);
  if (since === undefined) return false;
  if (since !== null && (typeof since !== 'string' || Number.isNaN(Date.parse(since)))) throw new BadRequest('invalid time');
  const at = await lastUnmatch(q, user, peer);
  return !!at && (since === null || at.getTime() > Date.parse(since));
}

api.get('/state', handle(async (q, user) => ({
  unmatches: await myUnmatches(q),
  profile: (await q('select * from profiles where id = $1', [user.id]))[0] ?? null,
  swipes: await mySwipes(q, user),
  matches: await myMatches(q),
  messages: await q('select id, sender_id, recipient_id, body, sent_at from messages order by sent_at'),
})));

/** Other real users, who liked me, and my matches. */
api.get('/social', handle(async (q, user) => ({
  unmatches: await myUnmatches(q),
  // With an unmatch, the app needs to know whether I have swiped them again since.
  swipes: await mySwipes(q, user),
  others: await q('select * from profiles where not is_demo and id <> $1', [user.id]),
  likedMe: await q("select from_profile_id from swipes where to_profile_id = $1 and direction = 'like'", [user.id]),
  matches: await myMatches(q),
})));

api.get('/messages/:fromId', handle(async (q, user, req) =>
  q('select id, body, sent_at from messages where sender_id = $1 and recipient_id = $2 order by sent_at', [req.params.fromId, user.id]),
));

api.put('/profile', handle(async (q, user, req) => {
  const body = (req.body ?? {}) as Record<string, unknown>;
  if (body.age !== undefined) validAge(body.age);
  if (body.photo !== undefined) validPhoto(body.photo);
  if (body.languages !== undefined) body.languages = languageIds(body.languages);
  if (body.gender !== undefined) validGender(body.gender);
  if (body.move_in !== undefined) validMoveIn(body.move_in);
  if (body.hobbies !== undefined) body.hobbies = hobbyIds(body.hobbies);
  const cols = PROFILE_COLUMNS.filter((c) => body[c] !== undefined);
  if (!cols.length) throw new BadRequest('empty profile');
  const names = ['id', 'owner_user_id', 'is_demo', ...cols];
  const values = [user.id, user.id, false, ...cols.map((c) => body[c])];
  await q(
    `insert into profiles (${names.join(', ')}) values (${names.map((_, i) => `$${i + 1}`).join(', ')})
     on conflict (id) do update set ${cols.map((c) => `${c} = excluded.${c}`).join(', ')}, updated_at = now()`,
    values,
  );
  // `details`: this backend stores gender and move_in (an older one accepts the request and drops them).
  return { ok: true, details: true };
}));

async function createMatch(q: Query, a: string, b: string) {
  const [x, y] = [a, b].sort();
  await q('insert into matches (profile_a, profile_b) values ($1, $2) on conflict do nothing', [x, y]);
}

/**
 * Records a swipe. `matched` creates the match row (demo like-back, or a like already known to the client);
 * `checkMutual` creates it if the other side turns out to have liked me, and reports that as `late`.
 */
api.put('/swipes/:profileId', handle(async (q, user, req) => {
  const to = text(req.params.profileId, 200);
  const { direction, matched, checkMutual } = req.body ?? {};
  if (direction !== 'like' && direction !== 'pass') throw new BadRequest('invalid direction');
  if (await outdated(q, user, to, req.body?.since)) return { late: false, stale: true };
  await q(
    `insert into swipes (from_profile_id, to_profile_id, direction) values ($1, $2, $3)
     on conflict (from_profile_id, to_profile_id) do update set direction = excluded.direction`,
    [user.id, to, direction],
  );
  let late = false;
  if (!matched && checkMutual && direction === 'like') {
    const back = await q("select 1 from swipes where from_profile_id = $1 and to_profile_id = $2 and direction = 'like'", [to, user.id]);
    late = back.length > 0;
  }
  if (matched || late) {
    await q('savepoint before_match');
    try {
      await createMatch(q, user.id, to);
    } catch (e) {
      // The match is no longer allowed (they unmatched meanwhile): the swipe itself is still saved.
      if ((e as { code?: string }).code !== '42501') throw e;
      await q('rollback to savepoint before_match');
      return { late: false, refused: true };
    }
  }
  return { late };
}));

api.put('/matches/:profileId', handle(async (q, user, req) => {
  const peer = text(req.params.profileId, 200);
  if (await outdated(q, user, peer, req.body?.since)) return { stale: true };
  await createMatch(q, user.id, peer);
}));

/** Ends a match for both sides. `at`: when this pair last unmatched (null: never). Repeating it is harmless. */
api.post('/unmatch/:profileId', handle(async (q, user, req) => {
  const peer = text(req.params.profileId, 200);
  // Only an unmatch that an earlier version kept on one device sends `since`: it must not end a newer match.
  if (await outdated(q, user, peer, req.body?.since)) return { at: (await lastUnmatch(q, user, peer)) ?? null };
  const [row] = await q('select unmatch($1) as at', [peer]);
  return { at: row.at };
}));

/** A message in my chat with `peerId`. `fromPeer` is only allowed by RLS for demo profiles (canned replies). Sending the same id again is harmless (a retry). */
api.post('/messages', handle(async (q, user, req) => {
  const { id, peerId, fromPeer, body, sentAt } = req.body ?? {};
  const peer = text(peerId, 200);
  if (await outdated(q, user, peer, req.body.since)) return { stale: true };
  await q('insert into messages (id, sender_id, recipient_id, body, sent_at) values ($1, $2, $3, $4, $5) on conflict do nothing', [
    text(id, 36),
    fromPeer ? peer : user.id,
    fromPeer ? user.id : peer,
    text(body, 4000),
    text(sentAt, 40),
  ]);
}));
