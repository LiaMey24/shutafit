import { create } from 'zustand';
import { auth, cloudConfigured } from '../lib/neon';
import { loadCloudState, pushProfile, registerLogin, setCloudUser } from '../store/cloud';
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
  signOut: () => Promise<void>;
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
      // My profile is on this device but never reached the database: upload it.
      await pushProfile(app.me);
    } else {
      app.hydrate(cloud);
    }
  } catch (e) {
    console.warn('[cloud] sync failed, using local data', e);
  }
  set({ status: 'in' });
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

  signOut: async () => {
    try {
      await auth.signOut();
    } finally {
      setCloudUser(null);
      useApp.getState().reset();
      set({ user: null, status: 'out' });
    }
  },
}));
