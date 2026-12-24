import { expect, test, type APIRequestContext } from '@playwright/test';

// Calls the API directly, as a hostile client would, to check what the database refuses.
async function user(request: APIRequestContext, name: string) {
  const res = await request.post('http://127.0.0.1:3199/token', { data: { id: `u-${name}`, email: `${name}@example.test` } });
  const headers = { Authorization: `Bearer ${(await res.json()).token}` };
  const call = (method: string, path: string, data?: unknown) =>
    request.fetch(`http://127.0.0.1:3198/api${path}`, { method, headers, data });
  await call('PUT', '/me', { name });
  await call('PUT', '/profile', {
    name, age: 25, max_budget: 3000, areas: ['tlv'], cleanliness: 3, sleep: 3, presence: 3, guests: 3, noise: 3,
    social_battery: 3, weekend: 'mixed',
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

/** Ids of seeded demo profiles. */
async function demoIds(_: Call): Promise<string[]> {
  return ['d1', 'd2', 'd3', 'd4'];
}
