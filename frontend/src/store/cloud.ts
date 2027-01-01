import { toHobbies, toMusic, toShows, toWeekends } from '../data/questions';
import { api } from '../lib/api';
import { normalizeLanguages } from '../data/languages';
import { toHousingType, toRoommateCount } from '../data/housing';
import type { Match, Message, Profile, SwipeDir } from '../types';

/**
 * Database sync for the logged-in user (through our backend; the database enforces RLS).
 * The local profile id is always 'me'; in the database a user's profile id is their auth user id.
 * Writes are fire-and-forget: the localStorage store stays the source of truth for rendering.
 */

let uid: string | null = null;
export function setCloudUser(id: string | null) {
  uid = id;
}
export const cloudUser = () => uid;

function warn(what: string, error: unknown) {
  if (error) console.warn(`[cloud] ${what} failed`, error);
}

/** Writes run strictly in order (a swipe needs its profile row, a match needs its swipe row). */
let queue: Promise<unknown> = Promise.resolve();
function enqueue(fn: () => Promise<void>): Promise<void> {
  const next = queue.then(fn).catch((e) => warn('queued write', e));
  queue = next;
  return next;
}

type Row = Record<string, unknown>;

export function toRow(p: Profile): Row {
  return {
    name: p.name,
    age: p.age,
    occupation: p.occupation,
    bio: p.bio,
    photo: p.photo ?? null,
    max_budget: p.filters.maxBudget,
    areas: p.filters.areas,
    smokes: p.filters.smokes,
    ok_with_smoker: p.filters.okWithSmoker,
    has_pet: p.filters.hasPet,
    ok_with_pet: p.filters.okWithPet,
    pet_attitude: p.filters.petAttitude ?? null,
    pet_types: p.filters.petTypes ?? [],
    pet_details: p.filters.petDetails ?? '',
    keeps_kosher: p.filters.keepsKosher,
    kosher_is_deal_breaker: p.filters.kosherIsDealBreaker,
    keeps_shabbat: p.filters.keepsShabbat,
    shabbat_is_deal_breaker: p.filters.shabbatIsDealBreaker,
    cleanliness: p.habits.cleanliness,
    presence: p.habits.presence,
    guests: p.habits.guests,
    partner: p.habits.partner ?? null, // column added by 011_partner_habit.sql
    noise: p.habits.noise,
    social_battery: p.personality.socialBattery > 0 ? p.personality.socialBattery : null,
    weekend: p.personality.weekend,
    hobbies: p.personality.hobbies,
    shows: p.personality.shows,
    music: p.personality.music,
    // Column added by backend/db/migrations/008_profile_languages.sql.
    languages: normalizeLanguages(p.languages),
    // Columns added by backend/db/migrations/012_roommate_preferences.sql.
    roommate_prefs: p.roommatePrefs ?? {},
    lifestyle: p.lifestyle ?? null,
    // Columns added by backend/db/migrations/017_housing_preferences.sql.
    roommate_count: p.roommateCount ?? null,
    housing_type: p.housingType ?? null,
  };
}

export function fromRow(r: Row, id = 'me'): Profile {
  return {
    id,
    name: r.name as string,
    age: r.age as number,
    occupation: r.occupation as string,
    bio: r.bio as string,
    photo: (r.photo as string | null) ?? undefined,
    // Absent until the languages column exists in the database.
    languages: r.languages === undefined ? undefined : normalizeLanguages(r.languages),
    roommatePrefs: r.roommate_prefs && Object.keys(r.roommate_prefs).length ? (r.roommate_prefs as Profile['roommatePrefs']) : undefined,
    lifestyle: (r.lifestyle as string[] | null) ?? undefined,
    roommateCount: toRoommateCount(r.roommate_count),
    housingType: toHousingType(r.housing_type),
    filters: {
      maxBudget: r.max_budget as number,
      areas: r.areas as string[],
      smokes: r.smokes as boolean,
      okWithSmoker: r.ok_with_smoker as boolean,
      hasPet: r.has_pet as boolean,
      okWithPet: r.ok_with_pet as boolean,
      petAttitude: (r.pet_attitude as Profile['filters']['petAttitude'] | null) ?? undefined,
      petTypes: (r.pet_types as string[] | null) ?? [],
      petDetails: (r.pet_details as string | null) ?? '',
      keepsKosher: r.keeps_kosher as boolean,
      kosherIsDealBreaker: r.kosher_is_deal_breaker as boolean,
      keepsShabbat: r.keeps_shabbat as boolean,
      shabbatIsDealBreaker: r.shabbat_is_deal_breaker as boolean,
    },
    habits: {
      cleanliness: r.cleanliness as number,
      presence: r.presence as number,
      guests: r.guests as number,
      partner: (r.partner as number | null) ?? undefined,
      noise: r.noise as number,
    },
    personality: {
      socialBattery: (r.social_battery as number | null) ?? 0,
      weekend: toWeekends(r.weekend),
      hobbies: toHobbies(r.hobbies),
      shows: toShows(r.shows),
      music: toMusic(r.music),
    },
  };
}

/** Identification row (public.app_users): created on first login, last_login_at refreshed on each login. */
export async function registerLogin(name: string) {
  await api('PUT', '/me', { name }).catch((e) => warn('register login', e));
}

const toMatches = (rows: Row[], userId: string): Match[] =>
  rows.map((r) => ({
    profileId: (r.profile_a === userId ? r.profile_b : r.profile_a) as string,
    createdAt: new Date(r.created_at as string).getTime(),
  }));

/** A pair of mine that unmatched. `at` changes each time they do, so a device applies each unmatch once. */
export interface Unmatch {
  profileId: string;
  at: string;
}

