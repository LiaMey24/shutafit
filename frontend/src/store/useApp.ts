import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { demoMatches } from '../data/demoMatches';
import { toHobbies, toMusic, toShows, toWeekends } from '../data/questions';
import { SEED_PROFILES } from '../data/seedProfiles';
import { normalizeLanguages } from '../data/languages';
import { currentMoveIn } from '../data/moveIn';
import { demoProfile } from '../data/demoProfile';
import { cloudConfigured } from '../lib/neon';
import { translate, type Lang, type MessageKey } from '../i18n';
import { livingScore } from '../matching/score';
import { cloudUser, pushMatch, pushMessage, pushProfile, pushProfileChecked, pushSwipe, setProfileSource, type CloudState } from './cloud';
import { buildDeckFrom, isMutualLike, mergeMatches, mergeMessages, mergePool, missingMatches, type Candidate } from './deck';
import { configureOutbox, hasUnsavedOf } from './outbox';
import { lastWriteOk, safeStorage } from './safeStorage';
import type { Match, Message, Profile, SwipeDir } from '../types';

/** Free tier: swipes per day (spec §9). */
export const FREE_SWIPES_PER_DAY = 10;

const STORAGE_KEY = 'shutafit-v1';

const today = () => new Date().toISOString().slice(0, 10);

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
  personalityPromptDismissed: boolean;
  dismissPersonalityPrompt: () => void;
  premium: boolean;
  /** Other real users' profiles (from the database). */
  others: Profile[];
  /** Ids of users who liked me. */
  likedMe: string[];
  /** A real match the user has not seen yet (shown as the MATCH! screen). */
  pendingMatchId: string | null;
  /** Ids I unmatched. The database has no delete policy for matches, so the refresh must not bring them back. */
  unmatched: string[];
  /**
   * Spoken-languages sync bookkeeping (see hydrate). `languagesDirty`: my last local change to the
   * selection (including clearing it) has not been confirmed by the database yet, so a login sync must
   * not overwrite it. `languagesAware`: this device has already seen the database's languages column.
   */
  languagesDirty: boolean;
  languagesAware: boolean;
  /** The database already has this device's gender and move-in: it has been read from, or written to (see hydrate). */
  detailsAware: boolean;

  /**
   * Called at login, before the sync: clears local data that belongs to another account. Data without an owner is
   * kept only for a session that was already open (`resumed`), or when this account has unsaved changes; otherwise,
   * after typing a password, it could be anyone's. Never touches the unsaved writes (see outbox.ts).
   */
  claim: (userId: string, resumed: boolean) => void;
  /** Replaces local state with what the database holds for the logged-in user. */
  hydrate: (c: CloudState) => void;
  /** Applies a periodic refresh: other users, who liked me, matches (also creates missing matches). */
  applySocial: (s: { others: Profile[]; likedMe: string[]; matches: Match[] }) => void;
  receiveMessages: (profileId: string, msgs: Message[]) => void;
  clearPendingMatch: () => void;
  /** Returns false, and keeps the previous profile, when it was stored nowhere: the browser storage is full and there is no login. */
  saveProfile: (p: Profile) => boolean;
  /** Offline demo mode only: replace the profile with the sample demo profile (also used to restore it). */
  loadDemoProfile: () => void;
  /**
   * Saves locally first, then waits for the database; rejects when it did not accept the write (the local copy is kept
   * and the write stays queued).
   * Rejects with StorageFullError, and keeps the previous profile, when the profile could be stored nowhere.
   */
  saveProfileChecked: (p: Profile) => Promise<void>;
  /** Records a swipe; returns true when it created a mutual match. */
  swipe: (profileId: string, dir: SwipeDir) => boolean;
  sendMessage: (profileId: string, text: string, from?: string) => void;
  /** Removes a match and its chat. The swipe stays, so they don't return to the deck. */
  unmatch: (profileId: string) => void;
  /** Marks every current match as seen (called when the Matches screen is open). Does not touch createdAt or the New label. */
  markMatchesSeen: () => void;
  swipesLeft: () => number;
  setPremium: (v: boolean) => void;
  reset: () => void;
}

