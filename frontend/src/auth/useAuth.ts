import { create } from 'zustand';
import { auth, cloudConfigured } from '../lib/neon';
import { cloudUser, loadCloudState, pushProfile, registerLogin, setCloudUser } from '../store/cloud';
import { clearOutbox, closeOutbox, configureOutbox, flush, hasUnsaved, openOutbox, outboxOfOther, writeCount } from '../store/outbox';
import { useApp } from '../store/useApp';
import { translate, type Lang, type MessageKey } from '../i18n';

export interface AuthUser {
  id: string;
  email: string;
  name: string;
}

/** loading: checking for an existing session · syncing: logged in, loading data from the database. */
type Status = 'loading' | 'out' | 'syncing' | 'in';

interface AuthState {
  status: Status;
  user: AuthUser | null;
  init: () => Promise<void>;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (name: string, email: string, password: string) => Promise<void>;
  /** Resolves false, and stays signed in, when changes are still unsaved: ask, then call again with `discardUnsaved`. */
  signOut: (discardUnsaved?: boolean) => Promise<boolean>;
  /** The login expired: go to the login screen, keeping the local data and the unsaved changes. */
  loginAgain: () => void;
}

/** Maps SDK errors to a dictionary key (never reveals whether an email exists). */
export function authErrorKey(e: unknown): MessageKey {
  const code = String((e as { code?: string })?.code ?? '').toLowerCase();
  const msg = String((e as { message?: string })?.message ?? '').toLowerCase();
  const has = (s: string) => code.includes(s) || msg.includes(s);
  if (has('invalid') && (has('credential') || has('password') || has('email'))) return 'login.errBadCredentials';
  if (has('exist') || has('already')) return 'login.errCannotSignUp';
  if (has('short') || has('password_too')) return 'login.errPasswordShort';
  if (has('network') || has('fetch') || has('failed')) return 'login.errNetwork';
  return 'login.errGeneric';
}

/** The message in a given language (Hebrew by default). */
export function authErrorMessage(e: unknown, lang: Lang = 'he'): string {
  return translate(lang, authErrorKey(e));
}

/** Longest wait on the loading screen; the sync goes on in the background. Without a local profile there is nothing to show yet. */
const WAIT_MS = { withProfile: 8000, withoutProfile: 25_000 };
const SIGN_OUT_WAIT_MS = 5000;
const atMost = (work: Promise<unknown>, ms: number) => Promise.race([work, new Promise((r) => setTimeout(r, ms))]);

/** Changes on login, logout and demo reset: a load that started before must not be applied. */
let session = 0;
/** The local data still has to be replaced by a fresh copy from the database. */
let stale = false;
let pulling = 0;

/** Replaces the local data with the database copy, unless that would erase changes that are not saved yet. */
async function pull(id: string) {
  stale = true;
  if (pulling === session) return;
  const mine = session;
  pulling = mine;
  try {
    // With unsaved changes: stop here, and onDrained below calls again once they are saved.
    while (!hasUnsaved()) {
      const before = writeCount();
      const cloud = await loadCloudState(id);
      if (mine !== session) return;
      // Something was changed while loading: this copy may miss it.
      if (hasUnsaved() || writeCount() !== before) continue;
      stale = false;
      const app = useApp.getState();
      if (!cloud.me && app.me) {
        // Profile created offline before login: upload it to the database.
        void pushProfile();
        await flush();
        return;
      }
      const { pendingMatchId } = app;
      app.hydrate(cloud);
      // In the middle of use: don't swallow a MATCH! screen that is waiting (unless that match is gone).
      if (useAuth.getState().status === 'in' && cloud.matches.some((m) => m.profileId === pendingMatchId)) useApp.setState({ pendingMatchId });
      return;
    }
  } finally {
    if (pulling === mine) pulling = 0;
  }
}

const syncFailed = (e: unknown) => console.warn('[cloud] sync failed, using local data', e);

configureOutbox({
  onDrained: () => {
    const id = cloudUser();
    if (stale && id) void pull(id).catch(syncFailed);
  },
});

/** Clears the local data; a load that is on its way is ignored. */
export function resetLocal() {
  session++;
  stale = false;
  clearOutbox();
  useApp.getState().reset();
}

/** `resumed`: the browser was already logged in, nobody typed a password now. */
async function enter(set: (p: Partial<AuthState>) => void, u: AuthUser, resumed = false) {
  // The unsaved changes, and so the local data, are another account's: never show or upload them here.
  if (outboxOfOther(u.id)) {
    closeOutbox();
    resetLocal();
  }
  // A session can end without a logout, also with nothing unsaved: never show or upload the previous person's data.
  useApp.getState().claim(u.id, resumed);
  const mine = ++session;
  stale = false;
  openOutbox(u.id);
  setCloudUser(u.id);
  useApp.getState().sendOldUnmatches();
  set({ user: u, status: 'syncing' });
  const sync = async () => {
    void registerLogin(u.name);
    await flush();
    if (mine === session) await pull(u.id);
  };
  await atMost(sync().catch(syncFailed), useApp.getState().me ? WAIT_MS.withProfile : WAIT_MS.withoutProfile);
  if (mine === session) set({ status: 'in' });
}

async function currentUser(): Promise<AuthUser | null> {
  const res = await auth.getSession();
  const user = res.data?.user;
  if (!res.data?.session || !user) return null;
  return { id: user.id, email: user.email, name: user.name || user.email.split('@')[0] };
}

export const useAuth = create<AuthState>()((set) => ({
  status: cloudConfigured ? 'loading' : 'in',
  user: null,

  init: async () => {
    if (!cloudConfigured) return;
    try {
      const u = await currentUser();
      if (u) await enter(set, u, true);
      else set({ status: 'out', user: null });
    } catch {
      set({ status: 'out', user: null });
    }
  },

  signIn: async (email, password) => {
    await auth.signIn.email({ email, password });
    const u = await currentUser();
    if (!u) throw new Error('invalid credentials');
    await enter(set, u);
  },

  signUp: async (name, email, password) => {
    await auth.signUp.email({ name, email, password });
    const u = await currentUser();
    if (!u) throw new Error('sign up failed');
    await enter(set, u);
  },

  signOut: async (discardUnsaved = false) => {
    if (!discardUnsaved && hasUnsaved()) {
      await atMost(flush(), SIGN_OUT_WAIT_MS);
      if (hasUnsaved()) return false;
    }
    try {
      await auth.signOut();
    } finally {
      setCloudUser(null);
      closeOutbox();
      resetLocal();
      set({ user: null, status: 'out' });
    }
    return true;
  },

  loginAgain: () => {
    session++;
    setCloudUser(null);
    set({ user: null, status: 'out' });
  },
}));
