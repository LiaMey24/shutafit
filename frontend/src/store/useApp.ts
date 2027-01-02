import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { demoMatches } from '../data/demoMatches';
import { toHobbies, toMusic, toShows, toWeekends } from '../data/questions';
import { SEED_PROFILES } from '../data/seedProfiles';
import { normalizeLanguages } from '../data/languages';
import { demoProfile } from '../data/demoProfile';
import { cloudConfigured } from '../lib/neon';
import { translate, type Lang, type MessageKey } from '../i18n';
import { matchPercent } from '../matching/preferences';
import { ApiError } from '../lib/api';
import { cloudUser, pushMatch, pushMessage, pushProfileChecked, pushSwipe, pushUnmatch, type CloudState, type SocialState, type Unmatch } from './cloud';
import { leaveDemoGroupsWith } from './demoGroups';
import { buildDeckFrom, isMutualLike, mergeMatches, mergeMessages, mergePool, missingMatches, type Candidate } from './deck';
import { lastWriteOk, safeStorage } from './safeStorage';
import { swipeDate } from './swipeDay';
import type { Match, Message, Profile, SwipeDir } from '../types';

/** Free tier: swipes per day (spec §9). */
export const FREE_SWIPES_PER_DAY = 10;

/** Why the latest profile change is not in the database: sent again by itself, refused by it, or no valid login. */
export type SaveProblem = 'retrying' | 'refused' | 'login';

interface AppState {
  /** Auth user id of the account this local data belongs to (null: offline mode, or saved before this field existed). */
  owner: string | null;
  me: Profile | null;
  swipes: Record<string, SwipeDir>;
  matches: Match[];
  /**
   * Ids of matches the person has seen (opened the Matches screen since they appeared). Drives the bottom-nav counter.
   * Separate from the 48-hour "New" label and from unread messages. LOCAL to this device (see docs/matches-seen-status.md).
   */
  seenMatches: string[];
  messages: Record<string, Message[]>;
  swipeDay: { date: string; count: number };
  /** The "add hobbies and personality" prompt after sign-up was dismissed (device-local). */
  premium: boolean;
  /** Other real users' profiles (from the database). */
  others: Profile[];
  /** Ids of users who liked me. */
  likedMe: string[];
  /** A real match the user has not seen yet (shown as the MATCH! screen). */
  pendingMatchId: string | null;
  /**
   * Ids I unmatched that the database has not confirmed yet: sent again on every sync, and kept out of what it
   * returns meanwhile. Unmatches that an earlier version kept only on this device are here too, so they reach both sides.
   */
  unmatched: string[];
  /** The latest unmatch of each pair that this device has already applied. */
  unmatchedAt: Record<string, string>;
  /**
   * Spoken-languages sync bookkeeping (see hydrate). `languagesDirty`: my last local change to the
   * selection (including clearing it) has not been confirmed by the database yet, so a login sync must
   * not overwrite it. `languagesAware`: this device has already seen the database's languages column.
   */
  languagesDirty: boolean;
  languagesAware: boolean;

  /** My latest profile change is not confirmed by the database: a login sync keeps it and sends it again. */
  profileDirty: boolean;
  saveProblem: SaveProblem | null;
  /** This device has seen the gender and move-in columns, so answers kept only here before them were uploaded. */
  detailsAware: boolean;
  /** Sends an unsaved profile again, unless a save is already on its way. */
  retryProfile: () => void;

  /**
   * Called at login, before the sync: clears local data that belongs to another account. Data without an owner is
   * kept only for a session that was already open (`resumed`); after typing a password it could be anyone's.
   */
  claim: (userId: string, resumed: boolean) => void;
  /** Replaces local state with what the database holds for the logged-in user. */
  hydrate: (c: CloudState) => void;
  /** Applies a periodic refresh: other users, who liked me, matches (also creates missing matches). */
  applySocial: (s: SocialState) => void;
  receiveMessages: (profileId: string, msgs: Message[]) => void;
  clearPendingMatch: () => void;
  /** Returns false, and keeps the previous profile, when it was stored nowhere: the browser storage is full and there is no login. */
  saveProfile: (p: Profile) => boolean;
  /** Offline demo mode only: replace the profile with the sample demo profile (also used to restore it). */
  loadDemoProfile: () => void;
  /**
   * Saves locally first, then waits for the database; rejects when the write fails (the local copy is kept).
   * Rejects with StorageFullError, and keeps the previous profile, when the profile could be stored nowhere.
   */
  saveProfileChecked: (p: Profile) => Promise<void>;
  /** Records a swipe; returns true when it created a mutual match. */
  swipe: (profileId: string, dir: SwipeDir) => boolean;
  sendMessage: (profileId: string, text: string, from?: string) => void;
  /** Ends a match and hides its chat, for both sides. Both likes go, so a new match needs both to like again. */
  unmatch: (profileId: string) => void;
  /** Marks every current match as seen (called when the Matches screen is open). Does not touch createdAt or the New label. */
  markMatchesSeen: () => void;
  swipesLeft: () => number;
  setPremium: (v: boolean) => void;
  reset: () => void;
}

