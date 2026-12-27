import { expect, test, type APIRequestContext } from '@playwright/test';
import pg from '../../backend/node_modules/pg/lib/index.js';

// Calls the API directly, as a hostile client would, to check what the database refuses.
async function user(request: APIRequestContext, name: string) {
  const res = await request.post('http://127.0.0.1:3199/token', { data: { id: `u-${name}`, email: `${name}@example.test` } });
  const headers = { Authorization: `Bearer ${(await res.json()).token}` };
  const call = (method: string, path: string, data?: unknown) =>
    request.fetch(`http://127.0.0.1:3198/api${path}`, { method, headers, data });
  await call('PUT', '/me', { name });
  await call('PUT', '/profile', {
    name, age: 25, max_budget: 3000, areas: ['tlv'], cleanliness: 3, sleep: 3, presence: 3, guests: 3, noise: 3,
    social_battery: 3, weekend: ['couch'],
  });
  return call;
}
type Call = Awaited<ReturnType<typeof user>>;

async function matchUp(a: Call, aId: string, b: Call, bId: string) {
  await a('PUT', `/swipes/${bId}`, { direction: 'like' });
  await b('PUT', `/swipes/${aId}`, { direction: 'like', checkMutual: true });
}

test('group access rules hold against direct API calls', async ({ request }) => {
  const [a, b, c, d] = [await user(request, 'a1'), await user(request, 'b1'), await user(request, 'c1'), await user(request, 'd1')];
  await matchUp(a, 'u-a1', b, 'u-b1');
  await matchUp(c, 'u-c1', d, 'u-d1');

  // Only matches can be invited, and a refused invitation leaves no half-made group behind.
  expect((await a('POST', '/groups', { name: 'x', memberIds: ['u-c1'] })).status()).toBe(403);
  expect((await (await a('GET', '/groups')).json()).groups).toEqual([]);

  const { id } = await (await a('POST', '/groups', { name: 'g', memberIds: ['u-b1'] })).json();
  await a('POST', `/groups/${id}/messages`, { id: crypto.randomUUID(), body: 'secret' });

  // Invited, not yet a member: no chat, no posting, no inviting others.
  expect(await (await b('GET', `/groups/${id}/messages`)).json()).toEqual([]);
  expect((await b('POST', `/groups/${id}/messages`, { id: crypto.randomUUID(), body: 'hi' })).status()).toBe(403);
  await matchUp(b, 'u-b1', d, 'u-d1');
  expect((await b('POST', `/groups/${id}/members`, { profileId: 'u-d1' })).status()).toBe(403);

  // Outsider: sees nothing and cannot get in.
  expect((await (await c('GET', '/groups')).json()).members).toEqual([]);
  expect(await (await c('GET', `/groups/${id}/messages`)).json()).toEqual([]);
  expect((await c('POST', `/groups/${id}/members`, { profileId: 'u-d1' })).status()).toBe(403);
  await c('PUT', `/groups/${id}/accept`);
  expect((await (await c('GET', '/groups')).json()).groups).toEqual([]);

  // Accepting and leaving only ever act on the caller.
  await c('DELETE', `/groups/${id}/membership`);
  const members = (await (await a('GET', '/groups')).json()).members;
  expect(members.map((m: { profile_id: string; status: string }) => `${m.profile_id}:${m.status}`).sort()).toEqual(['u-a1:accepted', 'u-b1:invited']);

  // A demo profile joins at once; the size limit counts invitations too.
  for (const demo of await demoIds(a)) await a('PUT', `/swipes/${demo}`, { direction: 'like', matched: true });
  const [d1, d2, d3, d4] = await demoIds(a);
  for (const demo of [d1, d2, d3]) expect((await a('POST', `/groups/${id}/members`, { profileId: demo })).status()).toBe(200);
  expect((await a('POST', `/groups/${id}/members`, { profileId: d4 })).status()).toBe(400);

  // Bad input is refused, not a server error.
  expect((await a('POST', '/groups/not-a-uuid/messages', { id: crypto.randomUUID(), body: 'x' })).status()).toBeLessThan(500);
  expect((await a('POST', '/groups', { name: '   ', memberIds: ['u-b1'] })).status()).toBe(400);
});

// Signed-in users can also reach the tables through Neon's Data API, without our backend, so the grants must hold by themselves.
test('a membership row cannot be moved to another group, even with direct SQL', async ({ request }) => {
  const [a, b, c, d] = [await user(request, 'a2'), await user(request, 'b2'), await user(request, 'c2'), await user(request, 'd2')];
  await matchUp(a, 'u-a2', b, 'u-b2');
  await matchUp(c, 'u-c2', d, 'u-d2');
  const target = (await (await a('POST', '/groups', { name: 'target', memberIds: ['u-b2'] })).json()).id;
  await c('POST', '/groups', { name: 'own', memberIds: ['u-d2'] });

  const db = new pg.Client({ connectionString: 'postgresql://postgres:local-test-only@127.0.0.1:54329/e2e' });
  await db.connect();
  const asC = async (sql: string, values: unknown[] = []) => {
    await db.query('begin');
    try {
      await db.query('set local role authenticated');
      await db.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ sub: 'u-c2' })]);
      await db.query(sql, values);
      return 'ok';
    } catch (e) {
      return (e as { code?: string }).code;
    } finally {
      await db.query('rollback');
    }
  };
  try {
    expect(await asC("update group_members set group_id = $1 where profile_id = 'u-c2'", [target])).toBe('42501');
    expect(await asC('update group_members set group_id = $1', [target])).toBe('42501');
    expect(await asC("update group_members set invited_by = 'u-a2' where profile_id = 'u-c2'")).toBe('42501');
    expect(await asC("update group_members set status = 'accepted' where profile_id = 'u-c2'")).toBe('ok');
  } finally {
    await db.end();
  }
});

/** Ids of seeded demo profiles. */
async function demoIds(_: Call): Promise<string[]> {
  return ['d1', 'd2', 'd3', 'd4'];
}
