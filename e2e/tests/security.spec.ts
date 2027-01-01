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
  await expect(page.getByLabel('שם פרטי', { exact: true })).toBeVisible();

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
  await page.getByLabel('סיסמה', { exact: true }).fill('Local-e2e-only');
  await page.getByLabel('אימות סיסמה').fill('Local-e2e-only');
  await page.getByRole('button', { name: 'הרשמה', exact: true }).click();
  await expect(page).toHaveURL(/onboarding/);
  await expect(page.getByLabel('שם פרטי', { exact: true })).toHaveValue('');
  expect(await stored()).not.toMatch(/FirstPerson|FirstSecret/);
  const second = await user(request, 'second');
  expect((await (await second('GET', '/state')).json()).profile).toBeNull();
});

test('a profile cannot hold what would crash or slow other people, through the API or direct SQL', async ({ request }) => {
  const call = await user(request, 'big');
  const ok = { ...PROFILE, name: 'n'.repeat(100), bio: 'b'.repeat(200), areas: ['tlv', 'rehovot:רחובות ההולנדית', 'a'.repeat(30)], photo: PHOTO };
  expect((await call('PUT', '/profile', ok)).status()).toBe(200);
  const bad = { name: 'n'.repeat(101), occupation: 'o'.repeat(101), bio: 'b'.repeat(201), areas: [null], music: ['m'.repeat(31)], shows: Array(21).fill('x'), pet_types: [null], photo: PHOTO + 'A'.repeat(400_000) };
  for (const [field, value] of Object.entries(bad)) expect((await call('PUT', '/profile', { ...ok, [field]: value })).status(), field).toBe(400);
  expect((await call('PUT', '/profile', { ...ok, areas: [['tlv']] })).status()).toBe(400);

  const db = new pg.Client({ connectionString: 'postgresql://postgres:local-test-only@127.0.0.1:54329/e2e' });
  await db.connect();
  try {
    for (const [column, value] of [...Object.entries(bad), ['areas', [['tlv']]], ['areas', ['a'.repeat(31)]]] as const) {
      await db.query('begin');
      await db.query('set local role authenticated');
      await db.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ sub: 'u-big' })]);
      await expect(db.query(`update profiles set ${column} = $1 where id = 'u-big'`, [value]), column).rejects.toMatchObject({ code: '23514' });
      await db.query('rollback');
    }
  } finally {
    await db.end();
  }
});
