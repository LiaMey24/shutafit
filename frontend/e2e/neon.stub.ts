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
  // Change password: "Wrong-pass1" is a wrong current password, "Offline-pass1" a lost connection.
  // The call is kept in memory only, so that a test can see that no password reaches storage.
  changePassword: async (v: { currentPassword: string; newPassword: string; revokeOtherSessions?: boolean }) => {
    if (v.currentPassword === 'Offline-pass1') throw new TypeError('Failed to fetch');
    if (v.currentPassword === 'Wrong-pass1') throw { status: 401, code: 'invalid_credentials', error: { code: 'INVALID_PASSWORD', status: 400 } };
    (window as unknown as { e2ePasswordChange: typeof v }).e2ePasswordChange = v;
    return { data: { token: null }, error: null };
  },
  // Password reset: no email is sent. The request is recorded, and only the token "good-token" is accepted.
  requestPasswordReset: async (v: { email: string; redirectTo: string }) => {
    localStorage.setItem('e2e-reset-request', JSON.stringify(v));
    if (v.email.startsWith('offline@')) throw new TypeError('Failed to fetch');
    if (v.email.startsWith('ratelimit@')) throw { status: 429 };
    return { data: { status: true }, error: null };
  },
  resetPassword: async (v: { token: string; newPassword: string }) => {
    if (v.token !== 'good-token') throw { status: 400, error: { code: 'INVALID_TOKEN' } };
    localStorage.setItem('e2e-new-password', v.newPassword);
    return { data: { status: true }, error: null };
  },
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
