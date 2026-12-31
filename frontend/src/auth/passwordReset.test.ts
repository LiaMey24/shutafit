// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { requestReset, setNewPassword } from './passwordReset';
import { captureResetLink, resetRedirectUrl, resetToken } from './resetLink';

const api = vi.hoisted(() => ({ requestPasswordReset: vi.fn(), resetPassword: vi.fn() }));
vi.mock('../lib/neon', () => ({ auth: api }));

beforeEach(() => {
  vi.stubGlobal('window', { location: { origin: 'https://app.test', pathname: '/' } });
  api.requestPasswordReset.mockReset();
  api.resetPassword.mockReset();
});

describe('asking for a reset link', () => {
  it('sends the address and where to come back to', async () => {
    api.requestPasswordReset.mockResolvedValue({ data: { status: true }, error: null });
    expect(await requestReset('a@b.test')).toBeNull();
    expect(api.requestPasswordReset).toHaveBeenCalledWith({ email: 'a@b.test', redirectTo: 'https://app.test/?reset-password=1' });
  });

  it.each([400, 404, 422, 500])('answers the same when the server says %i, which could depend on the account', async (status) => {
    api.requestPasswordReset.mockRejectedValue({ status });
    expect(await requestReset('a@b.test')).toBeNull();
    api.requestPasswordReset.mockResolvedValue({ data: null, error: { status } });
    expect(await requestReset('a@b.test')).toBeNull();
  });

  it('reports a lost connection, too many requests and an untrusted site', async () => {
    api.requestPasswordReset.mockRejectedValue(new TypeError('Failed to fetch'));
    expect(await requestReset('a@b.test')).toBe('login.errNetwork');
    api.requestPasswordReset.mockRejectedValue({ status: 429 });
    expect(await requestReset('a@b.test')).toBe('reset.errRate');
    api.requestPasswordReset.mockRejectedValue({ status: 403 });
    expect(await requestReset('a@b.test')).toBe('login.errGeneric');
  });
});

describe('setting the new password', () => {
  it('sends the token and the password', async () => {
    api.resetPassword.mockResolvedValue({ data: { status: true }, error: null });
    expect(await setNewPassword('tok', 'password-1')).toEqual({ ok: true });
    expect(api.resetPassword).toHaveBeenCalledWith({ token: 'tok', newPassword: 'password-1' });
  });

  it('knows an expired or used link, also when the client renamed the code', async () => {
    api.resetPassword.mockRejectedValue({ status: 400, code: 'bad_jwt', error: { code: 'INVALID_TOKEN' } });
    expect(await setNewPassword('tok', 'password-1')).toEqual({ ok: false, badLink: true });
  });

  it.each([
    [{ status: 400, error: { code: 'PASSWORD_TOO_SHORT' } }, 'login.errPasswordShort'],
    [{ status: 400, error: { code: 'PASSWORD_TOO_LONG' } }, 'reset.errPasswordLong'],
    [{ status: 429 }, 'reset.errRate'],
    [new TypeError('Failed to fetch'), 'login.errNetwork'],
  ])('keeps the form and says what went wrong (%o)', async (failure, error) => {
    api.resetPassword.mockRejectedValue(failure);
    expect(await setNewPassword('tok', 'password-1')).toEqual({ ok: false, badLink: false, error });
  });
});

describe('the emailed link', () => {
  const open = (search: string) => {
    const replaceState = vi.fn();
    captureResetLink({ search, pathname: '/' }, { replaceState });
    return replaceState;
  };

  it('keeps the token in memory and takes it out of the address', () => {
    expect(open('?reset-password=1&token=abc')).toHaveBeenCalledWith(null, '', '/#/reset-password');
    expect(resetToken()).toBe('abc');
  });

  it('has no token when the service says the link is invalid', () => {
    expect(open('?reset-password=1&error=INVALID_TOKEN')).toHaveBeenCalled();
    expect(resetToken()).toBeNull();
  });

  it('leaves every other address alone', () => {
    expect(open('?token=abc')).not.toHaveBeenCalled();
    expect(resetRedirectUrl({ origin: 'http://localhost:5173', pathname: '/' })).toBe('http://localhost:5173/?reset-password=1');
  });
});
