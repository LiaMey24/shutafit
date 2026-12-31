import { auth } from '../lib/neon';
import type { MessageKey } from '../i18n';
import { check, serverCode, status } from './passwordReset';

export type ChangeResult = { ok: true } | { ok: false; wrongCurrent: boolean; error: MessageKey };

/** Changes the signed-in account's password and signs out its other devices. Nothing here is logged or kept. */
export async function changePassword(currentPassword: string, newPassword: string): Promise<ChangeResult> {
  try {
    check(await auth.changePassword({ currentPassword, newPassword, revokeOtherSessions: true }));
    return { ok: true };
  } catch (e) {
    const code = serverCode(e);
    const s = status(e);
    if (code === 'INVALID_PASSWORD') return { ok: false, wrongCurrent: true, error: 'changePassword.errWrongCurrent' };
    const error: MessageKey =
      code === 'PASSWORD_TOO_SHORT' ? 'login.errPasswordShort'
      : code === 'PASSWORD_TOO_LONG' ? 'reset.errPasswordLong'
      : !s ? 'login.errNetwork'
      : s === 401 ? 'changePassword.errSession'
      : s === 429 ? 'reset.errRate'
      : 'login.errGeneric';
    return { ok: false, wrongCurrent: false, error };
  }
}
