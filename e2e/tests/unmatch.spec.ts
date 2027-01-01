import { expect, test, type APIRequestContext } from '@playwright/test';
import pg from '../../backend/node_modules/pg/lib/index.js';
import { join } from '../join';

const PROFILE = { age: 25, max_budget: 3000, areas: ['tlv'], cleanliness: 3, sleep: 3, presence: 3, guests: 3, noise: 3, social_battery: 3, weekend: ['couch'] };
const DB = 'postgresql://postgres:local-test-only@127.0.0.1:54329/e2e';

async function account(request: APIRequestContext, name: string) {
  const res = await request.post('http://127.0.0.1:3199/token', { data: { id: `u-${name}`, email: `${name}@example.test` } });
  const headers = { Authorization: `Bearer ${(await res.json()).token}` };
  const call = (method: string, path: string, data?: unknown) => request.fetch(`http://127.0.0.1:3198/api${path}`, { method, headers, data });
  await call('PUT', '/me', { name });
  expect((await call('PUT', '/profile', { ...PROFILE, name })).status()).toBe(200);
  const json = async (method: string, path: string, data?: unknown) => (await (await call(method, path, data)).json()) as Record<string, any>;
  const like = (to: string) => json('PUT', `/swipes/u-${to}`, { direction: 'like', checkMutual: true });
  const send = (to: string, body: string) => call('POST', '/messages', { id: crypto.randomUUID(), peerId: `u-${to}`, body, sentAt: new Date().toISOString() });
  return { call, json, like, send };
}

/** Runs one statement the way Neon's Data API would for that user; returns the rows, or the error code. */
function asRole(db: InstanceType<typeof pg.Client>) {
  return async (sub: string, sql: string) => {
    await db.query('begin');
    try {
      await db.query('set local role authenticated');
      await db.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ sub })]);
      return (await db.query(sql)).rows;
    } catch (e) {
      return (e as { code?: string }).code;
    } finally {
      await db.query('rollback');
    }
  };
}

