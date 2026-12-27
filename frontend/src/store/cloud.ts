import { toHobbies, toMusic, toShows, toWeekends } from '../data/questions';
import { api } from '../lib/api';
import { normalizeLanguages } from '../data/languages';
import { currentMoveIn } from '../data/moveIn';
import type { Gender, Match, Message, Profile, SwipeDir } from '../types';
import { addWrite, configureOutbox, saveNow, type Write } from './outbox';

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
    case 'swipe':
      return api('PUT', `/swipes/${encodeURIComponent(w.profileId)}`, { direction: w.dir, matched: w.matched, checkMutual: w.checkMutual }, owner);
    case 'match':
      return api('PUT', `/matches/${encodeURIComponent(w.profileId)}`, undefined, owner);
    case 'message':
      return api('POST', '/messages', {
        id: w.msg.id,
        peerId: w.profileId,
        fromPeer: w.msg.from !== 'me',
        body: w.msg.text,
        sentAt: new Date(w.msg.ts).toISOString(),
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

export interface CloudState {
  me: Profile | null;
  swipes: Record<string, SwipeDir>;
  matches: Match[];
  messages: Record<string, Message[]>;
  /** Other real (non-demo) users' profiles, ids = their auth user ids. */
  others: Profile[];
  /** Ids of users who liked me. */
  likedMe: string[];
}

/** Other real users, who liked me, and my matches. */
export async function loadSocial(userId: string): Promise<{ others: Profile[]; likedMe: string[]; matches: Match[] }> {
  const data = await api<{ others: Row[]; likedMe: Row[]; matches: Row[] }>('GET', '/social');
  return {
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
  return push({ kind: 'match', profileId });
}

export async function loadCloudState(userId: string): Promise<CloudState> {
  const data = await api<{ profile: Row | null; swipes: Row[]; matches: Row[]; messages: Row[] }>('GET', '/state');

  const swipes: Record<string, SwipeDir> = {};
  for (const r of data.swipes) swipes[r.to_profile_id as string] = r.direction as SwipeDir;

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
  return { me: data.profile ? fromRow(data.profile) : null, swipes, matches, messages, others, likedMe };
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
  const answer = await push({ kind: 'swipe', profileId, dir, matched, checkMutual });
  return !!(answer as { late?: boolean } | undefined)?.late;
}

export function pushMessage(profileId: string, msg: Message) {
  return push({ kind: 'message', profileId, msg });
}
