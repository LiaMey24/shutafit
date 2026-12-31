import { describe, expect, it } from 'vitest';
import { demoProfile } from '../data/demoProfile';
import { SEED_PROFILES } from '../data/seedProfiles';
import { strongestTrio } from '../matching/groupMatches';
import { matchPercent } from '../matching/preferences';
import { DEMO_ME, demoGroupState, leaveDemoGroupsWith, loadDemoData, saveDemoData } from './demoGroups';

const me = demoProfile();
const matched = SEED_PROFILES.filter((p) => ['d21', 'd22', 'd9'].includes(p.id));
const none = { groups: [], messages: {} };

describe('offline demo groups', () => {
  it('finds a group match among the demo matches', () => {
    const { matchPairs } = demoGroupState(me, matched, none);
    expect(strongestTrio(matchPairs, new Map(matched.map((p) => [p.id, matchPercent(me, p)])))).not.toBeNull();
  });

  it('opens the chat of a group whose pairs all qualify, and closes it when a member is unmatched', () => {
    const data = { groups: [{ id: 'g', memberIds: ['d21', 'd22'], createdAt: 1 }], messages: {} };
    const open = demoGroupState(me, matched, data).groups[0];
    expect(open.chatOpen).toBe(true);
    expect(open.members.map((m) => m.profileId)).toEqual([DEMO_ME, 'd21', 'd22']);
    expect(demoGroupState(me, matched.filter((p) => p.id !== 'd22'), data).groups[0].chatOpen).toBe(false);
  });

  it('leaves only the groups of the unmatched person, with their messages', () => {
    const mem: Record<string, string> = {};
    Object.assign(globalThis, { localStorage: { getItem: (k: string) => mem[k] ?? null, setItem: (k: string, v: string) => void (mem[k] = v) } });
    const message = { id: 'm', senderId: DEMO_ME, text: 'hi', ts: 1 };
    saveDemoData({ groups: [{ id: 'g', memberIds: ['d21', 'd22'], createdAt: 1 }, { id: 'h', memberIds: ['d9'], createdAt: 2 }], messages: { g: [message], h: [message] } });
    leaveDemoGroupsWith('d22');
    expect(loadDemoData().groups.map((g) => g.id)).toEqual(['h']);
    expect(Object.keys(loadDemoData().messages)).toEqual(['h']);
  });
});
