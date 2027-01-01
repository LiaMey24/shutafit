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

// Email verification "required", only for addresses that start with "verify-" or "taken-"; every other address
// behaves as with verification off. The code is "123456", "000000" has expired, anything else is wrong.
// A "taken-" address already has an account with another password. "verify-offline-": sending a code at
// sign-in fails once. "verify-again-": after the code, signing in fails.
const needsCode = (email: string) => /^(verify|taken)-/.test(email);
const account = (email: string): { password: string; name: string; verified: boolean } | null =>
  JSON.parse(localStorage.getItem(`e2e-account:${email}`) ?? 'null');
const saveAccount = (email: string, value: object) => localStorage.setItem(`e2e-account:${email}`, JSON.stringify(value));
const countCode = () => localStorage.setItem('e2e-codes-sent', String(Number(localStorage.getItem('e2e-codes-sent') ?? 0) + 1));
const refuse = (status: number, code: string) => ({ status, code: code.toLowerCase(), error: { code, status } });

export const auth = {
  getSession: async () => ({ data: current() ? { session: {}, user: current()! } : null }),
  signUp: {
    email: async (v: { email: string; name: string; password: string }) => {
      if (!needsCode(v.email)) return void enter(v.email, v.name);
      // The same answer for a taken address, which gets no code.
      if (v.email.startsWith('verify-') && !account(v.email)) {
        saveAccount(v.email, { password: v.password, name: v.name, verified: false });
        countCode();
      }
      return { data: { token: null, user: { email: v.email } }, error: null };
    },
  },
  signIn: {
    email: async (v: { email: string; password: string }) => {
      if (!needsCode(v.email)) return void enter(v.email, v.email.split('@')[0]);
      const found = account(v.email);
      if (!found || found.password !== v.password) throw refuse(401, 'INVALID_EMAIL_OR_PASSWORD');
      if (!found.verified) throw refuse(403, 'EMAIL_NOT_VERIFIED');
      if (v.email.startsWith('verify-again-')) throw refuse(500, 'INTERNAL_ERROR');
      enter(v.email, found.name);
    },
  },
  emailOtp: {
    sendVerificationOtp: async (v: { email: string }) => {
      if (v.email.startsWith('verify-offline-') && !localStorage.getItem('e2e-send-failed')) {
        localStorage.setItem('e2e-send-failed', '1');
        throw new TypeError('Failed to fetch');
      }
      countCode();
      return { data: { success: true }, error: null };
    },
    // As with "auto sign in after verification": the right code also makes a session.
    verifyEmail: async (v: { email: string; otp: string }) => {
      if (v.otp === '000000') throw refuse(400, 'OTP_EXPIRED');
      if (v.otp !== '123456') throw refuse(400, 'INVALID_OTP');
      const found = account(v.email) ?? { password: 'Somebody-else-1', name: 'Somebody', verified: false };
      saveAccount(v.email, { ...found, verified: true });
      enter(v.email, found.name);
      return { data: { status: true }, error: null };
    },
  },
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
