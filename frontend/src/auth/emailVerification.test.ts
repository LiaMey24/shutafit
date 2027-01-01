// @vitest-environment node
// The installed login client against a fake service: what it throws and returns is what the app reads.
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { auth } from '../lib/neon';
import { confirmCode, sendCode } from './emailVerification';
import { authErrorKey, useAuth } from './useAuth';

vi.mock('../lib/neon', async () => {
  const { createInternalNeonAuth } = await import('@neon/neon-js/auth');
  return { auth: createInternalNeonAuth('http://auth.test/neondb/auth').adapter, cloudConfigured: true };
});
vi.mock('../store/cloud', () => ({ loadCloudState: async () => ({}), pushProfile: async () => {}, registerLogin: async () => {}, setCloudUser: () => {} }));
vi.mock('../store/useApp', () => ({ useApp: { getState: () => ({ me: null, claim: () => {}, hydrate: () => {}, reset: () => {} }) } }));

const user = { id: 'u1', email: 'pat@example.test', name: 'Pat', emailVerified: false };
const session = { session: { id: 's1', token: 'jwt', expiresAt: '2100-01-01T00:00:00.000Z' }, user };
const refusal = (status: number, code: string) => ({ status, body: { code, message: code.toLowerCase().replace(/_/g, ' ') } });

type Answer = { status?: number; body: unknown };
let service: Record<string, Answer>;
let calls: { path: string; body: unknown }[] = [];
const asked = (path: string) => calls.filter((c) => c.path === path);

vi.stubGlobal('fetch', async (input: string | URL, init?: RequestInit) => {
  const path = new URL(String(input)).pathname.replace('/neondb/auth', '');
  calls.push({ path, body: init?.body ? JSON.parse(String(init.body)) : undefined });
  const answer = service[path] ?? { status: 404, body: {} };
  return new Response(JSON.stringify(answer.body), { status: answer.status ?? 200, headers: { 'content-type': 'application/json' } });
});
afterAll(() => {
  vi.unstubAllGlobals();
});

const storage = new Map<string, string>();
vi.stubGlobal('localStorage', {
  getItem: (k: string) => storage.get(k) ?? null,
  setItem: (k: string, v: string) => void storage.set(k, v),
  removeItem: (k: string) => void storage.delete(k),
});
const marked = () => storage.has('shutafit-unchecked-code');

beforeEach(async () => {
  storage.clear();
  service = { '/sign-out': { body: { success: true } } };
  await auth.signOut(); // also empties the client's session cache
  calls = [];
  useAuth.setState({ status: 'out', user: null });
});

describe('while verification is off', () => {
  beforeEach(() => {
    service['/sign-up/email'] = { body: { token: 'session-token', user } };
    service['/sign-in/email'] = { body: { redirect: false, token: 'session-token', user } };
    service['/get-session'] = { body: session };
  });

  it('sign-up enters the app, although the address is not verified', async () => {
    expect(await useAuth.getState().signUp('Pat', user.email, 'Long-enough-1')).toBe('in');
    expect(useAuth.getState().status).toBe('in');
    expect(calls.map((c) => c.path)).toEqual(['/sign-up/email', '/get-session']);
  });

  it('sign-in enters the app', async () => {
    expect(await useAuth.getState().signIn(user.email, 'Long-enough-1')).toBe('in');
    expect(calls.map((c) => c.path)).toEqual(['/sign-in/email', '/get-session']);
  });

  it('a wrong password is still reported as one', async () => {
    service['/sign-in/email'] = refusal(401, 'INVALID_EMAIL_OR_PASSWORD');
    const error = await useAuth.getState().signIn(user.email, 'x').catch((e: unknown) => e);
    expect(authErrorKey(error)).toBe('login.errBadCredentials');
  });

  it('an address that is taken is still reported', async () => {
    service['/sign-up/email'] = refusal(422, 'USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL');
    const error = await useAuth.getState().signUp('Pat', user.email, 'Long-enough-1').catch((e: unknown) => e);
    expect(authErrorKey(error)).toBe('login.errCannotSignUp');
  });
});

