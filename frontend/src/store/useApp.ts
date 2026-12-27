import { toHobbies, toMusic, toShows, toWeekends } from '../data/questions';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { DEMO_REPLIES, SEED_PROFILES } from '../data/seedProfiles';
import { matchScore } from '../matching/score';
import { cloudUser, pushMatch, pushMessage, pushProfile, pushSwipe, setProfileSource, type CloudState } from './cloud';
import { buildDeckFrom, isMutualLike, mergeMatches, mergeMessages, mergePool, missingMatches, type Candidate } from './deck';
import { clearOutbox, configureOutbox } from './outbox';
import { lastWriteOk, safeStorage } from './safeStorage';
import type { Match, Message, Profile, SwipeDir } from '../types';

/** Free tier: swipes per day (spec §9). */
export const FREE_SWIPES_PER_DAY = 10;

const STORAGE_KEY = 'shutafit-v1';

const today = () => new Date().toISOString().slice(0, 10);

interface AppState {
  me: Profile | null;
  swipes: Record<string, SwipeDir>;
  matches: Match[];
  messages: Record<string, Message[]>;
  swipeDay: { date: string; count: number };
  premium: boolean;
  /** Other real users' profiles (from the database). */
  others: Profile[];
  /** Ids of users who liked me. */
  likedMe: string[];
  /** A real match the user has not seen yet (shown as the MATCH! screen). */
  pendingMatchId: string | null;
  /** Ids I unmatched. The database has no delete policy for matches, so the refresh must not bring them back. */
  unmatched: string[];

  /** Replaces local state with what the database holds for the logged-in user. */
  hydrate: (c: CloudState) => void;
  /** Applies a periodic refresh: other users, who liked me, matches (also creates missing matches). */
  applySocial: (s: { others: Profile[]; likedMe: string[]; matches: Match[] }) => void;
  receiveMessages: (profileId: string, msgs: Message[]) => void;
  clearPendingMatch: () => void;
  /** Returns false when the profile was stored nowhere: the browser storage is full and there is no login. */
  saveProfile: (p: Profile) => boolean;
  /** Records a swipe; returns true when it created a mutual match. */
  swipe: (profileId: string, dir: SwipeDir) => boolean;
  sendMessage: (profileId: string, text: string, from?: string) => void;
  /** Removes a match and its chat. The swipe stays, so they don't return to the deck. */
  unmatch: (profileId: string) => void;
  swipesLeft: () => number;
  setPremium: (v: boolean) => void;
  reset: () => void;
}

/** Demo users like back more often when the match score is high. */
function demoLikesBack(me: Profile, other: Profile): boolean {
  const score = matchScore(me, other).total;
  const chance = Math.min(0.9, Math.max(0.15, (score - 40) / 50));
  return Math.random() < chance;
}

/** Version 1: the weekend answer became a list, and the weekend, hobby, TV and music options changed. */
function migrateAnswers(persisted: unknown): AppState {
  const state = persisted as AppState;
  const fix = (p: Profile): Profile => ({ ...p, personality: { ...p.personality, weekend: toWeekends(p.personality.weekend), shows: toShows(p.personality.shows), hobbies: toHobbies(p.personality.hobbies), music: toMusic(p.personality.music) } });
  return { ...state, me: state.me && fix(state.me), others: (state.others ?? []).map(fix) };
}

