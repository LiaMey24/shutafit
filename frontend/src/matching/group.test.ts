import { describe, expect, it } from 'vitest';
import { SEED_PROFILES } from '../data/seedProfiles';
import { groupCompatibility } from './group';
import { matchScore } from './score';

const [a, b, c] = SEED_PROFILES;

describe('groupCompatibility', () => {
  it('has no score with fewer than two members', () => {
    expect(groupCompatibility([a]).score).toBeNull();
    expect(groupCompatibility([]).house).toEqual([]);
  });

  it('averages every pair and lists the weakest first', () => {
    const { score, pairs } = groupCompatibility([a, b, c]);
    expect(pairs).toHaveLength(3);
    const totals = [matchScore(a, b), matchScore(a, c), matchScore(b, c)].map((s) => s.total);
    expect(score).toBe(Math.round(totals.reduce((x, y) => x + y) / 3));
    expect(pairs.map((p) => p.score)).toEqual([...totals].sort((x, y) => x - y));
  });

  it('reports deal-breaker clashes between members', () => {
    const smoker = { ...b, filters: { ...b.filters, smokes: true } };
    const strict = { ...a, filters: { ...a.filters, okWithSmoker: false } };
    expect(groupCompatibility([strict, smoker]).pairs[0].clashes).toContain('עישון');
  });
});
