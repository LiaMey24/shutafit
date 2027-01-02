import { create } from 'zustand';
import { auth, cloudConfigured } from '../lib/neon';
import { cloudIdle, loadCloudState, registerLogin, setCloudUser } from '../store/cloud';
import { useApp } from '../store/useApp';
import { translate, type Lang, type MessageKey } from '../i18n';
import { awaitsVerification, codeUnchecked, isUnverified, passwordChecked } from './emailVerification';
import { check, serverCode } from './passwordReset';

export interface AuthUser {
  id: string;
  email: string;
  name: string;
}

/**
 * loading: checking for an existing session · syncing: logged in, loading data from the database ·
 * failed: logged in, but the load failed and this browser has no profile to show.
 */
type Status = 'loading' | 'out' | 'syncing' | 'failed' | 'in';

/** How long logging out waits for changes that are still on their way. */
const LOGOUT_WAIT_MS = 8000;

/** verify: the login service wants the email address verified before it signs the person in. */
type Entry = 'in' | 'verify';

interface AuthState {
  status: Status;
  user: AuthUser | null;
  init: () => Promise<void>;
  signIn: (email: string, password: string) => Promise<Entry>;
  signUp: (name: string, email: string, password: string) => Promise<Entry>;
  /** After the code was accepted: signs in with the password typed on the login screen. */
  finishVerification: (email: string, password: string) => Promise<'in' | 'signInAgain' | 'otherPassword'>;
  /** Logging out is waiting for changes to be saved. */
  leaving: boolean;
  /** Logging out stopped because a change cannot be saved: components/LogoutStatus asks what to do. */
  unsaved: boolean;
  stay: () => void;
  /** Loads the data again after a failed load. */
  reload: () => Promise<void>;
  /** Without `force`, stays logged in and answers 'unsaved' when a profile change cannot be saved. */
  signOut: (force?: boolean) => Promise<'out' | 'unsaved'>;
}

/** Maps SDK errors to a dictionary key (never reveals whether an email exists). */
export function authErrorKey(e: unknown): MessageKey {
  // The client library renames some codes and keeps the original under `error`.
  const failure = e as { code?: string; error?: { code?: string } } | null;
  const code = `${failure?.code ?? ''} ${failure?.error?.code ?? ''}`.toLowerCase();
  const msg = String((e as { message?: string })?.message ?? '').toLowerCase();
  const has = (s: string) => code.includes(s) || msg.includes(s);
  if (has('invalid') && (has('credential') || has('password') || has('email'))) return 'login.errBadCredentials';
  if (has('exist') || has('already')) return 'login.errCannotSignUp';
  if (has('password_too_long') || has('password too long')) return 'reset.errPasswordLong';
  if (has('short') || has('password_too')) return 'login.errPasswordShort';
  if (has('network') || has('fetch') || has('failed')) return 'login.errNetwork';
  return 'login.errGeneric';
}

/** The message in a given language (Hebrew by default). */
export function authErrorMessage(e: unknown, lang: Lang = 'he'): string {
  return translate(lang, authErrorKey(e));
}

/** `resumed`: the browser was already logged in, nobody typed a password now. */
async function enter(set: (p: Partial<AuthState>) => void, u: AuthUser, resumed = false) {
  // A session can end without a logout: never show or upload the previous person's data here.
  useApp.getState().claim(u.id, resumed);
  set({ user: u, status: 'syncing' });
  setCloudUser(u.id);
  try {
    await registerLogin(u.name);
    const cloud = await loadCloudState(u.id);
    const app = useApp.getState();
    if (!cloud.me && app.me) {
      // My profile is on this device but never reached the database: upload it (a failure is shown and retried).
      await app.saveProfileChecked(app.me).catch((e) => console.warn('[cloud] profile write failed', e));
    } else {
      app.hydrate(cloud);
    }
  } catch (e) {
    console.warn('[cloud] sync failed, using local data', e);
    // With nothing to show, an empty questionnaire would be saved over the stored profile.
    if (!useApp.getState().me) return set({ status: 'failed' });
    useApp.getState().retryProfile();
  }
  set({ status: 'in' });
}

async function currentUser(): Promise<AuthUser | null> {
  const res = await auth.getSession();
  const user = res.data?.user;
  if (!res.data?.session || !user) return null;
  return { id: user.id, email: user.email, name: user.name || user.email.split('@')[0] };
}

export const useAuth = create<AuthState>()((set, get) => ({
  status: cloudConfigured ? 'loading' : 'in',
  user: null,
  leaving: false,
  unsaved: false,
  stay: () => set({ unsaved: false }),

  init: async () => {
    if (!cloudConfigured) return;
    try {
      if (codeUnchecked()) {
        check(await auth.signOut());
        passwordChecked();
      }
      const u = await currentUser();
      if (u) await enter(set, u, true);
      else set({ status: 'out', user: null });
    } catch {
      set({ status: 'out', user: null });
    }
  },

  signIn: async (email, password) => {
    let res: unknown;
    try {
      res = await auth.signIn.email({ email, password });
    } catch (e) {
      if (isUnverified(e)) return 'verify';
      throw e;
    }
    const u = await currentUser();
    if (!u) {
      if (isUnverified((res as { error?: unknown } | null)?.error)) return 'verify';
      throw new Error('invalid credentials');
    }
    passwordChecked();
    await enter(set, u);
    return 'in';
  },

  signUp: async (name, email, password) => {
    // A code accepted earlier may have left a session nobody checked: it must not count as this sign-up's.
    if (codeUnchecked()) {
      check(await auth.signOut());
      passwordChecked();
    }
    const res = await auth.signUp.email({ name, email, password });
    const u = await currentUser();
    if (!u) {
      if (awaitsVerification(res)) return 'verify';
      throw new Error('sign up failed');
    }
    passwordChecked();
    await enter(set, u);
    return 'in';
  },

  // The code alone may have signed the person in. The password is still checked: an address that somebody else
  // signed up first keeps that person's password, and its owner must not go on using such an account.
  finishVerification: async (email, password) => {
    let result: 'signInAgain' | 'otherPassword' = 'signInAgain';
    try {
      check(await auth.signIn.email({ email, password }));
      const u = await currentUser();
      if (u) {
        passwordChecked();
        await enter(set, u);
        return 'in';
      }
    } catch (e) {
      if (serverCode(e) === 'INVALID_EMAIL_OR_PASSWORD') result = 'otherPassword';
    }
    try {
      check(await auth.signOut());
      passwordChecked();
    } catch {
      // The marker stays, and the next load signs out.
    }
    return result;
  },

  reload: async () => {
    const u = get().user;
    if (u) await enter(set, u, true);
  },

  signOut: async (force = false) => {
    set({ unsaved: false });
    if (!force) {
      set({ leaving: true });
      // Writes still waiting need the session, so they go first. A failed profile save gets one more try.
      useApp.getState().retryProfile();
      await Promise.race([cloudIdle(), new Promise((done) => setTimeout(done, LOGOUT_WAIT_MS))]);
      // Let the last save record its result.
      await new Promise((done) => setTimeout(done, 0));
      if (useApp.getState().profileDirty) {
        set({ leaving: false, unsaved: true });
        return 'unsaved';
      }
    }
    try {
      await auth.signOut();
    } finally {
      setCloudUser(null);
      useApp.getState().reset();
      set({ user: null, status: 'out', leaving: false });
    }
    return 'out';
  },
}));
