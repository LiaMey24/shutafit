// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { demoProfile } from '../data/demoProfile';
import { swipeDate } from './swipeDay';
import { FREE_SWIPES_PER_DAY, useApp } from './useApp';

/** Israeli midnight as a UTC instant: UTC+2 in winter, UTC+3 in summer. */
const MIDNIGHTS = [
  { season: 'winter', midnight: '2027-01-14T22:00:00Z', before: '2027-01-14', after: '2027-01-15' },
  { season: 'summer', midnight: '2027-07-14T21:00:00Z', before: '2027-07-14', after: '2027-07-15' },
];
const at = (midnight: string, ms: number) => new Date(Date.parse(midnight) + ms);

// The store is persisted; node has no localStorage.
vi.hoisted(() => {
  const items = new Map<string, string>();
  vi.stubGlobal('localStorage', { getItem: (k: string) => items.get(k) ?? null, setItem: (k: string, v: string) => void items.set(k, v), removeItem: (k: string) => void items.delete(k) });
});

describe.each(MIDNIGHTS)('swipe day around Israeli midnight ($season)', ({ midnight, before, after }) => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    useApp.getState().reset();
    useApp.setState({ me: demoProfile() });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  const useUpToday = () => useApp.setState({ swipeDay: { date: swipeDate(), count: FREE_SWIPES_PER_DAY } });

  it('is the date in Israel', () => {
    expect(swipeDate(at(midnight, -1000))).toBe(before);
    expect(swipeDate(at(midnight, 0))).toBe(after);
  });

  it('keeps the limit until midnight and renews it just after', () => {
    vi.setSystemTime(at(midnight, -60_000));
    useUpToday();
    vi.setSystemTime(at(midnight, -1000));
    expect(useApp.getState().swipesLeft()).toBe(0);
    vi.setSystemTime(at(midnight, 1000));
    expect(useApp.getState().swipesLeft()).toBe(FREE_SWIPES_PER_DAY);
  });

  it('counts the first swipe after midnight on the new day', () => {
    vi.setSystemTime(at(midnight, -1000));
    useUpToday();
    vi.setSystemTime(at(midnight, 1000));
    useApp.getState().swipe('d1', 'pass');
    expect(useApp.getState().swipeDay).toEqual({ date: after, count: 1 });
  });

  it('does not renew again when the UTC date changes later that night', () => {
    vi.setSystemTime(at(midnight, 1000));
    useApp.getState().swipe('d1', 'pass');
    // Past 00:00 UTC, still the same day in Israel.
    vi.setSystemTime(at(midnight, 4 * 3_600_000));
    expect(useApp.getState().swipesLeft()).toBe(FREE_SWIPES_PER_DAY - 1);
  });
});
