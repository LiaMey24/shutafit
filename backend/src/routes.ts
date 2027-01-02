import { Router } from 'express';
import type { Query, User } from './db.js';
import { groups } from './groups.js';
import { reports } from './reports.js';
import { BadRequest, handle, text } from './http.js';
import { hobbyIds } from './hobbies.js';

/** Profile columns a user may write. id / owner / is_demo always come from the token. */
export const PROFILE_COLUMNS = [
  'name', 'age', 'occupation', 'bio', 'photo', 'max_budget', 'areas', 'smokes', 'ok_with_smoker', 'has_pet',
  'ok_with_pet', 'pet_attitude', 'pet_types', 'pet_details', 'keeps_kosher', 'kosher_is_deal_breaker', 'keeps_shabbat', 'shabbat_is_deal_breaker',
  'cleanliness', 'sleep', 'presence', 'guests', 'partner', 'noise', 'weekend_home', 'social_battery', 'weekend', 'hobbies', 'shows', 'music',
  'languages', 'roommate_prefs', 'hosts_partners', 'lifestyle', 'roommate_count', 'housing_type', 'gender', 'move_in',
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

// The app's own limits; 020_profile_limits.sql holds the same ones for writes through the Data API.
export const MAX_NAME_LENGTH = 100;
export const MAX_OCCUPATION_LENGTH = 100;
export const MAX_BIO_LENGTH = 200;
export const MAX_AREA_LENGTH = 30;
export const MAX_AREAS = 200;
/** The other picked lists: far above what any of their pickers can hold. */
export const MAX_LIST_ITEMS = 20;
/** The crop step stays under 200,000 characters. */
export const MAX_PHOTO_LENGTH = 400_000;

export function profileText(value: unknown, max: number, field: string): string {
  if (typeof value !== 'string' || value.length > max) throw new BadRequest(`invalid ${field}`);
  return value;
}

export function shortList(value: unknown, maxItems: number, field: string): string[] {
  if (!Array.isArray(value) || value.length > maxItems || value.some((v) => typeof v !== 'string' || v.length > MAX_AREA_LENGTH)) throw new BadRequest(`invalid ${field}`);
  return value as string[];
}

/** A photo is stored in the profile itself. A web address would let its owner track everyone who sees the card. */
const EMBEDDED_PHOTO = /^data:image\/(jpeg|png|webp);base64,/;
export function validPhoto(value: unknown): string | null {
  if (value !== null && (typeof value !== 'string' || value.length > MAX_PHOTO_LENGTH || !EMBEDDED_PHOTO.test(value))) throw new BadRequest('invalid photo');
  return value as string | null;
}

const PREFERENCE_IDS = ['smoking', 'pets', 'shabbat', 'kosher', 'hosting', 'vegetarianKitchen', 'veganKitchen'];
/** Step 3 scales: known preferences only, each a level from 1 to 4. */
export function roommatePrefs(value: unknown): Record<string, number> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) throw new BadRequest('invalid preferences');
  for (const [id, level] of Object.entries(value)) {
    if (!PREFERENCE_IDS.includes(id) || !Number.isInteger(level) || level < 1 || level > 4) throw new BadRequest('invalid preferences');
  }
  return value as Record<string, number>;
}

/** Lifestyle chip ids, or null when none were ever chosen. */
export function lifestyleIds(value: unknown): string[] | null {
  if (value === null) return null;
  if (!Array.isArray(value) || value.length > 8 || value.some((v) => typeof v !== 'string' || v.length > 20)) throw new BadRequest('invalid lifestyle');
  return [...new Set(value as string[])];
}

/** Optional housing answers (frontend/src/data/housing.ts): one of the known ids, or null for no answer. */
function optionalId(value: unknown, ids: string[], field: string): string | null {
  if (value !== null && !ids.includes(value as string)) throw new BadRequest(`invalid ${field}`);
  return value as string | null;
}
export const roommateCount = (value: unknown) => optionalId(value, ['1', '2', '3', '4+', 'any'], 'roommate_count');
export const housingType = (value: unknown) => optionalId(value, ['sharedApartment', 'room', 'sharedStudio'], 'housing_type');
export const gender = (value: unknown) => optionalId(value, ['f', 'm'], 'gender');

/** Wanted move-in month "YYYY-MM", or null for flexible. A past month is allowed: it was valid when chosen. */
export function moveInMonth(value: unknown): string | null {
  if (value !== null && (typeof value !== 'string' || !/^\d{4}-(0[1-9]|1[0-2])$/.test(value))) throw new BadRequest('invalid move_in');
  return value as string | null;
}

export const api = Router();
api.use('/groups', groups);
api.use('/reports', reports);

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
/** Read this before the matches and swipes: they are then at least as new as the unmatches that came with them. */
const myUnmatches = (q: Query) => q('select profile_a, profile_b, unmatched_at from unmatches');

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
  // With an unmatch, the app needs to know whether I have swiped that person again since.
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
  if (body.name !== undefined) profileText(body.name, MAX_NAME_LENGTH, 'name');
  if (body.bio !== undefined) profileText(body.bio, MAX_BIO_LENGTH, 'bio');
  if (body.occupation !== undefined) profileText(body.occupation, MAX_OCCUPATION_LENGTH, 'occupation');
  if (body.areas !== undefined) shortList(body.areas, MAX_AREAS, 'areas');
  for (const field of ['weekend', 'shows', 'music', 'pet_types']) if (body[field] !== undefined) shortList(body[field], MAX_LIST_ITEMS, field);
  if (body.photo !== undefined) validPhoto(body.photo);
  if (body.languages !== undefined) body.languages = languageIds(body.languages);
  if (body.hobbies !== undefined) body.hobbies = hobbyIds(body.hobbies);
  if (body.roommate_prefs !== undefined) body.roommate_prefs = roommatePrefs(body.roommate_prefs);
  if (body.lifestyle !== undefined) body.lifestyle = lifestyleIds(body.lifestyle);
  if (body.hosts_partners !== undefined && body.hosts_partners !== null && typeof body.hosts_partners !== 'boolean') throw new BadRequest('invalid hosts_partners');
  if (body.roommate_count !== undefined) roommateCount(body.roommate_count);
  if (body.housing_type !== undefined) housingType(body.housing_type);
  if (body.gender !== undefined) gender(body.gender);
  if (body.move_in !== undefined) moveInMonth(body.move_in);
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

/** Ends my match with them, for both of us (see 019_unmatch.sql). Repeating it is harmless. */
api.post('/unmatch/:profileId', handle(async (q, user, req) => {
  const peer = text(req.params.profileId, 200);
  await q('select unmatch($1)', [peer]);
  // When this pair last unmatched, so this device does not apply its own unmatch again.
  const [row] = await q('select unmatched_at from unmatches where profile_a = least($1::text, $2::text) and profile_b = greatest($1::text, $2::text)', [user.id, peer]);
  return { at: row?.unmatched_at ?? null };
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
