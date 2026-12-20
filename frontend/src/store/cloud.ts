import { neon } from '../lib/neon';
import type { Match, Message, Profile, SwipeDir } from '../types';

/**
 * Database sync for the logged-in user (Neon Data API, protected by RLS).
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

function toRow(p: Profile, userId: string): Row {
  return {
    id: userId,
    owner_user_id: userId,
    is_demo: false,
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
    keeps_kosher: p.filters.keepsKosher,
    kosher_is_deal_breaker: p.filters.kosherIsDealBreaker,
    keeps_shabbat: p.filters.keepsShabbat,
    shabbat_is_deal_breaker: p.filters.shabbatIsDealBreaker,
    cleanliness: p.habits.cleanliness,
    sleep: p.habits.sleep,
    presence: p.habits.presence,
    guests: p.habits.guests,
    noise: p.habits.noise,
    social_battery: p.personality.socialBattery,
    weekend: p.personality.weekend,
    hobbies: p.personality.hobbies,
    shows: p.personality.shows,
    music: p.personality.music,
    updated_at: new Date().toISOString(),
  };
}

function fromRow(r: Row, id = 'me'): Profile {
  return {
    id,
    name: r.name as string,
    age: r.age as number,
    occupation: r.occupation as string,
    bio: r.bio as string,
    photo: (r.photo as string | null) ?? undefined,
    filters: {
      maxBudget: r.max_budget as number,
      areas: r.areas as string[],
      smokes: r.smokes as boolean,
      okWithSmoker: r.ok_with_smoker as boolean,
      hasPet: r.has_pet as boolean,
      okWithPet: r.ok_with_pet as boolean,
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
      noise: r.noise as number,
    },
    personality: {
      socialBattery: r.social_battery as number,
      weekend: r.weekend as Profile['personality']['weekend'],
      hobbies: r.hobbies as string[],
      shows: r.shows as string[],
      music: r.music as string[],
    },
  };
}

/** Identification row (public.app_users): created on first login, last_login_at refreshed on each login. */
export async function registerLogin(userId: string, email: string, name: string) {
  const { error } = await neon
    .from('app_users')
    .upsert({ id: userId, email, display_name: name, last_login_at: new Date().toISOString() }, { onConflict: 'id' });
  warn('app_users upsert', error);
}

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

/** Other real users (RLS: any signed-in user can read profiles), who liked me, and my matches. */
export async function loadSocial(userId: string): Promise<{ others: Profile[]; likedMe: string[]; matches: Match[] }> {
  const [pr, lk, ma] = await Promise.all([
    neon.from('profiles').select('*').eq('is_demo', false).neq('id', userId),
    neon.from('swipes').select('from_profile_id').eq('to_profile_id', userId).eq('direction', 'like'),
    neon.from('matches').select('profile_a,profile_b,created_at'),
  ]);
  const err = pr.error ?? lk.error ?? ma.error;
  if (err) throw err;
  return {
    others: ((pr.data ?? []) as Row[]).map((r) => fromRow(r, r.id as string)),
    likedMe: ((lk.data ?? []) as Row[]).map((r) => r.from_profile_id as string),
    matches: ((ma.data ?? []) as Row[]).map((r) => ({
      profileId: (r.profile_a === userId ? r.profile_b : r.profile_a) as string,
      createdAt: new Date(r.created_at as string).getTime(),
    })),
  };
}

/** Messages sent to me by one real user (my own messages are already local). */
export async function loadIncoming(userId: string, fromId: string): Promise<Message[]> {
  const { data, error } = await neon
    .from('messages')
    .select('id,body,sent_at')
    .eq('sender_id', fromId)
    .eq('recipient_id', userId)
    .order('sent_at', { ascending: true });
  warn('incoming messages', error);
  return ((data ?? []) as Row[]).map((r) => ({
    id: r.id as string,
    from: fromId,
    text: r.body as string,
    ts: new Date(r.sent_at as string).getTime(),
  }));
}

