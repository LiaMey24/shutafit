import { create } from 'zustand';
import { cloudConfigured, neon } from '../lib/neon';
import { loadCloudState, pushProfile, registerLogin, setCloudUser } from '../store/cloud';
import { useApp } from '../store/useApp';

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

/** Maps SDK errors to Hebrew messages (never reveals whether an email exists). */
export function authErrorMessage(e: unknown): string {
  const code = String((e as { code?: string })?.code ?? '').toLowerCase();
  const msg = String((e as { message?: string })?.message ?? '').toLowerCase();
  const has = (s: string) => code.includes(s) || msg.includes(s);
  if (has('invalid') && (has('credential') || has('password') || has('email'))) return 'האימייל או הסיסמה שגויים.';
  if (has('exist') || has('already')) return 'לא ניתן להירשם עם הפרטים האלה. אם כבר יש לך חשבון, אפשר להתחבר.';
  if (has('short') || has('password_too')) return 'הסיסמה קצרה מדי. יש להזין לפחות 8 תווים.';
  if (has('network') || has('fetch') || has('failed')) return 'אין חיבור לשרת. יש לבדוק את החיבור ולנסות שוב.';
  return 'משהו השתבש. נסו שוב בעוד רגע.';
}

async function enter(set: (p: Partial<AuthState>) => void, u: AuthUser) {
  set({ user: u, status: 'syncing' });
  setCloudUser(u.id);
  try {
    await registerLogin(u.id, u.email, u.name);
    const cloud = await loadCloudState(u.id);
    const app = useApp.getState();
    if (!cloud.me && app.me) {
      // Profile created offline before login: upload it to the database.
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
  const res = await neon.auth.getSession();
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
      if (u) await enter(set, u);
      else set({ status: 'out', user: null });
    } catch {
      set({ status: 'out', user: null });
    }
  },

  signIn: async (email, password) => {
    await neon.auth.signIn.email({ email, password });
    const u = await currentUser();
    if (!u) throw new Error('invalid credentials');
    await enter(set, u);
  },

  signUp: async (name, email, password) => {
    await neon.auth.signUp.email({ name, email, password });
    const u = await currentUser();
    if (!u) throw new Error('sign up failed');
    await enter(set, u);
  },

  signOut: async () => {
    try {
      await neon.auth.signOut();
    } finally {
      setCloudUser(null);
      useApp.getState().reset();
      set({ user: null, status: 'out' });
    }
  },
}));