describe('while verification is required', () => {
  beforeEach(() => {
    service['/get-session'] = { body: null };
  });

  it('a sign-up without a session asks for the code', async () => {
    service['/sign-up/email'] = { body: { token: null, user } };
    expect(await useAuth.getState().signUp('Pat', user.email, 'Long-enough-1')).toBe('verify');
    expect(useAuth.getState().status).toBe('out');
  });

  it('a sign-in refused for an unverified address asks for the code', async () => {
    service['/sign-in/email'] = refusal(403, 'EMAIL_NOT_VERIFIED');
    expect(await useAuth.getState().signIn(user.email, 'Long-enough-1')).toBe('verify');
  });

  it('asks the service to email a code', async () => {
    service['/email-otp/send-verification-otp'] = { body: { success: true } };
    expect(await sendCode(user.email)).toBeNull();
    expect(asked('/email-otp/send-verification-otp')[0].body).toEqual({ email: user.email, type: 'email-verification' });
  });

  it('says when too many codes were asked for', async () => {
    service['/email-otp/send-verification-otp'] = { status: 429, body: { message: 'Too many requests' } };
    expect(await sendCode(user.email)).toBe('reset.errRate');
  });

  it.each([
    [refusal(400, 'INVALID_OTP'), 'verify.errCode'],
    [refusal(400, 'OTP_EXPIRED'), 'verify.errExpired'],
    [refusal(403, 'TOO_MANY_ATTEMPTS'), 'verify.errAttempts'],
    [{ status: 429, body: {} }, 'reset.errRate'],
    [{ status: 500, body: {} }, 'login.errGeneric'],
  ])('says why a code was refused (%o)', async (answer, key) => {
    service['/email-otp/verify-email'] = answer;
    expect(await confirmCode(user.email, '123456')).toBe(key);
  });

  it('accepts the right code', async () => {
    service['/email-otp/verify-email'] = { body: { status: true, token: 'session-token', user } };
    expect(await confirmCode(user.email, '123456')).toBeNull();
    expect(asked('/email-otp/verify-email')[0].body).toEqual({ email: user.email, otp: '123456' });
  });

  it('enters the app after the code, with the password typed on the form', async () => {
    service['/sign-in/email'] = { body: { redirect: false, token: 'session-token', user } };
    service['/get-session'] = { body: session };
    expect(await useAuth.getState().finishVerification(user.email, 'Long-enough-1')).toBe('in');
    expect(useAuth.getState().status).toBe('in');
    expect(asked('/sign-out')).toHaveLength(0);
  });

  it('a session left by a code whose password was never checked is signed out at the next load', async () => {
    service['/email-otp/verify-email'] = { body: { status: true, token: 'session-token', user } };
    service['/get-session'] = { body: session };
    await confirmCode(user.email, '123456'); // and the tab is closed here
    service['/sign-out'] = { status: 500, body: {} }; // not even when signing out fails at first
    await useAuth.getState().init();
    expect(useAuth.getState().status).toBe('out');
    expect(marked()).toBe(true);
    service['/sign-out'] = { body: { success: true } };
    service['/get-session'] = { body: null };
    await useAuth.getState().init();
    expect(asked('/sign-out')).toHaveLength(2);
    expect(marked()).toBe(false);
  });

  it('a sign-up signs such a session out first, and does not enter it', async () => {
    service['/email-otp/verify-email'] = { status: 500, body: {} };
    await confirmCode(user.email, '123456');
    service['/sign-up/email'] = { body: { token: null, user } };
    service['/get-session'] = { body: null };
    calls = [];
    expect(await useAuth.getState().signUp('Pat', user.email, 'Long-enough-1')).toBe('verify');
    expect(calls.map((c) => c.path)).toEqual(['/sign-out', '/sign-up/email', '/get-session']);
    expect(marked()).toBe(false);
  });

  it('a refused code keeps the marker an earlier try left', async () => {
    service['/email-otp/verify-email'] = { status: 500, body: {} };
    await confirmCode(user.email, '123456');
    service['/email-otp/verify-email'] = refusal(400, 'INVALID_OTP');
    await confirmCode(user.email, '999999');
    expect(marked()).toBe(true);
  });

  it('a load without that marker keeps the session', async () => {
    service['/get-session'] = { body: session };
    await useAuth.getState().init();
    expect(useAuth.getState().status).toBe('in');
    expect(asked('/sign-out')).toHaveLength(0);
  });

  it('a refused code leaves no marker, a lost answer does', async () => {
    service['/email-otp/verify-email'] = refusal(400, 'INVALID_OTP');
    await confirmCode(user.email, '999999');
    expect(marked()).toBe(false);
    service['/email-otp/verify-email'] = { status: 500, body: {} };
    await confirmCode(user.email, '123456');
    expect(marked()).toBe(true);
    service['/sign-in/email'] = { body: { redirect: false, token: 'session-token', user } };
    service['/get-session'] = { body: session };
    await useAuth.getState().signIn(user.email, 'Long-enough-1');
    expect(marked()).toBe(false);
  });

  it.each([
    [refusal(401, 'INVALID_EMAIL_OR_PASSWORD'), 'otherPassword'],
    [{ status: 500, body: {} }, 'signInAgain'],
  ])('does not stay signed in when that password does not sign in (%o)', async (answer, result) => {
    service['/sign-in/email'] = answer;
    service['/get-session'] = { body: session }; // the session the code alone may have made
    expect(await useAuth.getState().finishVerification(user.email, 'Long-enough-1')).toBe(result);
    expect(useAuth.getState().status).toBe('out');
    expect(asked('/sign-out')).toHaveLength(1);
  });
});