/** Creates the match row (both sides may try; duplicates are ignored). */
export function pushMatch(profileId: string) {
  const uid = cloudUser();
  if (!uid) return Promise.resolve();
  return enqueue(async () => {
    const [profile_a, profile_b] = [uid, profileId].sort();
    const res = await neon.from('matches').upsert({ profile_a, profile_b }, { onConflict: 'profile_a,profile_b', ignoreDuplicates: true });
    warn('match upsert', res.error);
  });
}

export async function loadCloudState(userId: string): Promise<CloudState> {
  const [prof, sw, ma, ms] = await Promise.all([
    neon.from('profiles').select('*').eq('id', userId).maybeSingle(),
    neon.from('swipes').select('to_profile_id,direction').eq('from_profile_id', userId),
    neon.from('matches').select('profile_a,profile_b,created_at'),
    neon.from('messages').select('id,sender_id,recipient_id,body,sent_at').order('sent_at', { ascending: true }),
  ]);
  const err = prof.error ?? sw.error ?? ma.error ?? ms.error;
  if (err) throw err;

  const swipes: Record<string, SwipeDir> = {};
  for (const r of (sw.data ?? []) as Row[]) swipes[r.to_profile_id as string] = r.direction as SwipeDir;

  const matches: Match[] = ((ma.data ?? []) as Row[])
    .map((r) => ({
      profileId: (r.profile_a === userId ? r.profile_b : r.profile_a) as string,
      createdAt: new Date(r.created_at as string).getTime(),
    }))
    .sort((a, b) => b.createdAt - a.createdAt);

  const messages: Record<string, Message[]> = {};
  for (const r of (ms.data ?? []) as Row[]) {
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
  return { me: prof.data ? fromRow(prof.data as Row) : null, swipes, matches, messages, others, likedMe };
}

export function pushProfile(p: Profile) {
  const uid = cloudUser();
  if (!uid) return Promise.resolve();
  return enqueue(async () => {
  const { error } = await neon.from('profiles').upsert(toRow(p, uid), { onConflict: 'id' });
  warn('profile upsert', error);
  });
}

/**
 * Writes the swipe. For real users, `checkMutual` re-checks the database after the write
 * (they may have liked me since the last refresh) and the promise resolves true when that
 * created a match the UI did not know about yet.
 */
export function pushSwipe(profileId: string, dir: SwipeDir, matched: boolean, checkMutual = false): Promise<boolean> {
  const uid = cloudUser();
  if (!uid) return Promise.resolve(false);
  let late = false;
  return enqueue(async () => {
  const { error } = await neon
    .from('swipes')
    .upsert({ from_profile_id: uid, to_profile_id: profileId, direction: dir }, { onConflict: 'from_profile_id,to_profile_id' });
  warn('swipe upsert', error);
  if (error) return;
  if (!matched) {
    if (!checkMutual || dir !== 'like') return;
    const back = await neon
      .from('swipes')
      .select('direction')
      .eq('from_profile_id', profileId)
      .eq('to_profile_id', uid)
      .eq('direction', 'like')
      .maybeSingle();
    if (!back.data) return;
    late = true;
  }
  const [profile_a, profile_b] = [uid, profileId].sort();
  const res = await neon.from('matches').upsert({ profile_a, profile_b }, { onConflict: 'profile_a,profile_b', ignoreDuplicates: true });
  warn('match upsert', res.error);
  if (res.error) late = false;
  }).then(() => late);
}

export function pushMessage(profileId: string, msg: Message) {
  const uid = cloudUser();
  if (!uid) return Promise.resolve();
  return enqueue(async () => {
  const mine = msg.from === 'me';
  const { error } = await neon.from('messages').insert({
    id: msg.id,
    sender_id: mine ? uid : profileId,
    recipient_id: mine ? profileId : uid,
    body: msg.text,
    sent_at: new Date(msg.ts).toISOString(),
  });
  warn('message insert', error);
  });
}
