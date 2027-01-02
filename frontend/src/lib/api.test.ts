// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest';

const login = vi.hoisted(() => ({ token: '' as string | null }));
vi.mock('./neon', () => ({ apiUrl: 'http://backend.test', getToken: async () => login.token }));

import { api, setApiAccount } from './api';

const tokenOf = (sub: string) => `head.${btoa(JSON.stringify({ sub })).replace(/=+$/, '')}.signature`;

describe('a call to the backend', () => {
  const fetch = vi.fn(async () => new Response('{}'));
  vi.stubGlobal('fetch', fetch);
  afterEach(() => {
    fetch.mockClear();
    setApiAccount(null);
  });

  it('is sent when the token belongs to the account the window shows', async () => {
    setApiAccount('u-1');
    login.token = tokenOf('u-1');
    await api('PUT', '/profile', {});
    expect(fetch).toHaveBeenCalledOnce();
  });

  it('is not sent after somebody else logged in, in another tab', async () => {
    setApiAccount('u-1');
    for (const token of [tokenOf('u-2'), 'not-a-token']) {
      login.token = token;
      await expect(api('PUT', '/profile', {})).rejects.toMatchObject({ status: 401 });
    }
    expect(fetch).not.toHaveBeenCalled();
  });
});
