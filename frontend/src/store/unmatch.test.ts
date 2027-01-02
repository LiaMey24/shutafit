// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import { SEED_PROFILES } from '../data/seedProfiles';
import { api } from '../lib/api';
import { setCloudUser } from './cloud';
import { refreshSocial } from './sync';

vi.mock('../lib/api', () => ({ api: vi.fn(), setApiAccount: vi.fn() }));

const mem: Record<string, string> = {};
globalThis.localStorage = { getItem: (k: string) => mem[k] ?? null, setItem: (k: string, v: string) => void (mem[k] = v), removeItem: (k: string) => void delete mem[k] } as unknown as Storage;

describe('unmatch', () => {
  it('removes the match and chat, and a database refresh does not bring it back', async () => {
    const { useApp } = await import('./useApp');
    const me = { ...SEED_PROFILES[0], id: 'me' };
    const other = 'real-user-1';
    useApp.setState({
      me,
      swipes: { [other]: 'like' },
      matches: [{ profileId: other, createdAt: 1 }],
      messages: { [other]: [{ id: 'm1', from: 'me', text: 'hi', ts: 1 }] },
      unmatched: [],
      unmatchedAt: {},
      pendingMatchId: null,
    });
    useApp.getState().unmatch(other);
    expect(useApp.getState().matches).toEqual([]);
    expect(useApp.getState().messages[other]).toBeUndefined();

    useApp.getState().applySocial({ others: [], likedMe: [other], matches: [{ profileId: other, createdAt: 2 }] });
    expect(useApp.getState().matches).toEqual([]);
    expect(useApp.getState().pendingMatchId).toBeNull();
  });

  const other = 'real-user-2';
  const at = '2026-12-31T10:00:00.000Z';
  const social = { others: [], likedMe: [], matches: [], swipes: {}, unmatches: [{ profileId: other, at }] };
  async function matched(extra: object = {}) {
    const { useApp } = await import('./useApp');
    useApp.setState({
      me: { ...SEED_PROFILES[0], id: 'me' },
      swipes: { [other]: 'like' },
      matches: [{ profileId: other, createdAt: 1 }],
      seenMatches: [other],
      messages: { [other]: [{ id: 'm1', from: other, text: 'hi', ts: 1 }] },
      likedMe: [other],
      unmatched: [],
      unmatchedAt: {},
      pendingMatchId: other,
      ...extra,
    });
    return useApp;
  }

  it('applies an unmatch made by the other side', async () => {
    const useApp = await matched();
    useApp.getState().applySocial(social);
    expect(useApp.getState()).toMatchObject({ matches: [], messages: {}, swipes: {}, seenMatches: [], pendingMatchId: null });
    expect(useApp.getState().unmatchedAt[other]).toBe(at);
  });

  it('applies each unmatch once, so a new match afterwards stays', async () => {
    const useApp = await matched({ unmatchedAt: { [other]: at } });
    useApp.getState().applySocial({ ...social, matches: [{ profileId: other, createdAt: 1 }] });
    expect(useApp.getState().matches).toHaveLength(1);
    expect(useApp.getState().messages[other]).toHaveLength(1);
  });

  it('keeps a new match that already exists when the earlier unmatch is first seen', async () => {
    const useApp = await matched({ pendingMatchId: null, messages: {} });
    useApp.getState().applySocial({ ...social, swipes: { [other]: 'like' }, matches: [{ profileId: other, createdAt: 2 }] });
    expect(useApp.getState().matches).toHaveLength(1);
    expect(useApp.getState().swipes[other]).toBe('like');
    expect(useApp.getState().pendingMatchId).toBeNull();
  });

  const login = { me: null, swipes: {}, messages: {}, others: [], likedMe: [] };

  it('keeps an unmatch from an earlier version waiting until it reaches the database', async () => {
    const useApp = await matched({ unmatched: [other] });
    useApp.getState().hydrate({ ...login, matches: [{ profileId: other, createdAt: 1 }], swipes: { [other]: 'like' }, unmatches: [] });
    expect(useApp.getState()).toMatchObject({ matches: [], swipes: {}, unmatched: [other] });
  });

  it('drops a waiting unmatch when the pair already unmatched elsewhere, so it cannot end a newer match', async () => {
    const useApp = await matched({ unmatched: [other] });
    useApp.getState().hydrate({ ...login, matches: [{ profileId: other, createdAt: 2 }], unmatches: [{ profileId: other, at }] });
    expect(useApp.getState().unmatched).toEqual([]);
    expect(useApp.getState().matches).toHaveLength(1);
  });

  it('ignores a demo reply that arrives after the unmatch', async () => {
    const useApp = await matched();
    useApp.getState().unmatch(other);
    useApp.getState().sendMessage(other, 'late reply', other);
    expect(useApp.getState().messages[other]).toBeUndefined();
  });

  it('drops the whole thread, also a message written after the other side had already unmatched', async () => {
    const useApp = await matched({ messages: { [other]: [{ id: 'm2', from: 'me', text: 'never delivered', ts: Date.parse(at) + 5000 }] } });
    useApp.getState().applySocial(social);
    expect(useApp.getState().messages[other]).toBeUndefined();
  });

  it('ignores messages that arrive for a match that has ended', async () => {
    const useApp = await matched({ matches: [], messages: {} });
    useApp.getState().receiveMessages(other, [{ id: 'm3', from: other, text: 'old', ts: 1 }]);
    expect(useApp.getState().messages).toEqual({});
  });

  it('keeps an unmatch until the database confirms it, and then records its time', async () => {
    setCloudUser('me-id');
    try {
      vi.mocked(api).mockRejectedValueOnce(new Error('offline'));
      const useApp = await matched();
      useApp.getState().unmatch(other);
      await vi.waitFor(() => expect(api).toHaveBeenCalledTimes(1));
      await new Promise((r) => setTimeout(r, 0));
      expect(useApp.getState().unmatched).toEqual([other]);
      // Meanwhile they cannot be liked again: the unmatch would remove that like.
      expect(useApp.getState().swipe(other, 'like')).toBe(false);
      expect(useApp.getState().swipes[other]).toBeUndefined();

      vi.mocked(api).mockResolvedValueOnce({ at });
      useApp.getState().applySocial({ ...social, unmatches: [] });
      await vi.waitFor(() => expect(useApp.getState().unmatched).toEqual([]));
      expect(useApp.getState().unmatchedAt[other]).toBe(at);
    } finally {
      setCloudUser(null);
    }
  });

  it('discards a refresh that was requested before an unmatch', async () => {
    setCloudUser('me-id');
    try {
      let answer: (rows: unknown) => void = () => {};
      vi.mocked(api).mockImplementation(((method: string) =>
        method === 'GET' ? new Promise<unknown>((resolve) => (answer = resolve)) : Promise.resolve({ at })) as typeof api);
      const useApp = await matched({ pendingMatchId: null });
      const refresh = refreshSocial();
      useApp.getState().unmatch(other);
      await vi.waitFor(() => expect(useApp.getState().unmatched).toEqual([]));
      answer({ others: [], likedMe: [], swipes: [], unmatches: [], matches: [{ profile_a: 'me-id', profile_b: other, created_at: at }] });
      await refresh;
      expect(useApp.getState().matches).toEqual([]);
      expect(useApp.getState().pendingMatchId).toBeNull();
    } finally {
      vi.mocked(api).mockReset();
      setCloudUser(null);
    }
  });
});
