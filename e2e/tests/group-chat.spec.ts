// The group-chat rule lives in the database (014_group_chat_gate.sql); these tests query it directly.
import { expect, test } from '@playwright/test';
import pg from '../../backend/node_modules/pg/lib/index.js';
import { matchPercent } from '../../frontend/src/matching/preferences';
import type { PreferenceId, PreferenceLevel, Profile } from '../../frontend/src/types';

const URL = 'postgresql://postgres:local-test-only@127.0.0.1:54329/e2e';

// Seeded generator, so a failure can be repeated.
let seed = 1;
const rand = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
const int = (lo: number, hi: number) => lo + Math.floor(rand() * (hi - lo + 1));
const bool = () => rand() < 0.5;

function randomProfile(): Profile {
  const prefs: Partial<Record<PreferenceId, PreferenceLevel>> = {};
  for (const id of ['smoking', 'pets', 'shabbat', 'kosher', 'vegetarianKitchen', 'veganKitchen'] as const) {
    if (bool()) prefs[id] = int(1, 4) as PreferenceLevel;
  }
  return {
    id: 'x', name: 'x', age: 25, occupation: '', bio: '',
    roommatePrefs: prefs,
    lifestyle: (['vegetarian', 'vegan'] as const).filter(bool),
    filters: {
      maxBudget: 3000, areas: ['tlv'], smokes: bool(), okWithSmoker: bool(), hasPet: bool(), okWithPet: bool(),
      petAttitude: (['yes', 'preferNot', 'no', undefined] as const)[int(0, 3)],
      keepsKosher: bool(), kosherIsDealBreaker: bool(), keepsShabbat: bool(), shabbatIsDealBreaker: bool(),
    },
    habits: { cleanliness: int(1, 5), noise: int(1, 5), presence: int(1, 5), guests: int(1, 5), partner: bool() ? int(1, 5) : undefined },
    personality: { socialBattery: int(0, 5), weekend: [], hobbies: [], shows: [], music: [] },
  };
}

const row = (p: Profile) => ({
  roommate_prefs: p.roommatePrefs, lifestyle: p.lifestyle,
  smokes: p.filters.smokes, ok_with_smoker: p.filters.okWithSmoker, has_pet: p.filters.hasPet, ok_with_pet: p.filters.okWithPet,
  pet_attitude: p.filters.petAttitude ?? null,
  keeps_kosher: p.filters.keepsKosher, kosher_is_deal_breaker: p.filters.kosherIsDealBreaker,
  keeps_shabbat: p.filters.keepsShabbat, shabbat_is_deal_breaker: p.filters.shabbatIsDealBreaker,
  ...p.habits, partner: p.habits.partner ?? null, social_battery: p.personality.socialBattery || null,
});

test('the database computes the same compatibility percentage as the app', async () => {
  const pairs = Array.from({ length: 3000 }, () => [randomProfile(), randomProfile()] as const);
  const db = new pg.Client({ connectionString: URL });
  await db.connect();
  try {
    const { rows } = await db.query(
      `select pair_match_percent(jsonb_populate_record(null::profiles, x->0), jsonb_populate_record(null::profiles, x->1)) as score
       from jsonb_array_elements($1::jsonb) with ordinality t(x, i) order by i`,
      [JSON.stringify(pairs.map(([a, b]) => [row(a), row(b)]))],
    );
    expect(rows.map((r) => r.score)).toEqual(pairs.map(([a, b]) => matchPercent(a, b)));
  } finally {
    await db.end();
  }
});

test('only members learn about a group\'s pairs, and the helpers cannot be called directly', async ({ request }) => {
  const profile = { age: 25, max_budget: 3000, areas: ['tlv'], cleanliness: 3, presence: 3, guests: 3, noise: 3, social_battery: 3, weekend: ['couch'] };
  const user = async (name: string) => {
    const res = await request.post('http://127.0.0.1:3199/token', { data: { id: `u-${name}`, email: `${name}@example.test` } });
    const headers = { Authorization: `Bearer ${(await res.json()).token}` };
    const call = (method: string, path: string, data?: unknown) => request.fetch(`http://127.0.0.1:3198/api${path}`, { method, headers, data });
    await call('PUT', '/me', { name });
    return call;
  };
  const g1 = await user('g1');
  const g2 = await user('g2');
  const g3 = await user('g3');
  // g2 is the opposite of g1 on every habit, so the pair matches but stays below 60%.
  await g1('PUT', '/profile', { ...profile, name: 'g1', cleanliness: 1, presence: 1, guests: 1, noise: 1, social_battery: 1 });
  await g2('PUT', '/profile', { ...profile, name: 'g2', cleanliness: 5, presence: 5, guests: 5, noise: 5, social_battery: 5 });
  await g3('PUT', '/profile', { ...profile, name: 'g3' });
  await g1('PUT', '/swipes/u-g2', { direction: 'like' });
  await g2('PUT', '/swipes/u-g1', { direction: 'like', checkMutual: true });
  const { id } = await (await g1('POST', '/groups', { name: 'low', memberIds: ['u-g2'] })).json();
  await g2('PUT', `/groups/${id}/accept`);

  const list = await (await g1('GET', '/groups')).json();
  expect(list.groups).toMatchObject([{ id, chat_open: false }]);
  expect(list.pairs).toEqual([{ group_id: id, a: 'u-g1', b: 'u-g2', matched: true, score: 0 }]);
  expect((await g1('POST', `/groups/${id}/messages`, { id: crypto.randomUUID(), body: 'hi' })).status()).toBe(403);

  const db = new pg.Client({ connectionString: URL });
  await db.connect();
  const as = async (sub: string, sql: string) => {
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
  try {
    expect(await as('u-g3', `select * from group_pairs('${id}')`)).toEqual([]);
    expect(await as('u-g3', `select group_chat_open('${id}') as open`)).toEqual([{ open: false }]);
    // Group matches are about the caller's own matches only.
    expect(await as('u-g3', 'select * from my_group_match_pairs()')).toEqual([]);
    expect(await as('u-g1', 'select pair_match_percent(p, p) from profiles p limit 1')).toBe('42501');
    expect(await as('u-g1', 'select prefer_not_count(p, p) from profiles p limit 1')).toBe('42501');
  } finally {
    await db.end();
  }
});
