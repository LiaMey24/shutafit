// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { SEED_PROFILES } from '../data/seedProfiles';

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
      pendingMatchId: null,
    });
    useApp.getState().unmatch(other);
    expect(useApp.getState().matches).toEqual([]);
    expect(useApp.getState().messages[other]).toBeUndefined();

    useApp.getState().applySocial({ others: [], likedMe: [other], matches: [{ profileId: other, createdAt: 2 }] });
    expect(useApp.getState().matches).toEqual([]);
    expect(useApp.getState().pendingMatchId).toBeNull();
  });
});
