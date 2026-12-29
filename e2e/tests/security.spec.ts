import { readFileSync } from 'node:fs';
import { expect, test, type APIRequestContext } from '@playwright/test';
import pg from '../../backend/node_modules/pg/lib/index.js';

const PROFILE = { age: 25, max_budget: 3000, areas: ['tlv'], cleanliness: 3, sleep: 3, presence: 3, guests: 3, noise: 3, social_battery: 3, weekend: ['couch'] };
const PHOTO = 'data:image/jpeg;base64,/9j/4AAQ';

async function user(request: APIRequestContext, name: string) {
  const res = await request.post('http://127.0.0.1:3199/token', { data: { id: `u-${name}`, email: `${name}@example.test` } });
  const headers = { Authorization: `Bearer ${(await res.json()).token}` };
  const call = (method: string, path: string, data?: unknown) => request.fetch(`http://127.0.0.1:3198/api${path}`, { method, headers, data });
  await call('PUT', '/me', { name });
  return call;
}

test('private facts stay private, even with direct SQL as a signed-in user', async ({ request }) => {
  const calls = Object.fromEntries(await Promise.all(['s1', 's2', 's3'].map(async (n) => [n, await user(request, n)] as const)));
  for (const n of ['s1', 's2', 's3']) expect((await calls[n]('PUT', '/profile', { ...PROFILE, name: n })).status()).toBe(200);
  await calls.s1('PUT', '/swipes/u-s2', { direction: 'like' });
  expect(await (await calls.s2('PUT', '/swipes/u-s1', { direction: 'like', checkMutual: true })).json()).toEqual({ late: true });
  await calls.s3('PUT', '/swipes/u-s1', { direction: 'pass' });

  const db = new pg.Client({ connectionString: 'postgresql://postgres:local-test-only@127.0.0.1:54329/e2e' });
  await db.connect();
  const as = async (sub: string, sql: string, values: unknown[] = []) => {
    await db.query('begin');
    try {
      await db.query('set local role authenticated');
      await db.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ sub })]);
      return (await db.query(sql, values)).rows;
    } catch (e) {
      return (e as { code?: string }).code;
    } finally {
      await db.query('rollback');
    }
  };
  try {
    // Who matched with whom: only for the two people themselves.
    const matched = "select is_matched('u-s1', 'u-s2') as yes";
    expect(await as('u-s1', matched)).toEqual([{ yes: true }]);
    expect(await as('u-s2', matched)).toEqual([{ yes: true }]);
    expect(await as('u-s3', matched)).toEqual([{ yes: false }]);

    // I see who liked me, not who passed on me; my own passes stay visible to me.
    const swipes = 'select from_profile_id, direction from swipes where to_profile_id = $1';
    expect(await as('u-s1', swipes, ['u-s1'])).toEqual([{ from_profile_id: 'u-s2', direction: 'like' }]);
    expect(await as('u-s3', swipes, ['u-s1'])).toEqual([{ from_profile_id: 'u-s3', direction: 'pass' }]);

    // The database refuses a web address as a photo by itself.
    const photo = "update profiles set photo = $1 where id = 'u-s1' returning id";
    expect(await as('u-s1', photo, ['https://evil.example.test/x.png'])).toBe('23514');
    expect(await as('u-s1', photo, [PHOTO])).toEqual([{ id: 'u-s1' }]);
  } finally {
    await db.end();
  }

  // The same through the API; a match can still chat, and a pass can still be changed to a like.
  expect((await calls.s1('PUT', '/profile', { photo: 'https://evil.example.test/x.png' })).status()).toBe(400);
  expect((await calls.s1('PUT', '/profile', { ...PROFILE, name: 's1', photo: PHOTO })).status()).toBe(200);
  expect((await calls.s1('PUT', '/profile', { ...PROFILE, name: 's1', photo: null })).status()).toBe(200);
  const message = { id: crypto.randomUUID(), peerId: 'u-s2', body: 'hi', sentAt: new Date().toISOString() };
  expect((await calls.s1('POST', '/messages', message)).status()).toBe(200);
  expect((await calls.s3('POST', '/messages', { ...message, id: crypto.randomUUID() })).status()).toBe(403);
  expect((await calls.s3('PUT', '/swipes/u-s1', { direction: 'like' })).status()).toBe(200);
});

