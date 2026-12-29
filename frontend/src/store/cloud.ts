import { toHobbies, toMusic, toShows, toWeekends } from '../data/questions';
import { api } from '../lib/api';
import { normalizeLanguages } from '../data/languages';
import { currentMoveIn } from '../data/moveIn';
import type { Gender, Match, Message, Profile, SwipeDir } from '../types';
import { addWrite, configureOutbox, queuedUnmatches, saveNow, type Write } from './outbox';

/**
 * Database sync for the logged-in user (through our backend; the database enforces RLS).
 * The local profile id is always 'me'; in the database a user's profile id is their auth user id.
 * Screens render from the localStorage store and don't wait for writes. Every write goes through outbox.ts,
 * which keeps it until the database has it, retries, and tells the user (SaveStatus.tsx).
 */

let uid: string | null = null;
export function setCloudUser(id: string | null) {
  uid = id;
}
export const cloudUser = () => uid;

function warn(what: string, error: unknown) {
  if (error) console.warn(`[cloud] ${what} failed`, error);
}

/**
 * Reads the current profile from useApp, which imports this file, and tells it what the database accepted:
 * the spoken languages, and whether it stored gender and move-in.
 */
let myProfile: () => Profile | null = () => null;
let profileSaved: (languages: string[], details: boolean) => void = () => {};
export function setProfileSource(get: typeof myProfile, saved: typeof profileSaved) {
  myProfile = get;
  profileSaved = saved;
}

/** The last unmatch with a person that this device knows of, and what the server says about one. Set by useApp. */
let knownUnmatch: (profileId: string) => number | null = () => null;
let unmatchSaved: (profileId: string, at: number) => void = () => {};
let matchRefused: (profileId: string) => void = () => {};
export function setUnmatchSource(known: typeof knownUnmatch, saved: typeof unmatchSaved, refused: typeof matchRefused) {
  knownUnmatch = known;
  unmatchSaved = saved;
  matchRefused = refused;
}

/**
 * Sent with every write about a person, so the server can ignore one made before an unmatch this device had not
 * heard of. Behind my own unmatch that is still waiting, the write is new by definition: nothing to compare.
 */
const sinceFor = (profileId: string) => (queuedUnmatches().has(profileId) ? undefined : knownUnmatch(profileId));
const isoTime = (t: number | null | undefined) => (typeof t === 'number' ? new Date(t).toISOString() : t);

/** Without a login there is nothing to save to. */
const push = (w: Write): Promise<unknown> => (cloudUser() ? addWrite(w) : Promise.resolve());

async function send(w: Write, owner: string): Promise<unknown> {
  switch (w.kind) {
    case 'login':
      return api('PUT', '/me', { name: w.name }, owner);
    case 'profile': {
      const me = myProfile();
      if (!me) return;
      const row = toRow(me);
      const answer = await api('PUT', '/profile', row, owner);
      // Not after a sign-out or account change: the local data is no longer this request's.
      if (cloudUser() === owner) profileSaved(row.languages as string[], (answer as { details?: boolean } | undefined)?.details === true);
      return answer;
    }
    case 'swipe': {
      const body = { direction: w.dir, matched: w.matched, checkMutual: w.checkMutual, since: isoTime(w.since) };
      const answer = await api('PUT', `/swipes/${encodeURIComponent(w.profileId)}`, body, owner);
      if (cloudUser() === owner && (answer as { refused?: boolean } | undefined)?.refused) matchRefused(w.profileId);
      return answer;
    }
    case 'match':
      return api('PUT', `/matches/${encodeURIComponent(w.profileId)}`, { since: isoTime(w.since) }, owner);
    case 'unmatch': {
      // A 404 (a backend without this route yet) is retried like any other failure: the unmatch stays queued.
      const answer = await api('POST', `/unmatch/${encodeURIComponent(w.profileId)}`, { since: w.since }, owner);
      const at = (answer as { at?: string | null } | undefined)?.at;
      if (at && cloudUser() === owner) unmatchSaved(w.profileId, Date.parse(at));
      return answer;
    }
    case 'message':
      return api('POST', '/messages', {
        id: w.msg.id,
        peerId: w.profileId,
        fromPeer: w.msg.from !== 'me',
        body: w.msg.text,
        sentAt: new Date(w.msg.ts).toISOString(),
        since: isoTime(w.since),
      }, owner);
  }
}
configureOutbox({ user: cloudUser, send });

type Row = Record<string, unknown>;

