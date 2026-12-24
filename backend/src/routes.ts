import { Router, type Request, type Response } from 'express';
import { asUser, type Query, type User } from './db.js';

/** Profile columns a user may write. id / owner / is_demo always come from the token. */
export const PROFILE_COLUMNS = [
  'name', 'age', 'occupation', 'bio', 'photo', 'max_budget', 'areas', 'smokes', 'ok_with_smoker', 'has_pet',
  'ok_with_pet', 'keeps_kosher', 'kosher_is_deal_breaker', 'keeps_shabbat', 'shabbat_is_deal_breaker',
  'cleanliness', 'sleep', 'presence', 'guests', 'noise', 'social_battery', 'weekend', 'hobbies', 'shows', 'music',
  'languages',
] as const;

/** Spoken languages are stored as lowercase ISO 639 codes ("he", "en", ...), at most 12. */
const LANGUAGE_ID = /^[a-z]{2,3}$/;
export function languageIds(value: unknown): string[] {
  if (!Array.isArray(value) || value.length > 12 || value.some((v) => typeof v !== 'string' || !LANGUAGE_ID.test(v))) throw new BadRequest('invalid languages');
  return [...new Set(value as string[])];
}

export class BadRequest extends Error {}

export function text(value: unknown, max: number): string {
  if (typeof value !== 'string' || !value || value.length > max) throw new BadRequest('invalid text');
  return value;
}

export const api = Router();

/** Wraps a handler: runs it as the signed-in user and sends its return value as JSON. */
const handle = (fn: (q: Query, user: User, req: Request) => Promise<unknown>) => async (req: Request, res: Response) => {
  const user = res.locals.user as User;
  try {
    res.json((await asUser(user, (q) => fn(q, user, req))) ?? { ok: true });
  } catch (e) {
    const code = (e as { code?: string }).code ?? '';
    // 42501: blocked by RLS. Classes 22 and 23: bad data or a broken constraint.
    if (code === '42501') return void res.status(403).json({ error: 'forbidden' });
    if (e instanceof BadRequest || /^2[23]/.test(code)) return void res.status(400).json({ error: 'bad request' });
    console.error('[api]', req.method, req.path, e);
    res.status(500).json({ error: 'server error' });
  }
};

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

api.get('/state', handle(async (q, user) => ({
  profile: (await q('select * from profiles where id = $1', [user.id]))[0] ?? null,
  swipes: await mySwipes(q, user),
  matches: await myMatches(q),
  messages: await q('select id, sender_id, recipient_id, body, sent_at from messages order by sent_at'),
})));

/** Other real users, who liked me, and my matches. */
api.get('/social', handle(async (q, user) => ({
  others: await q('select * from profiles where not is_demo and id <> $1', [user.id]),
  likedMe: await q("select from_profile_id from swipes where to_profile_id = $1 and direction = 'like'", [user.id]),
  matches: await myMatches(q),
})));

api.get('/messages/:fromId', handle(async (q, user, req) =>
  q('select id, body, sent_at from messages where sender_id = $1 and recipient_id = $2 order by sent_at', [req.params.fromId, user.id]),
));

api.put('/profile', handle(async (q, user, req) => {
  const body = (req.body ?? {}) as Record<string, unknown>;
  if (body.languages !== undefined) body.languages = languageIds(body.languages);
  const cols = PROFILE_COLUMNS.filter((c) => body[c] !== undefined);
  if (!cols.length) throw new BadRequest('empty profile');
  const names = ['id', 'owner_user_id', 'is_demo', ...cols];
  const values = [user.id, user.id, false, ...cols.map((c) => body[c])];
  await q(
    `insert into profiles (${names.join(', ')}) values (${names.map((_, i) => `$${i + 1}`).join(', ')})
     on conflict (id) do update set ${cols.map((c) => `${c} = excluded.${c}`).join(', ')}, updated_at = now()`,
    values,
  );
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
  if (matched || late) await createMatch(q, user.id, to);
  return { late };
}));

api.put('/matches/:profileId', handle(async (q, user, req) => {
  await createMatch(q, user.id, text(req.params.profileId, 200));
}));

/** A message in my chat with `peerId`. `fromPeer` is only allowed by RLS for demo profiles (canned replies). */
api.post('/messages', handle(async (q, user, req) => {
  const { id, peerId, fromPeer, body, sentAt } = req.body ?? {};
  const peer = text(peerId, 200);
  await q('insert into messages (id, sender_id, recipient_id, body, sent_at) values ($1, $2, $3, $4, $5)', [
    text(id, 36),
    fromPeer ? peer : user.id,
    fromPeer ? user.id : peer,
    text(body, 4000),
    text(sentAt, 40),
  ]);
}));