test("a new account in the same browser gets nothing of the previous person's data", async ({ page, request }) => {
  const session = (name: string) => JSON.stringify({ id: `u-${name}`, email: `${name}@example.test`, name });
  const stored = () => page.evaluate(() => localStorage.getItem('shutafit-v1') ?? '');
  await page.goto('/#/login');
  await page.evaluate((s) => localStorage.setItem('e2e-user', s), session('first'));
  await page.goto('/#/onboarding');
  await page.reload();
  await expect(page.getByLabel('שם פרטי (חובה)')).toBeVisible();

  // The first person's profile and chat are on the device; then the session ends without a logout.
  // Done from a page without the app, whose polling would write its own copy over this.
  await page.goto('/icon.svg');
  await page.evaluate(() => {
    const saved = JSON.parse(localStorage.getItem('shutafit-v1')!);
    const filters = { maxBudget: 3000, areas: ['tlv'], smokes: false, okWithSmoker: false, hasPet: false, okWithPet: true, keepsKosher: false, kosherIsDealBreaker: false, keepsShabbat: false, shabbatIsDealBreaker: false };
    saved.state.me = { id: 'me', name: 'FirstPerson', age: 25, occupation: '', bio: '', filters, habits: { cleanliness: 3, sleep: 3, presence: 3, guests: 3, noise: 3 }, personality: { socialBattery: 3, weekend: ['trips'], hobbies: ['gaming'], shows: [], music: [] } };
    saved.state.messages = { d1: [{ id: 'x', from: 'd1', text: 'FirstSecret', ts: 1 }] };
    localStorage.setItem('shutafit-v1', JSON.stringify(saved));
    localStorage.removeItem('e2e-user');
  });
  await page.goto('/#/login');
  expect(await stored()).toContain('FirstSecret');
  await page.getByRole('button', { name: 'הרשמה', exact: true }).click();
  await page.getByLabel('שם').fill('second');
  await page.getByLabel('אימייל').fill('second@example.test');
  await page.getByLabel('סיסמה').fill('local-e2e-only');
  await page.getByRole('button', { name: 'הרשמה', exact: true }).click();
  await expect(page).toHaveURL(/onboarding/);
  await expect(page.getByLabel('שם פרטי (חובה)')).toHaveValue('');
  expect(await stored()).not.toMatch(/FirstPerson|FirstSecret/);
  const second = await user(request, 'second');
  expect((await (await second('GET', '/state')).json()).profile).toBeNull();
});

