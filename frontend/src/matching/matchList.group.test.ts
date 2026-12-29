import { describe, expect, it } from 'vitest';
import { filterGroupMatches } from './matchList';

describe('filterGroupMatches', () => {
  const none = { id: 'no group' } as { id: string; group?: { last?: unknown } };
  const quiet = { id: 'quiet', group: {} };
  const talking = { id: 'talking', group: { last: { ts: 1 } } };
  const items = [none, quiet, talking];

  it('keeps every group match under "all"', () => {
    expect(filterGroupMatches(items, 'all')).toEqual(items);
  });

  it('keeps those without a message under "no chat yet"', () => {
    expect(filterGroupMatches(items, 'noChat')).toEqual([none, quiet]);
  });

  it('shows none under "new"', () => {
    expect(filterGroupMatches(items, 'new')).toEqual([]);
  });
});
