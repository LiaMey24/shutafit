import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import type { RequestHandler } from 'express';
import { afterEach, expect, it } from 'vitest';
import { createApp, type AppOptions } from './app.js';

const limits = { user: 3, failedAuth: 2, health: 2 };
// Stands in for requireUser: "Bearer <id>" is that user, no token is rejected the same way.
const auth: RequestHandler = (req, res, next) => {
  const id = req.headers.authorization?.slice('Bearer '.length);
  if (!id) return next(Object.assign(new Error('unauthorized'), { status: 401 }));
  res.locals.user = { id, email: `${id}@example.test` };
  next();
};

let server: Server;
afterEach(() => void server.close());

/** Starts an app and returns a request function: status of one call, as a user and/or from an address. */
function start(options: AppOptions = {}) {
  server = createApp(['http://app.example.test'], auth, { limits, ...options }).listen(0);
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  return (path: string, { user, ip, headers = {} }: { user?: string; ip?: string; headers?: Record<string, string> } = {}) =>
    fetch(base + path, {
      headers: { ...(user ? { Authorization: `Bearer ${user}` } : {}), ...(ip ? { 'X-Real-IP': ip } : {}), ...headers },
    });
}
// An address with no route behind it: it passes the limits and answers 404, with no database.
const call = '/api/nothing';
const statuses = async (n: number, one: () => Promise<Response>) => {
  const all: number[] = [];
  for (let i = 0; i < n; i++) all.push((await one()).status);
  return all;
};

it('limits each account on its own, whatever address it claims', async () => {
  const get = start({ behindRailway: true });
  let n = 0;
  expect(await statuses(4, () => get(call, { user: 'noa', ip: `203.0.113.${++n}` }))).toEqual([404, 404, 404, 429]);
  // Someone else on the same address is not affected.
  expect((await get(call, { user: 'dan', ip: '203.0.113.4' })).status).toBe(404);
});

it('limits bad tokens per client address and leaves signed-in users on that address alone', async () => {
  const get = start({ behindRailway: true });
  expect(await statuses(3, () => get(call, { ip: '203.0.113.1' }))).toEqual([401, 401, 429]);
  expect((await get(call, { ip: '203.0.113.2' })).status).toBe(401);
  expect((await get(call, { ip: '203.0.113.1', user: 'noa' })).status).toBe(404);
});

it('does not believe X-Real-IP or X-Forwarded-For away from Railway', async () => {
  const get = start();
  let n = 0;
  const forged = () => get(call, { ip: `203.0.113.${++n}`, headers: { 'X-Forwarded-For': `198.51.100.${n}` } });
  expect(await statuses(3, forged)).toEqual([401, 401, 429]);
});

it('ignores X-Forwarded-For on Railway too, and groups one IPv6 network together', async () => {
  const get = start({ behindRailway: true });
  let n = 0;
  const forged = () => get(call, { ip: `2001:db8:1:1::${++n}`, headers: { 'X-Forwarded-For': `198.51.100.${n}` } });
  expect(await statuses(3, forged)).toEqual([401, 401, 429]);
});

it('limits the health check per address', async () => {
  const get = start({ behindRailway: true });
  await statuses(2, () => get('/health', { ip: '203.0.113.1' }));
  expect((await get('/health', { ip: '203.0.113.1' })).status).toBe(429);
  expect((await get('/health', { ip: '203.0.113.2' })).status).not.toBe(429);
});

it('lets the app read a refusal, and sends the security headers', async () => {
  const get = start();
  const headers = { Origin: 'http://app.example.test' };
  await statuses(3, () => get(call, { user: 'noa', headers }));
  const res = await get(call, { user: 'noa', headers });
  expect(res.status).toBe(429);
  expect(res.headers.get('access-control-allow-origin')).toBe('http://app.example.test');
  expect(res.headers.get('content-security-policy')).toContain("default-src 'none'");
  expect(res.headers.get('strict-transport-security')).toBeTruthy();
  expect(res.headers.get('x-content-type-options')).toBe('nosniff');
  expect(res.headers.get('cache-control')).toBe('no-store');
  expect(res.headers.get('x-powered-by')).toBeNull();
});