/** Demo users like back more often when the match score is high. */
function demoLikesBack(me: Profile, other: Profile): boolean {
  const score = livingScore(me, other);
  const chance = Math.min(0.9, Math.max(0.15, (score - 40) / 50));
  return Math.random() < chance;
}

/** Version 1: the weekend answer became a list, and the weekend, hobby, TV and music options changed. */
function migrateAnswers(persisted: unknown): AppState {
  const state = persisted as AppState;
  const fix = (p: Profile): Profile => ({ ...p, personality: { ...p.personality, weekend: toWeekends(p.personality.weekend), shows: toShows(p.personality.shows), hobbies: toHobbies(p.personality.hobbies), music: toMusic(p.personality.music) } });
  return { ...state, me: state.me && fix(state.me), others: (state.others ?? []).map(fix) };
}

/** A move-in month that has passed means "flexible" (see currentMoveIn). */
const dropPastMoveIn = (p: Profile): Profile => (p.moveIn === currentMoveIn(p.moveIn) ? p : { ...p, moveIn: undefined });

/** The browser storage is full and there is no login, so nothing was saved. */
export class StorageFullError extends Error {}

/** Whether the latest change reached the browser storage, or will reach the database. */
const stored = () => lastWriteOk() || cloudUser() !== null;

const sameLanguages = (a: string[] | undefined, b: string[] | undefined) => JSON.stringify(normalizeLanguages(a)) === JSON.stringify(normalizeLanguages(b));

/**
 * The local half of saving a profile; the database write goes through the outbox. A changed spoken-languages selection
 * is marked unconfirmed until the database accepted it (see setProfileSource below), even after a reload.
 * False, and nothing changes, when the profile could be stored nowhere.
 */
function saveLocally(set: (p: Partial<AppState>) => void, get: () => AppState, p: Profile): boolean {
  const { me: before, languagesDirty } = get();
  const changed = !sameLanguages(before?.languages, p.languages);
  set({ me: dropPastMoveIn(p), ...(changed ? { languagesDirty: true } : {}) });
  if (stored()) return true;
  set({ me: before, languagesDirty });
  return false;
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
      swipeDay: { date: today(), count: 0 },
      personalityPromptDismissed: false,
      dismissPersonalityPrompt: () => set({ personalityPromptDismissed: true }),
      premium: false,
      others: [],
      likedMe: [],
      pendingMatchId: null,
      unmatched: [],
      languagesDirty: false,
      languagesAware: false,
      detailsAware: false,

      claim: (userId, resumed) => {
        const { owner, reset } = get();
        if (owner === userId) return;
        // Data without an owner is this account's when it still has unsaved changes: clearing it would lose them.
        if (owner || (!resumed && !hasUnsavedOf(userId))) reset();
        set({ owner: userId });
      },

      hydrate: (c) => {
        const { unmatched, me: local, languagesDirty, languagesAware, detailsAware } = get();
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
        // Gender and move-in month. Only reached with nothing unsaved in the outbox (see useAuth), so the database is current.
        let gender = local?.gender;
        let moveIn = currentMoveIn(local?.moveIn);
        let knowsDetails = detailsAware;
        let uploadDetails = false;
        if (c.me && 'gender' in c.me) {
          if (detailsAware) {
            gender = c.me.gender; // the database is the source of truth, including "empty" (cleared elsewhere)
            moveIn = c.me.moveIn;
          } else {
            // First time this device sees the columns: values the database lacks exist only locally. Upload them.
            uploadDetails = (!c.me.gender && !!gender) || (!c.me.moveIn && !!moveIn);
            gender = c.me.gender ?? gender;
            moveIn = c.me.moveIn ?? moveIn;
          }
          knowsDetails = true;
        }
        // conditionPrefs / hostsPartners / lifestyle are local-only fields (no DB column yet): keep them across the login sync.
        const me = c.me
          ? { ...c.me, gender, moveIn, conditionPrefs: local?.conditionPrefs, hostsPartners: local?.hostsPartners, lifestyle: local?.lifestyle, languages }
          : null;
        set({ me, languagesDirty: dirty, languagesAware: aware, detailsAware: knowsDetails, swipes: c.swipes, matches: c.matches.filter((m) => !unmatched.includes(m.profileId)), messages: c.messages, others: c.others, likedMe: c.likedMe, pendingMatchId: null });
        // Upload local-only details, or retry the unconfirmed languages selection.
        if (me && (dirty || uploadDetails)) get().saveProfile(me);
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

      saveProfileChecked: async (p) => {
        if (!saveLocally(set, get, p)) throw new StorageFullError();
        await pushProfileChecked();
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
        if (!saveLocally(set, get, p)) return false;
        void pushProfile();
        return true;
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

      markMatchesSeen: () =>
        set((s) => {
          const unseen = s.matches.map((m) => m.profileId).filter((id) => !s.seenMatches.includes(id));
          return unseen.length ? { seenMatches: [...s.seenMatches, ...unseen] } : s;
        }),

      swipesLeft: () => {
        const { premium, swipeDay } = get();
        if (premium) return Infinity;
        const used = swipeDay.date === today() ? swipeDay.count : 0;
        return Math.max(0, FREE_SWIPES_PER_DAY - used);
      },

      setPremium: (v) => set({ premium: v }),

      reset: () =>
        set({ owner: null, me: null, swipes: {}, matches: [], seenMatches: [], messages: {}, swipeDay: { date: today(), count: 0 }, premium: false, others: [], likedMe: [], pendingMatchId: null, unmatched: [], languagesDirty: false, languagesAware: false, detailsAware: false, personalityPromptDismissed: false }),
    }),
    {
      name: STORAGE_KEY,
      storage: createJSONStorage(() => safeStorage(localStorage)),
      version: 1,
      migrate: migrateAnswers,
      // On every load (not only on a version change): a saved move-in month may have passed since.
      merge: (persisted, current) => {
        const state = { ...current, ...(persisted as Partial<AppState> | undefined) };
        return { ...state, me: state.me && dropPastMoveIn(state.me), others: state.others.map(dropPastMoveIn) };
      },
    },
  ),
);

