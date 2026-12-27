// Stands in for src/lib/neon.ts in end-to-end tests only (see e2e.vite.config.ts).
export const apiUrl = 'http://127.0.0.1:3198';
export const cloudConfigured = true;

interface User {
  id: string;
  email: string;
  name: string;
}
const KEY = 'e2e-user';
const current = (): User | null => JSON.parse(localStorage.getItem(KEY) ?? 'null');
const enter = (email: string, name: string) =>
  localStorage.setItem(KEY, JSON.stringify({ id: `u-${email.split('@')[0]}`, email, name }));

export const auth = {
  getSession: async () => ({ data: current() ? { session: {}, user: current()! } : null }),
  signUp: { email: async (v: { email: string; name: string }) => enter(v.email, v.name) },
  signIn: { email: async (v: { email: string }) => enter(v.email, v.email.split('@')[0]) },
  signOut: async () => localStorage.removeItem(KEY),
};

export async function getToken(): Promise<string | null> {
  const user = current();
  if (!user) return null;
  const res = await fetch('http://127.0.0.1:3199/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(user),
  });
  return ((await res.json()) as { token: string }).token;
}