/** Demo users like back more often when the match score is high. */
function demoLikesBack(me: Profile, other: Profile): boolean {
  const score = matchPercent(me, other);
  const chance = Math.min(0.9, Math.max(0.15, (score - 40) / 50));
  return Math.random() < chance;
}

/** Version 1: the weekend answer became a list, and the weekend, hobby, TV and music options changed. */
function migrateAnswers(persisted: unknown): AppState {
  const state = persisted as AppState;
  const fix = (p: Profile): Profile => ({ ...p, personality: { ...p.personality, weekend: toWeekends(p.personality.weekend), shows: toShows(p.personality.shows), hobbies: toHobbies(p.personality.hobbies), music: toMusic(p.personality.music) } });
  return { ...state, me: state.me && fix(state.me), others: (state.others ?? []).map(fix) };
}

/** Unmatches from the database that this device has not applied yet (either side may have made them). */
const freshUnmatches = (unmatches: Unmatch[], applied: Record<string, string>) => unmatches.filter((u) => applied[u.profileId] !== u.at);

const without = <T>(record: Record<string, T>, ids: string[]): Record<string, T> =>
  Object.fromEntries(Object.entries(record).filter(([id]) => !ids.includes(id)));

const sending = new Set<string>();

/** Sends the unmatches that are still waiting; each is forgotten once the database has done it. */
function sendUnmatches(set: (fn: (s: AppState) => Partial<AppState>) => void, ids: string[]) {
  for (const id of ids) {
    // A second copy could arrive after a new like of the same person and remove it.
    if (sending.has(id)) continue;
    sending.add(id);
    void pushUnmatch(id).then((at) => {
      sending.delete(id);
      if (at === undefined) return;
      set((s) => ({ unmatched: s.unmatched.filter((x) => x !== id), ...(at ? { unmatchedAt: { ...s.unmatchedAt, [id]: at } } : {}) }));
    });
  }
}

/** People whose unmatch has not reached the database yet: a like now would be removed together with it. */
const waitingUnmatch = (unmatched: string[]) => (cloudUser() ? unmatched : []);

/** The browser storage is full and there is no login, so nothing was saved. */
export class StorageFullError extends Error {}

/** Profile writes on their way. */
let saving = 0;

function problemOf(e: unknown): SaveProblem {
  const status = e instanceof ApiError ? e.status : 0;
  if (status === 401) return 'login';
  return [400, 403, 413].includes(status) ? 'refused' : 'retrying';
}

/** Whether the latest change reached the browser storage, or will reach the database. */
const stored = () => lastWriteOk() || cloudUser() !== null;

const sameLanguages = (a: string[] | undefined, b: string[] | undefined) => JSON.stringify(normalizeLanguages(a)) === JSON.stringify(normalizeLanguages(b));

/**
 * Saves a profile: locally first, then to the database (rejects if that fails; the local copy stays).
 * A changed spoken-languages selection is marked unconfirmed until the database accepted it.
 */
async function writeProfile(set: (p: Partial<AppState>) => void, get: () => AppState, p: Profile): Promise<void> {
  const { me: before, languagesDirty, profileDirty } = get();
  const changed = !sameLanguages(before?.languages, p.languages);
  set({ me: p, ...(changed ? { languagesDirty: true } : {}), ...(cloudUser() ? { profileDirty: true } : {}) });
  if (!stored()) {
    set({ me: before, languagesDirty, profileDirty });
    throw new StorageFullError();
  }
  saving++;
  try {
    await pushProfileChecked(p);
  } catch (e) {
    // A newer change has its own save, which reports for it.
    if (get().me === p && cloudUser()) set({ saveProblem: problemOf(e) });
    throw e;
  } finally {
    saving--;
  }
  if (get().me === p) set({ profileDirty: false, saveProblem: null });
  if (sameLanguages(get().me?.languages, p.languages)) set({ languagesDirty: false });
}

