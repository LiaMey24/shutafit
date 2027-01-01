// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { changePassword } from './changePassword';

const api = vi.hoisted(() => ({ changePassword: vi.fn() }));
vi.mock('../lib/neon', () => ({ auth: api }));

beforeEach(() => {
  api.changePassword.mockReset();
});

describe('changing the password', () => {
  it('sends both passwords and signs out the other devices', async () => {
    api.changePassword.mockResolvedValue({ data: {}, error: null });
    expect(await changePassword('Old-pass1', 'New-pass1')).toEqual({ ok: true });
    expect(api.changePassword).toHaveBeenCalledWith({ currentPassword: 'Old-pass1', newPassword: 'New-pass1', revokeOtherSessions: true });
  });

  it('knows a wrong current password, also when the client renamed the code', async () => {
    const wrong = { ok: false, wrongCurrent: true, error: 'changePassword.errWrongCurrent' };
    // The real client's shape: 401 on top, the service's 400 and code underneath.
    api.changePassword.mockRejectedValue({ status: 401, code: 'invalid_credentials', error: { code: 'INVALID_PASSWORD', status: 400 } });
    expect(await changePassword('a', 'b')).toEqual(wrong);
    api.changePassword.mockResolvedValue({ data: null, error: { status: 400, code: 'INVALID_PASSWORD' } });
    expect(await changePassword('a', 'b')).toEqual(wrong);
  });

  it.each([
    [new TypeError('Failed to fetch'), 'login.errNetwork'],
    [{ status: 401 }, 'changePassword.errSession'],
    [{ status: 429 }, 'reset.errRate'],
    [{ status: 400, error: { code: 'PASSWORD_TOO_SHORT' } }, 'login.errPasswordShort'],
    [{ status: 400, error: { code: 'PASSWORD_TOO_LONG' } }, 'reset.errPasswordLong'],
    [{ status: 500 }, 'login.errGeneric'],
  ])('says what went wrong (%o)', async (failure, error) => {
    api.changePassword.mockRejectedValue(failure);
    expect(await changePassword('a', 'b')).toEqual({ ok: false, wrongCurrent: false, error });
  });
});
