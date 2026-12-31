// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import { authErrorKey } from './useAuth';

vi.mock('../lib/neon', () => ({ auth: {}, cloudConfigured: false }));

describe('password length errors from the login service', () => {
  it.each([
    [{ code: 'PASSWORD_TOO_LONG' }, 'reset.errPasswordLong'],
    [{ code: 'validation_failed', error: { code: 'PASSWORD_TOO_LONG' } }, 'reset.errPasswordLong'],
    [{ message: 'Password too long' }, 'reset.errPasswordLong'],
    [{ code: 'PASSWORD_TOO_SHORT' }, 'login.errPasswordShort'],
  ])('%o', (error, key) => {
    expect(authErrorKey(error)).toBe(key);
  });
});
