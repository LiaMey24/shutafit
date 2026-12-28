import { describe, expect, it } from 'vitest';
import { strongestTrio } from './groupMatches';

const mine = new Map([['a', 90], ['b', 90], ['c', 70], ['d', 100]]);

describe('strongestTrio', () => {
  it('needs two matches who also qualify with each other', () => {
    expect(strongestTrio([], mine)).toBeNull();
  });
  it('picks the group of three with the highest average over its three pairs', () => {
    const pairs = [{ a: 'a', b: 'b', score: 90 }, { a: 'a', b: 'c', score: 100 }, { a: 'c', b: 'd', score: 60 }];
    expect(strongestTrio(pairs, mine)).toEqual(['a', 'b']);
  });
  it('leaves out people who are no longer my matches', () => {
    expect(strongestTrio([{ a: 'a', b: 'x', score: 100 }], mine)).toBeNull();
  });
});