const toUnmatches = (rows: Row[] | undefined, userId: string): Unmatch[] =>
  (rows ?? []).map((r) => ({ profileId: (r.profile_a === userId ? r.profile_b : r.profile_a) as string, at: r.unmatched_at as string }));

const toSwipes = (rows: Row[] | undefined): Record<string, SwipeDir> =>
  Object.fromEntries((rows ?? []).map((r) => [r.to_profile_id as string, r.direction as SwipeDir]));

export interface CloudState {
  me: Profile | null;
  swipes: Record<string, SwipeDir>;
  matches: Match[];
  messages: Record<string, Message[]>;
  /** Other real (non-demo) users' profiles, ids = their auth user ids. */
  others: Profile[];
  /** Ids of users who liked me. */
  likedMe: string[];
  unmatches?: Unmatch[];
}

export interface SocialState {
  others: Profile[];
  likedMe: string[];
  matches: Match[];
  swipes?: Record<string, SwipeDir>;
  unmatches?: Unmatch[];
}

/** Other real users, who liked me, my matches, my swipes and my unmatches. */
export async function loadSocial(userId: string): Promise<SocialState> {
  const data = await api<{ others: Row[]; likedMe: Row[]; matches: Row[]; swipes?: Row[]; unmatches?: Row[] }>('GET', '/social');
  return {
    others: data.others.map((r) => fromRow(r, r.id as string)),
    likedMe: data.likedMe.map((r) => r.from_profile_id as string),
    matches: toMatches(data.matches, userId),
    swipes: toSwipes(data.swipes),
    unmatches: toUnmatches(data.unmatches, userId),
  };
}

/** Messages sent to me by one real user (my own messages are already local). */
export async function loadIncoming(fromId: string): Promise<Message[]> {
  const rows = await api<Row[]>('GET', `/messages/${encodeURIComponent(fromId)}`);
  return rows.map((r) => ({ id: r.id as string, from: fromId, text: r.body as string, ts: new Date(r.sent_at as string).getTime() }));
}

/** Creates the match row (both sides may try; duplicates are ignored). */
export function pushMatch(profileId: string) {
  if (!cloudUser()) return Promise.resolve();
  return enqueue(async () => {
    await api('PUT', `/matches/${encodeURIComponent(profileId)}`);
  });
}

/**
 * Ends a match for both sides. Resolves with the time of the pair's unmatch (null if there is no record) once the
 * database did it, and with undefined when it has to be sent again.
 */
export function pushUnmatch(profileId: string): Promise<string | null | undefined> {
  const from = cloudUser();
  if (!from) return Promise.resolve(undefined);
  let at: string | null | undefined;
  return enqueue(async () => {
    if (cloudUser() !== from) return; // never as another account
    ({ at } = await api<{ at: string | null }>('POST', `/unmatch/${encodeURIComponent(profileId)}`));
  }).then(() => at);
}

export async function loadCloudState(userId: string): Promise<CloudState> {
  const data = await api<{ profile: Row | null; swipes: Row[]; matches: Row[]; messages: Row[]; unmatches?: Row[] }>('GET', '/state');

  const swipes = toSwipes(data.swipes);

  const matches = toMatches(data.matches, userId);

  const messages: Record<string, Message[]> = {};
  for (const r of data.messages) {
    const mine = r.sender_id === userId;
    const other = (mine ? r.recipient_id : r.sender_id) as string;
    (messages[other] ??= []).push({
      id: r.id as string,
      from: mine ? 'me' : other,
      text: r.body as string,
      ts: new Date(r.sent_at as string).getTime(),
    });
  }

  let others: Profile[] = [];
  let likedMe: string[] = [];
  try {
    ({ others, likedMe } = await loadSocial(userId));
  } catch (e) {
    warn('load other users', e);
  }
  return { me: data.profile ? fromRow(data.profile) : null, swipes, matches, messages, others, likedMe, unmatches: toUnmatches(data.unmatches, userId) };
}

/**
 * Like pushProfile, but the promise REJECTS when the write fails (onboarding shows an error with a
 * retry button). Still runs in order with the other writes, and a failure does not block the queue.
 */
export function pushProfileChecked(p: Profile): Promise<void> {
  if (!cloudUser()) return Promise.resolve();
  const run = queue.then(() => api('PUT', '/profile', toRow(p))).then(() => undefined);
  queue = run.catch((e) => warn('profile write', e));
  return run;
}

export function pushProfile(p: Profile) {
  if (!cloudUser()) return Promise.resolve();
  return enqueue(async () => {
    await api('PUT', '/profile', toRow(p));
  });
}

/**
 * Writes the swipe. For real users, `checkMutual` makes the server re-check after the write
 * (they may have liked me since the last refresh) and the promise resolves true when that
 * created a match the UI did not know about yet.
 */
export function pushSwipe(profileId: string, dir: SwipeDir, matched: boolean, checkMutual = false): Promise<boolean> {
  if (!cloudUser()) return Promise.resolve(false);
  let late = false;
  return enqueue(async () => {
    ({ late } = await api<{ late: boolean }>('PUT', `/swipes/${encodeURIComponent(profileId)}`, { direction: dir, matched, checkMutual }));
  }).then(() => late);
}

export function pushMessage(profileId: string, msg: Message) {
  if (!cloudUser()) return Promise.resolve();
  return enqueue(async () => {
    await api('POST', '/messages', {
      id: msg.id,
      peerId: profileId,
      fromPeer: msg.from !== 'me',
      body: msg.text,
      sentAt: new Date(msg.ts).toISOString(),
    });
  });
}
