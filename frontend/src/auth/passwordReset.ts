import { auth } from '../lib/neon';
import type { MessageKey } from '../i18n';
import { resetRedirectUrl } from './resetLink';

interface AuthFailure {
  status?: number;
  code?: string;
  error?: { status?: number; code?: string };
}

export const status = (e: unknown) => (e as AuthFailure)?.status ?? (e as AuthFailure)?.error?.status;
/** The server's own code: the client library renames some codes, but keeps the original under `error`. */
export const serverCode = (e: unknown) => String((e as AuthFailure)?.error?.code ?? (e as AuthFailure)?.code ?? '').toUpperCase();

/** The client reports some failures by throwing and some in the answer. */
export function check(res: unknown) {
  const error = (res as { error?: unknown } | null)?.error;
  if (error) throw error;
}

/**
 * Asks for a reset email. Returns null when the person should see the "sent" message, otherwise an error.
 * Only failures that do not depend on the address are reported (no connection, too many requests, a site the
 * service does not trust): anything else gets the same answer, so it never tells whether an account exists.
 */
export async function requestReset(email: string): Promise<MessageKey | null> {
  try {
    check(await auth.requestPasswordReset({ email, redirectTo: resetRedirectUrl() }));
    return null;
  } catch (e) {
    const s = status(e);
    if (!s) return 'login.errNetwork';
    if (s === 429) return 'reset.errRate';
    if (s === 403) return 'login.errGeneric';
    return null;
  }
}

export type ResetResult = { ok: true } | { ok: false; badLink: true } | { ok: false; badLink: false; error: MessageKey };

export async function setNewPassword(token: string, newPassword: string): Promise<ResetResult> {
  try {
    check(await auth.resetPassword({ token, newPassword }));
    return { ok: true };
  } catch (e) {
    const code = serverCode(e);
    if (code.includes('TOKEN')) return { ok: false, badLink: true };
    const error: MessageKey = code === 'PASSWORD_TOO_SHORT' ? 'login.errPasswordShort' : code === 'PASSWORD_TOO_LONG' ? 'reset.errPasswordLong' : !status(e) ? 'login.errNetwork' : status(e) === 429 ? 'reset.errRate' : 'login.errGeneric';
    return { ok: false, badLink: false, error };
  }
}