export const useApp = create<AppState>()(
  persist(
    (set, get) => ({
      owner: null,
      me: null,
      swipes: {},
      matches: [],
      seenMatches: [],
      messages: {},
      swipeDay: { date: swipeDate(), count: 0 },
      premium: false,
      others: [],
      likedMe: [],
      pendingMatchId: null,
      unmatched: [],
      unmatchedAt: {},
      languagesDirty: false,
      languagesAware: false,
      profileDirty: false,
      saveProblem: null,
      detailsAware: false,

      retryProfile: () => {
        const { me, profileDirty } = get();
        if (me && profileDirty && !saving && cloudUser()) get().saveProfile(me);
      },

      claim: (userId, resumed) => {
        const { owner, reset } = get();
        if (owner === userId) return;
        if (owner || !resumed) reset();
        set({ owner: userId });
      },

      hydrate: (c) => {
        const { unmatched, me: local, languagesDirty, languagesAware, profileDirty, detailsAware } = get();
        // A change that never reached the database wins over the copy there, and is sent again below.
        const unsaved = profileDirty && !!local;
        const cloudLangs = c.me?.languages; // undefined: the database has no languages column yet
        let languages = local?.languages;
        let dirty = languagesDirty;
        let aware = languagesAware;
        if (cloudLangs !== undefined) {
          if (languagesDirty) {
            // My last change (e.g. clearing every language) was never confirmed: keep it, do not restore the old database copy.
            languages = local?.languages ?? [];
          } else if (!languagesAware && cloudLangs.length === 0 && local?.languages?.length) {
            // First time this device sees the column: selections made before the migration exist only locally. Upload them.
            languages = local.languages;
            dirty = true;
          } else {
            languages = cloudLangs; // the database is the source of truth (an empty list means they were cleared)
          }
          aware = true;
        }
        // Gender and move-in month: kept from this device while the database has no columns for them, and once more
        // when it first has them (answers given before that exist only here). roommatePrefs / lifestyle, and the
        // conditions that go with the scales, fall back to this device until the database has them.
        const onlyHere = !!c.me && !detailsAware && ((!c.me.gender && !!local?.gender) || (!c.me.moveIn && !!local?.moveIn));
        const localDetails = !c.hasDetails || onlyHere;
        const me = unsaved
          ? local
          : c.me
            ? {
                ...c.me,
                gender: localDetails ? (c.me.gender ?? local?.gender) : c.me.gender,
                moveIn: localDetails ? (c.me.moveIn ?? local?.moveIn) : c.me.moveIn,
                conditionPrefs: c.me.roommatePrefs ? c.me.conditionPrefs : local?.conditionPrefs,
                roommatePrefs: c.me.roommatePrefs ?? local?.roommatePrefs,
                lifestyle: c.me.lifestyle ?? local?.lifestyle,
                languages,
              }
            : null;
        // "Not for me" for kosher / Shabbat from before the scales is only in conditionPrefs: kept, and uploaded as
        // level 1, while the database has no answer for it.
        const keptNo = !unsaved && c.me && local
          ? (['kosher', 'shabbat'] as const).filter((id) => local.conditionPrefs?.[id] === 'excluded' && !c.me!.roommatePrefs?.[id] && (local.roommatePrefs?.[id] ?? 1) === 1)
          : [];
        for (const id of me ? keptNo : []) {
          me!.roommatePrefs = { ...me!.roommatePrefs, [id]: 1 };
          me!.conditionPrefs = { ...me!.conditionPrefs, [id]: 'excluded' };
        }
        // An unmatch this device had not seen settles anything it was still waiting to send about that person.
        const unmatches = c.unmatches ?? [];
        const fresh = freshUnmatches(unmatches, get().unmatchedAt);
        const pending = unmatched.filter((id) => !fresh.some((u) => u.profileId === id));
        const matches = c.matches.filter((m) => !pending.includes(m.profileId));
        set({
          me, languagesDirty: dirty, languagesAware: aware, detailsAware: detailsAware || (!!c.hasDetails && !onlyHere), swipes: without(c.swipes, pending), matches, messages: without(c.messages, pending), others: c.others, likedMe: c.likedMe, pendingMatchId: null,
          unmatched: pending,
          unmatchedAt: Object.fromEntries(unmatches.map((u) => [u.profileId, u.at])),
          seenMatches: get().seenMatches.filter((id) => !fresh.some((u) => u.profileId === id) || matches.some((m) => m.profileId === id)),
        });
        sendUnmatches(set, pending);
        if (me && (dirty || unsaved || keptNo.length || (onlyHere && c.hasDetails))) get().saveProfile(me); // upload what the database lacks
      },

      applySocial: (s) => {
        const state = get();
        const fresh = freshUnmatches(s.unmatches ?? [], state.unmatchedAt);
        const ended = fresh.map((u) => u.profileId);
        const unmatched = state.unmatched.filter((id) => !ended.includes(id));
        // Drop what this device still holds from before each unmatch. A new match since then comes back from the server.
        const swipes = without(state.swipes, ended);
        for (const id of ended) if (s.swipes?.[id]) swipes[id] = s.swipes[id];
        // The whole thread goes, also a message that the server refused after the other side unmatched.
        const messages = without(state.messages, ended);
        const before = state.matches.map((m) => m.profileId);
        const merged = mergeMatches(state.matches.filter((m) => !ended.includes(m.profileId)), s.matches.filter((m) => !unmatched.includes(m.profileId)));
        // A like I sent that was liked back, but no match row yet: create it (not for people I unmatched).
        const missing = missingMatches(swipes, s.likedMe, merged.matches).filter((id) => !unmatched.includes(id));
        const now = Date.now();
        const withMissing = [...missing.map((profileId) => ({ profileId, createdAt: now })), ...merged.matches];
        for (const id of missing) void pushMatch(id);
        const added = [...merged.added, ...missing].filter((id) => !before.includes(id));
        const stillMatched = (id: string) => withMissing.some((m) => m.profileId === id);
        const pendingMatchId = state.pendingMatchId && stillMatched(state.pendingMatchId) ? state.pendingMatchId : null;
        set({
          others: s.others,
          likedMe: s.likedMe,
          matches: withMissing,
          pendingMatchId: pendingMatchId ?? added[0] ?? null,
          unmatched,
          ...(fresh.length
            ? {
                swipes,
                messages,
                seenMatches: state.seenMatches.filter((id) => !ended.includes(id) || stillMatched(id)),
                unmatchedAt: { ...state.unmatchedAt, ...Object.fromEntries(fresh.map((u) => [u.profileId, u.at])) },
              }
            : {}),
        });
        sendUnmatches(set, unmatched);
      },

      receiveMessages: (profileId, msgs) => {
        // An answer that was still on its way when the match ended is dropped.
        if (!get().matches.some((m) => m.profileId === profileId)) return;
        const cur = get().messages[profileId] ?? [];
        const merged = mergeMessages(cur, msgs);
        if (merged.length === cur.length) return;
        set((s) => ({ messages: { ...s.messages, [profileId]: merged } }));
      },

      clearPendingMatch: () => set({ pendingMatchId: null }),

      saveProfileChecked: async (p) => {
        await writeProfile(set, get, p);
      },

      loadDemoProfile: () => {
        if (cloudConfigured) return; // never touches a real (signed-in) account
        // Also gives the offline demo a realistic set of matches (recent and old, with and without chats), skipping anyone
        // already matched, swiped or unmatched so restoring the sample profile never overwrites real demo activity.
        const { matches, messages, swipes, unmatched } = get();
        const demo = demoMatches();
        const taken = new Set([...matches.map((m) => m.profileId), ...Object.keys(swipes), ...unmatched]);
        const add = demo.matches.filter((m) => !taken.has(m.profileId));
        set({
          me: demoProfile(),
          languagesDirty: false,
          matches: [...matches, ...add],
          messages: { ...Object.fromEntries(add.flatMap((m) => (demo.messages[m.profileId] ? [[m.profileId, demo.messages[m.profileId]]] : []))), ...messages },
        });
      },

      saveProfile: (p) => {
        // The local part of writeProfile runs synchronously, so the result is known here.
        void writeProfile(set, get, p).catch((e) => console.warn('[cloud] profile write failed', e));
        return get().me === p;
      },

      swipe: (profileId, dir) => {
        const { me, swipes, matches, swipeDay } = get();
        if (!me || swipes[profileId] || waitingUnmatch(get().unmatched).includes(profileId)) return false;
        const day = swipeDay.date === swipeDate() ? swipeDay : { date: swipeDate(), count: 0 };
        const demo = SEED_PROFILES.find((x) => x.id === profileId);
        const real = !demo && get().others.some((x) => x.id === profileId);
        const matched = dir === 'like' && (demo ? demoLikesBack(me, demo) : real && isMutualLike(get().likedMe, profileId));
        set({
          swipes: { ...swipes, [profileId]: dir },
          swipeDay: { date: day.date, count: day.count + 1 },
          matches: matched ? [{ profileId, createdAt: Date.now() }, ...matches] : matches,
        });
        void pushSwipe(profileId, dir, matched, real).then((late) => {
          // The other user liked me after my last refresh: the match was just created.
          if (!late || get().matches.some((m) => m.profileId === profileId)) return;
          set((s) => ({ matches: [{ profileId, createdAt: Date.now() }, ...s.matches], pendingMatchId: s.pendingMatchId ?? profileId }));
        });
        return matched;
      },

      sendMessage: (profileId, text, from = 'me') => {
        // A demo reply that was still on its way when the match ended is dropped.
        if (from !== 'me' && !get().matches.some((m) => m.profileId === profileId)) return;
        const msg: Message = { id: crypto.randomUUID(), from, text, ts: Date.now() };
        set((s) => ({
          messages: { ...s.messages, [profileId]: [...(s.messages[profileId] ?? []), msg] },
        }));
        void pushMessage(profileId, msg);
      },

      unmatch: (profileId) => {
        if (!cloudConfigured) leaveDemoGroupsWith(profileId);
        set((s) => ({
          matches: s.matches.filter((m) => m.profileId !== profileId),
          seenMatches: s.seenMatches.filter((id) => id !== profileId),
          messages: without(s.messages, [profileId]),
          swipes: without(s.swipes, [profileId]),
          likedMe: s.likedMe.filter((id) => id !== profileId),
          unmatched: s.unmatched.includes(profileId) ? s.unmatched : [...s.unmatched, profileId],
          pendingMatchId: s.pendingMatchId === profileId ? null : s.pendingMatchId,
        }));
        sendUnmatches(set, [profileId]);
      },

      markMatchesSeen: () =>
        set((s) => {
          const unseen = s.matches.map((m) => m.profileId).filter((id) => !s.seenMatches.includes(id));
          return unseen.length ? { seenMatches: [...s.seenMatches, ...unseen] } : s;
        }),

      swipesLeft: () => {
        const { premium, swipeDay } = get();
        if (premium) return Infinity;
        const used = swipeDay.date === swipeDate() ? swipeDay.count : 0;
        return Math.max(0, FREE_SWIPES_PER_DAY - used);
      },

      setPremium: (v) => set({ premium: v }),

      reset: () =>
        set({ owner: null, me: null, swipes: {}, matches: [], seenMatches: [], messages: {}, swipeDay: { date: swipeDate(), count: 0 }, premium: false, others: [], likedMe: [], pendingMatchId: null, unmatched: [], unmatchedAt: {}, languagesDirty: false, languagesAware: false, profileDirty: false, saveProblem: null, detailsAware: false }),
    }),
    { name: 'shutafit-v1', storage: createJSONStorage(() => safeStorage(localStorage)), version: 1, migrate: migrateAnswers },
  ),
);

