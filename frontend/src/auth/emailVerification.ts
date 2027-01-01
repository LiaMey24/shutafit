/**
 * Email verification with a code. Whether it is required is decided only in Neon, and the app learns it from
 * the login service's answers: while it is off, a sign-up makes a session and a sign-in is never refused for
 * an unverified address, so nothing here runs. Never look at `emailVerified`: it is false for every account
 * made while verification was off.
 */
import { auth } from '../lib/neon';
import type { MessageKey } from '../i18n';
import { check, serverCode, status } from './passwordReset';

/** The calls for codes. The client has them (its email code plugin), but the adapter's type leaves plugins out. */
interface CodeCalls {
  sendVerificationOtp: (v: { email: string; type: 'email-verification' }) => Promise<unknown>;
  verifyEmail: (v: { email: string; otp: string }) => Promise<unknown>;
}
const codes = () => (auth as unknown as { emailOtp: CodeCalls }).emailOtp;

/** A sign-in refused only because the address was not verified yet. */
export const isUnverified = (e: unknown) => serverCode(e) === 'EMAIL_NOT_VERIFIED';

/**
 * A sign-up answered with an account but no session: the address has to be verified first. The service answers
 * the same for an address that already has an account. Look at it only after no session was found.
 */
export function awaitsVerification(res: unknown): boolean {
  const data = (res as { data?: { token?: unknown; user?: unknown } | null } | null)?.data;
  return !!data?.user && !data.token;
}

const failure = (e: unknown): MessageKey => (!status(e) ? 'login.errNetwork' : status(e) === 429 ? 'reset.errRate' : 'login.errGeneric');

/** Emails a new code. Returns null on success, otherwise the message to show. */
export async function sendCode(email: string): Promise<MessageKey | null> {
  try {
    check(await codes().sendVerificationOtp({ email, type: 'email-verification' }));
    return null;
  } catch (e) {
    return failure(e);
  }
}

/** Checks the code from the email. Returns null when the address is now verified, otherwise the message to show. */
export async function confirmCode(email: string, otp: string): Promise<MessageKey | null> {
  try {
    check(await codes().verifyEmail({ email, otp }));
    return null;
  } catch (e) {
    const code = serverCode(e);
    if (code === 'INVALID_OTP') return 'verify.errCode';
    if (code === 'OTP_EXPIRED') return 'verify.errExpired';
    if (code === 'TOO_MANY_ATTEMPTS') return 'verify.errAttempts';
    return failure(e);
  }
}