test('unmatching ends the chat for both, and the database role cannot get around it', async ({ request }) => {
  const [a, b, c] = [await account(request, 'um-a'), await account(request, 'um-b'), await account(request, 'um-c')];
  await a.like('um-b');
  expect(await b.like('um-a')).toEqual({ late: true });
  await c.like('um-a');
  expect((await a.send('um-b', 'old secret')).status()).toBe(200);
  expect((await b.send('um-a', 'old answer')).status()).toBe(200);

  const db = new pg.Client({ connectionString: DB });
  await db.connect();
  const as = asRole(db);
  const stored = async (table: string, where: string) => Number((await db.query(`select count(*) from ${table} where ${where}`)).rows[0].count);
  const chat = "sender_id in ('u-um-a', 'u-um-b') and recipient_id in ('u-um-a', 'u-um-b')";
  const pair = "profile_a = 'u-um-a' and profile_b = 'u-um-b'";
  const likes = "from_profile_id like 'u-um-_' and to_profile_id like 'u-um-_'";
  const insert = (from: string, to: string) => `insert into messages (sender_id, recipient_id, body) values ('u-um-${from}', 'u-um-${to}', 'x')`;
  try {
    // Signed-in users cannot change matches, messages or the record of unmatches themselves.
    for (const sql of [
      'delete from matches',
      'update matches set created_at = now()',
      'delete from messages',
      "update messages set body = 'edited'",
      'update messages set hidden_at = null',
      "insert into messages (sender_id, recipient_id, body, hidden_at) values ('u-um-a', 'u-um-b', 'x', now())",
      "insert into unmatches values ('u-um-a', 'u-um-b', now())",
      'delete from unmatches',
      "select pair_lock('u-um-a', 'u-um-b')",
    ]) expect(await as('u-um-a', sql), sql).toBe('42501');

    // Without a match, unmatch() touches nothing: it cannot remove anyone's like.
    await as('u-um-c', "select unmatch('u-um-b')");
    expect((await c.call('POST', '/unmatch/u-um-a')).status()).toBe(200);
    expect((await a.call('POST', '/unmatch/u-um-c')).status()).toBe(200);
    expect(await stored('swipes', likes)).toBe(3);
    expect(await stored('matches', pair)).toBe(1);

    expect((await b.call('POST', '/unmatch/u-um-a')).status()).toBe(200);
    expect((await b.call('POST', '/unmatch/u-um-a')).status()).toBe(200);
    expect((await a.call('POST', '/unmatch/u-um-b')).status()).toBe(200);

    // The match and both likes are gone (c's like stays); the messages are kept, hidden.
    expect(await stored('matches', pair)).toBe(0);
    expect(await stored('swipes', likes)).toBe(1);
    expect(await stored('messages', chat)).toBe(2);
    expect(await stored('messages', `${chat} and hidden_at is not null`)).toBe(2);
    for (const [who, other, from, to] of [[a, 'um-b', 'a', 'b'], [b, 'um-a', 'b', 'a']] as const) {
      expect(await as(`u-um-${from}`, 'select body from messages')).toEqual([]);
      expect(await who.json('GET', `/messages/u-${other}`)).toEqual([]);
      const state = await who.json('GET', '/state');
      expect(state).toMatchObject({ matches: [], messages: [] });
      expect(state.unmatches).toHaveLength(1);
      expect((await who.json('GET', '/social')).matches).toEqual([]);
      // Neither can send, through the backend or straight into the database.
      expect((await who.send(other, 'after')).status()).toBe(403);
      expect(await as(`u-um-${from}`, insert(from, to))).toBe('42501');
      // One like alone does not bring the match back.
      expect((await who.call('PUT', `/matches/u-${other}`)).status()).toBe(403);
      expect(await as(`u-um-${from}`, `insert into matches (profile_a, profile_b) values ('u-um-a', 'u-um-b')`)).toBe('42501');
    }
    expect((await c.json('GET', '/state')).unmatches).toEqual([]);
    expect(await stored('messages', chat)).toBe(2);

    expect(await a.like('um-b')).toEqual({ late: false });
    expect(await stored('matches', pair)).toBe(0);

    // Both like again: a new match, with an empty chat.
    expect(await b.like('um-a')).toEqual({ late: true });
    expect((await a.send('um-b', 'hello again')).status()).toBe(200);
    for (const who of [a, b]) expect((await who.json('GET', '/state')).messages.map((m: { body: string }) => m.body)).toEqual(['hello again']);

    // A message that is on its way while the other side unmatches does not survive it.
    await db.query('begin');
    await db.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ sub: 'u-um-b' })]);
    await db.query("select unmatch('u-um-a')");
    const racing = a.send('um-b', 'racing');
    // Until the message is really waiting for the unmatch to finish.
    await expect
      .poll(async () => stored('pg_locks', "locktype = 'advisory' and not granted"))
      .toBeGreaterThan(0);
    await db.query('commit');
    expect((await racing).status()).toBe(403);
    expect(await stored('messages', `${chat} and hidden_at is null`)).toBe(0);
  } finally {
    await db.end();
  }
});