const toGender = (v: unknown): Gender | undefined => (v === 'f' || v === 'm' ? v : undefined);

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
    sleep: p.habits.sleep,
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
    // Columns added by 012_profile_gender_move_in.sql. An explicit null clears; a malformed value would be refused.
    gender: toGender(p.gender) ?? null,
    move_in: currentMoveIn(p.moveIn) ?? null,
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
    // The keys are left out entirely until the columns exist, which hydrate tells apart from "empty".
    ...(r.gender === undefined ? {} : { gender: toGender(r.gender) }),
    ...(r.move_in === undefined ? {} : { moveIn: currentMoveIn(r.move_in) }),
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
      sleep: r.sleep as number,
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
export function registerLogin(name: string) {
  return push({ kind: 'login', name });
}

const toMatches = (rows: Row[], userId: string): Match[] =>
  rows.map((r) => ({
    profileId: (r.profile_a === userId ? r.profile_b : r.profile_a) as string,
    createdAt: new Date(r.created_at as string).getTime(),
  }));

/** Per other person, when we last unmatched. */
const toUnmatches = (rows: Row[] | undefined, userId: string): Record<string, number> =>
  Object.fromEntries((rows ?? []).map((r) => [(r.profile_a === userId ? r.profile_b : r.profile_a) as string, new Date(r.unmatched_at as string).getTime()]));

const toSwipes = (rows: Row[]): Record<string, SwipeDir> =>
  Object.fromEntries(rows.map((r) => [r.to_profile_id as string, r.direction as SwipeDir]));

export interface CloudState {
  /** Absent from a backend without unmatching. */
  unmatches?: Record<string, number>;
  me: Profile | null;
  swipes: Record<string, SwipeDir>;
  matches: Match[];
  messages: Record<string, Message[]>;
  /** Other real (non-demo) users' profiles, ids = their auth user ids. */
  others: Profile[];
  /** Ids of users who liked me. */
  likedMe: string[];
}

export interface SocialState {
  others: Profile[];
  likedMe: string[];
  matches: Match[];
  unmatches?: Record<string, number>;
  swipes?: Record<string, SwipeDir>;
}

/** Other real users, who liked me, my matches, my swipes and who unmatched. */
export async function loadSocial(userId: string): Promise<SocialState> {
  const data = await api<{ others: Row[]; likedMe: Row[]; matches: Row[]; unmatches?: Row[]; swipes?: Row[] }>('GET', '/social');
  return {
    unmatches: toUnmatches(data.unmatches, userId),
    swipes: toSwipes(data.swipes ?? []),
    others: data.others.map((r) => fromRow(r, r.id as string)),
    likedMe: data.likedMe.map((r) => r.from_profile_id as string),
    matches: toMatches(data.matches, userId),
  };
}

/** Messages sent to me by one real user (my own messages are already local). */
export async function loadIncoming(fromId: string): Promise<Message[]> {
  const rows = await api<Row[]>('GET', `/messages/${encodeURIComponent(fromId)}`);
  return rows.map((r) => ({ id: r.id as string, from: fromId, text: r.body as string, ts: new Date(r.sent_at as string).getTime() }));
}

/** Creates the match row (both sides may try; duplicates are ignored). */
export function pushMatch(profileId: string) {
  return push({ kind: 'match', profileId, since: sinceFor(profileId) });
}

/** Ends the match for both sides. `since: null` when it was made by an earlier version, on this device only. */
export function pushUnmatch(profileId: string, since?: null) {
  return push({ kind: 'unmatch', profileId, since });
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
  // Unmatches come from the same answer as the matches and messages, never from the newer /social one.
  return { unmatches: toUnmatches(data.unmatches, userId), me: data.profile ? fromRow(data.profile) : null, swipes, matches, messages, others, likedMe };
}

/** Saves the current profile (whatever it is when the request is sent). */
export function pushProfile() {
  return push({ kind: 'profile' });
}

/**
 * Like pushProfile, but the promise REJECTS when the database did not accept it yet (onboarding waits for this).
 * The write stays queued and is retried like any other.
 */
export function pushProfileChecked(): Promise<void> {
  return cloudUser() ? saveNow({ kind: 'profile' }) : Promise.resolve();
}

/**
 * Writes the swipe. For real users, `checkMutual` makes the server re-check after the write
 * (they may have liked me since the last refresh) and the promise resolves true when that
 * created a match the UI did not know about yet.
 */
export async function pushSwipe(profileId: string, dir: SwipeDir, matched: boolean, checkMutual = false): Promise<boolean> {
  const answer = await push({ kind: 'swipe', profileId, dir, matched, checkMutual, since: sinceFor(profileId) });
  return !!(answer as { late?: boolean } | undefined)?.late;
}

export function pushMessage(profileId: string, msg: Message) {
  return push({ kind: 'message', profileId, msg, since: sinceFor(profileId) });
}