test('unmatching ends the chat for both, and nobody can end or edit what is not theirs, even with direct SQL', async ({ request }) => {
  const calls = Object.fromEntries(await Promise.all(['x1', 'x2', 'x3'].map(async (n) => [n, await user(request, n)] as const)));
  for (const n of ['x1', 'x2', 'x3']) expect((await calls[n]('PUT', '/profile', { ...PROFILE, name: n })).status()).toBe(200);
  const json = async (res: Promise<{ json: () => Promise<unknown> }>) => (await (await res).json()) as Record<string, any>;
  const like = (from: string, to: string) => json(calls[from]('PUT', `/swipes/u-${to}`, { direction: 'like', checkMutual: true }));
  const message = (from: string, to: string, body: string, extra = {}) =>
    calls[from]('POST', '/messages', { id: crypto.randomUUID(), peerId: `u-${to}`, body, sentAt: new Date().toISOString(), ...extra });

  await like('x1', 'x2');
  expect(await like('x2', 'x1')).toEqual({ late: true });
  expect((await message('x1', 'x2', 'old secret')).status()).toBe(200);
  await like('x3', 'x1');

  const db = new pg.Client({ connectionString: 'postgresql://postgres:local-test-only@127.0.0.1:54329/e2e' });
  await db.connect();
  const as = async (sub: string, sql: string, values: unknown[] = []) => {
    await db.query('begin');
    try {
      await db.query('set local role authenticated');
      await db.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ sub })]);
      return (await db.query(sql, values)).rows;
    } catch (e) {
      return (e as { code?: string }).code;
    } finally {
      await db.query('rollback');
    }
  };
  const count = async (table: string) =>
    Number((await db.query(`select count(*) from ${table} where ${table === 'matches' ? "profile_a = 'u-x1'" : table === 'swipes' ? "from_profile_id like 'u-x_'" : "sender_id = 'u-x1'"}`)).rows[0].count);
  try {
    // The migration can run again over itself.
    await db.query(readFileSync(new URL('../../backend/db/migrations/013_unmatch.sql', import.meta.url), 'utf8'));

    // No direct changes to matches, messages or the record of unmatches.
    for (const sql of [
      'delete from matches',
      "update matches set created_at = now()",
      'delete from messages',
      "update messages set body = 'edited'",
      'update messages set hidden_at = null',
      "insert into messages (sender_id, recipient_id, body, hidden_at) values ('u-x1', 'u-x2', 'x', now())",
      "insert into unmatches values ('u-x1', 'u-x2', now())",
      'delete from unmatches',
    ]) expect(await as('u-x1', sql), sql).toBe('42501');

    // Without a match between them, unmatch() touches nothing: no like of anyone's can be removed with it.
    expect(await as('u-x3', "select unmatch('u-x2') as at")).toEqual([{ at: null }]);
    expect((await calls.x3('POST', '/unmatch/u-x1')).status()).toBe(200);
    expect((await calls.x1('POST', '/unmatch/u-x3')).status()).toBe(200);
    expect(await as('u-x3', "delete from swipes where from_profile_id = 'u-x1' returning 1")).toEqual([]);
    expect(await count('swipes')).toBe(3);
    expect(await count('matches')).toBe(1);

    const first = await json(calls.x2('POST', '/unmatch/u-x1'));
    expect(first.at).toBeTruthy();
    expect(await json(calls.x2('POST', '/unmatch/u-x1'))).toEqual(first);
    expect(await json(calls.x1('POST', '/unmatch/u-x2'))).toEqual(first);

    // The match and both likes are gone (x3's like stays), and the chat is hidden but kept.
    expect(await count('matches')).toBe(0);
    expect(await count('swipes')).toBe(1);
    expect(await count('messages')).toBe(1);
    for (const n of ['x1', 'x2']) {
      expect(await as(`u-${n}`, 'select body from messages')).toEqual([]);
      const state = await json(calls[n]('GET', '/state'));
      expect(state).toMatchObject({ matches: [], messages: [] });
      expect(state.unmatches).toHaveLength(1);
    }
    expect((await json(calls.x3('GET', '/state'))).unmatches).toEqual([]);

    // Neither can send. A write made before the sender heard of the unmatch is ignored, not an error.
    expect((await message('x1', 'x2', 'after')).status()).toBe(403);
    expect((await message('x2', 'x1', 'after')).status()).toBe(403);
    expect(await json(message('x1', 'x2', 'late', { since: null }))).toEqual({ stale: true });
    expect(await json(calls.x1('PUT', '/swipes/u-x2', { direction: 'like', since: null }))).toEqual({ late: false, stale: true });
    expect((await calls.x1('PUT', '/matches/u-x2')).status()).toBe(403);
    // A like that claims a match which is no longer allowed is still saved.
    expect(await json(calls.x1('PUT', '/swipes/u-x2', { direction: 'like', matched: true, since: first.at }))).toEqual({ late: false, refused: true });
    expect(await count('matches')).toBe(0);
    expect(await count('messages')).toBe(1);

    // Both like again: a new match, with an empty chat. An unmatch kept from before does not end it.
    expect(await like('x2', 'x1')).toEqual({ late: true });
    expect(await json(calls.x1('POST', '/unmatch/u-x2', { since: null }))).toEqual(first);
    expect(await count('matches')).toBe(1);
    expect((await message('x1', 'x2', 'hello again', { since: first.at })).status()).toBe(200);
    for (const n of ['x1', 'x2']) expect((await json(calls[n]('GET', '/state'))).messages.map((m: { body: string }) => m.body)).toEqual(['hello again']);

    // A message that is on its way while the other side unmatches does not survive it.
    await db.query('begin');
    await db.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ sub: 'u-x2' })]);
    await db.query("select unmatch('u-x1')");
    const racing = message('x1', 'x2', 'racing');
    await new Promise((r) => setTimeout(r, 500));
    await db.query('commit');
    expect((await racing).status()).toBe(403);
  } finally {
    await db.end();
  }
});
