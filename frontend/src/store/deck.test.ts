import { describe, expect, it } from 'vitest';
import { SEED_PROFILES } from '../data/seedProfiles';
import { buildDeckFrom, isMutualLike, mergeMatches, mergeMessages, mergePool, missingMatches } from './deck';

const real = { ...SEED_PROFILES[0], id: 'uid-real' };

describe('deck merging', () => {
  it('merges demo and real, drops me and duplicates', () => {
    const pool = mergePool(SEED_PROFILES, [real, real, { ...real, id: 'uid-me' }], 'uid-me');
    expect(pool.filter((p) => p.id === 'uid-real')).toHaveLength(1);
    expect(pool.some((p) => p.id === 'uid-me')).toBe(false);
    expect(pool).toHaveLength(SEED_PROFILES.length + 1);
  });
  it('removes swiped profiles from the deck', () => {
    const me = SEED_PROFILES[1];
    const all = buildDeckFrom([real], me, {});
    const none = buildDeckFrom([real], me, { 'uid-real': 'pass' });
    expect(all.length).toBeLessThanOrEqual(1);
    expect(none).toHaveLength(0);
  });
});

describe('mutual matching', () => {
  it('detects a mutual like', () => {
    expect(isMutualLike(['a', 'b'], 'b')).toBe(true);
    expect(isMutualLike(['a'], 'c')).toBe(false);
  });
  it('finds likes that lack a match row', () => {
    expect(missingMatches({ a: 'like', b: 'pass', c: 'like' }, ['a', 'b', 'c'], [{ profileId: 'c', createdAt: 1 }])).toEqual(['a']);
  });
  it('merges matches and reports new ones', () => {
    const r = mergeMatches([{ profileId: 'a', createdAt: 1 }], [{ profileId: 'a', createdAt: 1 }, { profileId: 'b', createdAt: 5 }]);
    expect(r.added).toEqual(['b']);
    expect(r.matches.map((m) => m.profileId)).toEqual(['b', 'a']);
  });
});

describe('message merging', () => {
  it('dedupes by id and sorts by time', () => {
    const m = (id: string, ts: number) => ({ id, from: 'x', text: id, ts });
    expect(mergeMessages([m('1', 2), m('2', 3)], [m('2', 3), m('0', 1)]).map((x) => x.id)).toEqual(['0', '1', '2']);
  });
});