test('the one who unmatches leaves the shared groups, and pending invitations between the two are cancelled', async ({ request }) => {
  const [a, b, c] = [await account(request, 'ug-a'), await account(request, 'ug-b'), await account(request, 'ug-c')];
  for (const [x, y, nx, ny] of [[a, b, 'ug-a', 'ug-b'], [a, c, 'ug-a', 'ug-c'], [b, c, 'ug-b', 'ug-c']] as const) {
    await x.like(ny);
    await y.like(nx);
  }
  const shared = (await a.json('POST', '/groups', { memberIds: ['u-ug-b', 'u-ug-c'] })).id as string;
  for (const who of [b, c]) await who.call('PUT', `/groups/${shared}/accept`);
  expect((await a.call('POST', `/groups/${shared}/messages`, { id: crypto.randomUUID(), body: 'hi all' })).status()).toBe(200);
  const invitation = (await b.json('POST', '/groups', { memberIds: ['u-ug-a'] })).id as string;
  const own = (await a.json('POST', '/groups', { memberIds: ['u-ug-b'] })).id as string;
  const unrelated = (await a.json('POST', '/groups', { memberIds: ['u-ug-c'] })).id as string;

  expect((await a.call('POST', '/unmatch/u-ug-b')).status()).toBe(200);

  const db = new pg.Client({ connectionString: DB });
  await db.connect();
  try {
    const members = async (id: string) =>
      (await db.query('select profile_id from group_members where group_id = $1 order by profile_id', [id])).rows.map((r: { profile_id: string }) => r.profile_id);
    expect(await members(shared)).toEqual(['u-ug-b', 'u-ug-c']); // a left; the others carry on
    expect(await members(invitation)).toEqual(['u-ug-b']); // b's invitation to a is cancelled
    expect(await members(own)).toEqual(['u-ug-a']); // a's invitation to b is cancelled
    expect(await members(unrelated)).toEqual(['u-ug-a', 'u-ug-c']);
  } finally {
    await db.end();
  }
  expect((await b.json('GET', `/groups/${shared}/messages`)).length).toBe(1);
  expect(await a.json('GET', `/groups/${shared}/messages`)).toEqual([]);
});

test('two people in two browsers: the match and chat disappear for both, also after logging in again', async ({ browser }) => {
  const gil = await join(browser, 'gil');
  const adi = await join(browser, 'adi');
  const like = async (page: typeof gil, other: string) => {
    await page.goto('/#/matches');
    const social = page.waitForResponse((r) => r.url().endsWith('/api/social'));
    await page.reload();
    await social;
    await page.goto(`/#/profile/${other}`);
    await page.getByRole('button', { name: 'מתאים לי', exact: true }).click();
  };
  await like(gil, 'u-adi');
  await expect(gil).toHaveURL(/discover/);
  await like(adi, 'u-gil');
  await adi.getByRole('button', { name: 'שליחת הודעה' }).click();
  await adi.getByLabel('כתבו הודעה...').fill('היי גיל');
  await adi.getByRole('button', { name: 'שליחה' }).click();
  await gil.goto('/#/chat/u-adi');
  await gil.reload();
  await expect(gil.getByRole('log').getByText('היי גיל')).toBeVisible();

  // The dialog stays usable on a narrow phone with 200% text.
  await adi.setViewportSize({ width: 320, height: 640 });
  await adi.evaluate(() => (document.documentElement.style.fontSize = '200%'));
  await adi.getByRole('button', { name: 'אפשרויות השיחה' }).click();
  await adi.getByRole('menuitem', { name: 'ביטול התאמה' }).click();
  for (const name of ['חזרה', 'ביטול התאמה']) {
    const button = adi.getByRole('dialog').getByRole('button', { name });
    await button.scrollIntoViewIfNeeded();
    await expect(button).toBeInViewport({ ratio: 1 });
  }
  await adi.getByRole('dialog').getByRole('button', { name: 'ביטול התאמה' }).click();
  await expect(adi).toHaveURL(/matches/);

  // Gil's open chat closes by itself at the next refresh.
  await expect(gil).toHaveURL(/chats/, { timeout: 40_000 });
  await expect(gil.getByText('היי גיל')).toHaveCount(0);
  await expect(gil.getByRole('status').filter({ hasText: 'ההתאמה הסתיימה' })).toBeVisible();

  // A device that starts from nothing (logged out and in again) does not get it back.
  for (const page of [gil, adi]) {
    await page.goto('/icon.svg');
    await page.evaluate(() => localStorage.removeItem('shutafit-v1'));
    await page.goto('/#/matches');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.locator('a[href*="/chat/u-"]')).toHaveCount(0);
    await expect(page.getByText('היי גיל')).toHaveCount(0);
  }
});