export type { Candidate };

/** The swipe deck: demo + real users, hard-filtered, not yet swiped, best score first. */
export function buildDeck(me: Profile, swipes: Record<string, SwipeDir>, others: Profile[] = []): Candidate[] {
  const waiting = waitingUnmatch(useApp.getState().unmatched);
  return buildDeckFrom(mergePool(SEED_PROFILES, others, cloudUser()).filter((p) => !waiting.includes(p.id)), me, swipes);
}

/** Profile by id: demo profiles first, then real users loaded from the database. */
export function getProfile(id: string): Profile | undefined {
  return SEED_PROFILES.find((p) => p.id === id) ?? useApp.getState().others.find((p) => p.id === id);
}

/** True for a real signed-in user (no simulated replies / like-backs). */
export function isRealUser(id: string): boolean {
  return !SEED_PROFILES.some((p) => p.id === id);
}

/** Demo auto-replies, in the language the user is using when they send the message. */
export function randomReply(hasGaps: boolean, lang: Lang = 'he'): string {
  const keys: MessageKey[] = ['demo.reply1', 'demo.reply2', 'demo.reply3', 'demo.reply4', ...(hasGaps ? (['demo.gapReply'] as MessageKey[]) : [])];
  return translate(lang, keys[Math.floor(Math.random() * keys.length)]);
}
