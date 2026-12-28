import { describe, expect, it } from 'vitest';
import { groupMatches } from './groupMatches';

const pairs = (...list: string[]) => list.map((s) => ({ a: s[0], b: s[1], score: 80 }));

describe('groupMatches', () => {
  it('needs two matches who also qualify with each other', () => {
    expect(groupMatches([], ['a', 'b'])).toEqual([]);
    expect(groupMatches(pairs('ab'), ['a', 'b'])).toEqual([['a', 'b']]);
  });
  it('returns the largest sets in which every pair qualifies', () => {
    expect(groupMatches(pairs('ab', 'ac', 'bc'), ['a', 'b', 'c'])).toEqual([['a', 'b', 'c']]);
    // a-b and b-c, but not a-c: two separate groups, never all three.
    expect(groupMatches(pairs('ab', 'bc'), ['a', 'b', 'c'])).toEqual([['a', 'b'], ['b', 'c']]);
  });
  it('leaves out people who are no longer my matches', () => {
    expect(groupMatches(pairs('ab', 'ac', 'bc'), ['a', 'b'])).toEqual([['a', 'b']]);
  });
  it('never exceeds four besides me', () => {
    const ids = ['a', 'b', 'c', 'd', 'e'];
    const all = ids.flatMap((a, i) => ids.slice(i + 1).map((b) => ({ a, b, score: 80 })));
    const result = groupMatches(all, ids);
    expect(result).toHaveLength(5);
    expect(result.every((g) => g.length === 4)).toBe(true);
  });
});