export const useApp = create<AppState>()(
  persist(
    (set, get) => ({
      me: null,
      swipes: {},
      matches: [],
      messages: {},
      swipeDay: { date: today(), count: 0 },
      premium: false,
      others: [],
      likedMe: [],
      pendingMatchId: null,
      unmatched: [],

      hydrate: (c) => {
        const { unmatched, me: local } = get();
        // gender / moveIn are local-only fields (no DB column): keep them across the login sync.
        const me = c.me ? { ...c.me, gender: c.me.gender ?? local?.gender, moveIn: c.me.moveIn ?? local?.moveIn } : null;
        set({ me, swipes: c.swipes, matches: c.matches.filter((m) => !unmatched.includes(m.profileId)), messages: c.messages, others: c.others, likedMe: c.likedMe, pendingMatchId: null });
      },

      applySocial: (s) => {
        const { swipes, matches, pendingMatchId, unmatched } = get();
        const merged = mergeMatches(matches, s.matches.filter((m) => !unmatched.includes(m.profileId)));
        // A like I sent that was liked back, but no match row yet: create it (not for people I unmatched).
        const missing = missingMatches(swipes, s.likedMe, merged.matches).filter((id) => !unmatched.includes(id));
        const now = Date.now();
        const withMissing = [...missing.map((profileId) => ({ profileId, createdAt: now })), ...merged.matches];
        for (const id of missing) void pushMatch(id);
        const added = [...merged.added, ...missing];
        set({
          others: s.others,
          likedMe: s.likedMe,
          matches: withMissing,
          pendingMatchId: pendingMatchId ?? added[0] ?? null,
        });
      },

      receiveMessages: (profileId, msgs) => {
        const cur = get().messages[profileId] ?? [];
        const merged = mergeMessages(cur, msgs);
        if (merged.length === cur.length) return;
        set((s) => ({ messages: { ...s.messages, [profileId]: merged } }));
      },

      clearPendingMatch: () => set({ pendingMatchId: null }),

      saveProfile: (p) => {
        set({ me: p });
        const stored = lastWriteOk() || cloudUser() !== null;
        void pushProfile();
        return stored;
      },

      swipe: (profileId, dir) => {
        const { me, swipes, matches, swipeDay } = get();
        if (!me || swipes[profileId]) return false;
        const day = swipeDay.date === today() ? swipeDay : { date: today(), count: 0 };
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
        const msg: Message = { id: crypto.randomUUID(), from, text, ts: Date.now() };
        set((s) => ({
          messages: { ...s.messages, [profileId]: [...(s.messages[profileId] ?? []), msg] },
        }));
        void pushMessage(profileId, msg);
      },

      unmatch: (profileId) =>
        set((s) => {
          const { [profileId]: _removed, ...messages } = s.messages;
          return {
            matches: s.matches.filter((m) => m.profileId !== profileId),
            messages,
            unmatched: s.unmatched.includes(profileId) ? s.unmatched : [...s.unmatched, profileId],
            pendingMatchId: s.pendingMatchId === profileId ? null : s.pendingMatchId,
          };
        }),

      swipesLeft: () => {
        const { premium, swipeDay } = get();
        if (premium) return Infinity;
        const used = swipeDay.date === today() ? swipeDay.count : 0;
        return Math.max(0, FREE_SWIPES_PER_DAY - used);
      },

      setPremium: (v) => set({ premium: v }),

      reset: () => {
        clearOutbox();
        set({ me: null, swipes: {}, matches: [], messages: {}, swipeDay: { date: today(), count: 0 }, premium: false, others: [], likedMe: [], pendingMatchId: null, unmatched: [] });
      },
    }),
    { name: STORAGE_KEY, storage: createJSONStorage(() => safeStorage(localStorage)), version: 1, migrate: migrateAnswers },
  ),
);

/** The profile in the shared storage: another tab may have saved it after this one was loaded. */
const storedMe = () => (JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null') as { state?: Partial<AppState> } | null)?.state?.me ?? null;
setProfileSource(() => useApp.getState().me ?? storedMe());
configureOutbox({
  reloadProfile: () => {
    const me = storedMe();
    if (me) useApp.setState({ me });
  },
});

export type { Candidate };

/** The swipe deck: demo + real users, hard-filtered, not yet swiped, best score first. */
export function buildDeck(me: Profile, swipes: Record<string, SwipeDir>, others: Profile[] = []): Candidate[] {
  return buildDeckFrom(mergePool(SEED_PROFILES, others, cloudUser()), me, swipes);
}

/** Profile by id: demo profiles first, then real users loaded from the database. */
export function getProfile(id: string): Profile | undefined {
  return SEED_PROFILES.find((p) => p.id === id) ?? useApp.getState().others.find((p) => p.id === id);
}

/** True for a real signed-in user (no simulated replies / like-backs). */
export function isRealUser(id: string): boolean {
  return !SEED_PROFILES.some((p) => p.id === id);
}

const GAP_REPLY = 'ראיתי שיש לנו כמה נקודות לתאם, בוא/י נדבר עליהן בכנות';

export function randomReply(hasGaps: boolean): string {
  const pool = hasGaps ? [...DEMO_REPLIES, GAP_REPLY] : DEMO_REPLIES;
  return pool[Math.floor(Math.random() * pool.length)];
}
