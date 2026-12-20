import type { AddressInfo } from 'node:net';
import { generateKeyPair, SignJWT } from 'jose';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { createApp } from './app.js';
import { requireUser } from './auth.js';

const AUTH = 'https://auth.example.test/neondb/auth';
let base = '';
let sign: (claims: Record<string, unknown>) => Promise<string>;
let server: ReturnType<ReturnType<typeof createApp>['listen']>;

beforeAll(async () => {
  const { publicKey, privateKey } = await generateKeyPair('EdDSA');
  sign = (claims) =>
    new SignJWT(claims).setProtectedHeader({ alg: 'EdDSA' }).setIssuer('https://auth.example.test').setExpirationTime('5m').sign(privateKey);
  server = createApp(['http://app.example.test'], requireUser(AUTH, async () => publicKey)).listen(0);
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(() => void server.close());

const state = (token?: string) => fetch(`${base}/api/state`, { headers: token ? { Authorization: `Bearer ${token}` } : {} });

it('rejects requests without a valid user token', async () => {
  expect((await state()).status).toBe(401);
  expect((await state('garbage')).status).toBe(401);
  expect((await state(await sign({ sub: 'anon' }))).status).toBe(401);
});

it('only allows the configured frontend origin', async () => {
  const res = await fetch(`${base}/api/state`, { method: 'OPTIONS', headers: { Origin: 'http://evil.example.test' } });
  expect(res.headers.get('access-control-allow-origin')).toBeNull();
});
