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

// With "auto sign in after verification" on, the code alone makes a session, before the password was checked
// (see finishVerification). This marker outlives a closed tab, and the next load signs such a session out.
const UNCHECKED = 'shutafit-unchecked-code';
export function codeUnchecked(): boolean {
  try {
    return localStorage.getItem(UNCHECKED) !== null;
  } catch {
    return false;
  }
}
const markUnchecked = () => {
  try {
    localStorage.setItem(UNCHECKED, '1');
  } catch {
    // No storage: the check right after the code still runs.
  }
};
/** A password was typed and accepted, or the session is gone. */
export function passwordChecked(): void {
  try {
    localStorage.removeItem(UNCHECKED);
  } catch {
    // Nothing was stored.
  }
}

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
  // A marker left by an earlier try stays, whatever this one answers.
  const earlier = codeUnchecked();
  markUnchecked();
  try {
    check(await codes().verifyEmail({ email, otp }));
    return null;
  } catch (e) {
    const code = serverCode(e);
    const refused: MessageKey | null =
      code === 'INVALID_OTP' ? 'verify.errCode' : code === 'OTP_EXPIRED' ? 'verify.errExpired' : code === 'TOO_MANY_ATTEMPTS' ? 'verify.errAttempts' : null;
    // A refused code made no session. After any other failure it may have.
    if (refused && !earlier) passwordChecked();
    return refused ?? failure(e);
  }
}
