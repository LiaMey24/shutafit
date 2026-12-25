// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { SEED_PROFILES } from '../data/seedProfiles';
import { isNewMatch } from '../matching/matchList';
import { buildInsights } from '../matching/insights';
import { matchScore } from '../matching/score';
import type { Profile } from '../types';

const mem: Record<string, string> = {};
globalThis.localStorage = { getItem: (k: string) => mem[k] ?? null, setItem: (k: string, v: string) => void (mem[k] = v), removeItem: (k: string) => void delete mem[k] } as unknown as Storage;

/** The bottom-nav counter exactly as App.tsx computes it. */
const unseenCount = (s: { matches: { profileId: string }[]; seenMatches: string[] }) => s.matches.filter((m) => !s.seenMatches.includes(m.profileId)).length;

describe('unseen matches (bottom-nav counter)', () => {
  const H = 3_600_000;
  it('counts only unseen matches, not the total, not messages, not the 48 hour label', async () => {
    const { useApp } = await import('./useApp');
    const now = Date.now();
    useApp.setState({
      me: { ...SEED_PROFILES[0], id: 'me' },
      matches: [{ profileId: 'a', createdAt: now - 1 * H }, { profileId: 'b', createdAt: now - 30 * H }, { profileId: 'c', createdAt: now - 10 * 24 * H }],
      messages: { b: [{ id: 'm', from: 'me', text: 'hi', ts: now }, { id: 'm2', from: 'b', text: 'hey', ts: now }] },
      seenMatches: ['c'],
    });
    expect(unseenCount(useApp.getState())).toBe(2); // a and b, even though b has messages and c is old
  });

  it('opening Matches marks them seen, and keeps createdAt and the New label', async () => {
    const { useApp } = await import('./useApp');
    const now = Date.now();
    const matches = [{ profileId: 'a', createdAt: now - 1 * H }, { profileId: 'b', createdAt: now - 60 * H }];
    useApp.setState({ matches, seenMatches: [] });
    useApp.getState().markMatchesSeen();
    expect(unseenCount(useApp.getState())).toBe(0);
    expect(useApp.getState().matches).toEqual(matches); // creation dates untouched
    expect(isNewMatch(matches[0].createdAt, now)).toBe(true); // still New after being seen
    expect(isNewMatch(matches[1].createdAt, now)).toBe(false);
  });

  it('a match that arrives later is unseen again until Matches is opened', async () => {
    const { useApp } = await import('./useApp');
    useApp.setState({ matches: [{ profileId: 'a', createdAt: 1 }], seenMatches: ['a'] });
    useApp.setState({ matches: [{ profileId: 'z', createdAt: 2 }, { profileId: 'a', createdAt: 1 }] });
    expect(unseenCount(useApp.getState())).toBe(1);
    useApp.getState().markMatchesSeen();
    expect(unseenCount(useApp.getState())).toBe(0);
  });

  it('sending a message does not change seen status or the creation date', async () => {
    const { useApp } = await import('./useApp');
    useApp.setState({ matches: [{ profileId: 'a', createdAt: 5 }], seenMatches: [], messages: {} });
    useApp.setState((s) => ({ messages: { ...s.messages, a: [{ id: '1', from: 'me', text: 'hi', ts: 9 }] } }));
    expect(unseenCount(useApp.getState())).toBe(1);
    expect(useApp.getState().matches[0].createdAt).toBe(5);
  });
});

describe('social energy is not a visible housing-habit comparison', () => {
  const a: Profile = { ...SEED_PROFILES[0], id: 'a', personality: { ...SEED_PROFILES[0].personality, socialBattery: 1 } };
  const b: Profile = { ...a, id: 'b', personality: { ...a.personality, socialBattery: 5 } };
  it('never appears in the gaps or shared lists, in either language', () => {
    for (const lang of ['he', 'en'] as const) {
      const { gaps, shared } = buildInsights(a, b, lang);
      expect([...gaps.map((g) => g.topic), ...shared].some((x) => /social|חברת/i.test(x))).toBe(false);
    }
  });
  it('still feeds the compatibility score (inputs unchanged)', () => {
    expect(matchScore(a, b).total).toBeLessThan(matchScore(a, { ...b, personality: a.personality }).total);
  });
});