/** The state in the shared storage: another tab may have saved it after this one was loaded. */
const storedState = () => (JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null') as { state?: Partial<AppState> } | null)?.state;
/** The stored profile, only when it belongs to the same account as the data in this tab. */
const storedProfile = () => {
  const saved = storedState();
  return (saved?.owner ?? null) === useApp.getState().owner ? saved?.me : null;
};
setProfileSource(
  () => useApp.getState().me ?? storedProfile() ?? null,
  (languages, details) => {
    // Once stored, a later empty value in the database means "cleared elsewhere": never upload the old one again.
    if (details) useApp.setState({ detailsAware: true });
    const { me, languagesDirty } = useApp.getState();
    if (languagesDirty && sameLanguages(me?.languages, languages)) useApp.setState({ languagesDirty: false });
  },
);
configureOutbox({
  reloadProfile: () => {
    const saved = storedState();
    if (saved?.me) useApp.setState({ me: dropPastMoveIn(saved.me), languagesDirty: !!saved.languagesDirty, languagesAware: !!saved.languagesAware, detailsAware: !!saved.detailsAware });
  },
});

// Signed out (e.g. an expired login), another tab may sign someone else in and replace the stored data. Follow it, so
// this tab never carries the previous account's data into the next login made here.
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === STORAGE_KEY && !cloudUser()) void useApp.persist.rehydrate();
  });
}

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

/** Demo auto-replies, in the language the user is using when they send the message. */
export function randomReply(hasGaps: boolean, lang: Lang = 'he'): string {
  const keys: MessageKey[] = ['demo.reply1', 'demo.reply2', 'demo.reply3', 'demo.reply4', ...(hasGaps ? (['demo.gapReply'] as MessageKey[]) : [])];
  return translate(lang, keys[Math.floor(Math.random() * keys.length)]);
}
