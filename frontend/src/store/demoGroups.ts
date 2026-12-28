import type { MatchPair } from '../matching/groupMatches';
import { GROUP_MIN_SCORE, START_GROUP_SIZE } from '../matching/group';
import { matchPercent, passesDealBreakers } from '../matching/preferences';
import type { Profile } from '../types';
import type { Group, GroupMessage } from './useGroups';

/**
 * Groups in the offline demo (no login, so no server): the same rules the database applies, worked out in the browser.
 * Demo matches who qualify with each other count as matched between themselves, and everyone in a new group has joined.
 */

/** My id in the offline demo (the sample profile and offline onboarding both use it). */
export const DEMO_ME = 'me';

export interface DemoGroup {
  id: string;
  memberIds: string[];
  createdAt: number;
}

export interface DemoGroupData {
  groups: DemoGroup[];
  messages: Record<string, GroupMessage[]>;
}

const KEY = 'shutafit-demo-groups';

export function loadDemoData(): DemoGroupData {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '') as DemoGroupData;
  } catch {
    return { groups: [], messages: {} };
  }
}

export function saveDemoData(data: DemoGroupData) {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
  } catch {
    // Full storage: the groups last until the page is closed.
  }
}

const qualifies = (a: Profile, b: Profile) => passesDealBreakers(a, b).ok && matchPercent(a, b) >= GROUP_MIN_SCORE;

/** What the server would answer on GET /groups, from my profile, my matches and the groups made on this device. */
export function demoGroupState(me: Profile, matched: Profile[], data: DemoGroupData): { groups: Group[]; matchPairs: MatchPair[] } {
  const mine = matched.filter((p) => qualifies(me, p));
  const matchPairs = mine.flatMap((a, i) => mine.slice(i + 1).filter((b) => qualifies(a, b)).map((b) => ({ a: a.id, b: b.id, score: matchPercent(a, b) })));
  const groups = data.groups.map((g): Group => {
    const people = [me, ...g.memberIds.flatMap((id) => matched.find((p) => p.id === id) ?? [])];
    const ids = [DEMO_ME, ...g.memberIds];
    const pairs = people.flatMap((a, i) =>
      people.slice(i + 1).map((b) => ({ a: i === 0 ? DEMO_ME : a.id, b: b.id, matched: true, score: matchPercent(a, b) })),
    );
    const last = data.messages[g.id]?.slice(-1)[0];
    return {
      id: g.id,
      name: '',
      createdAt: g.createdAt,
      members: ids.map((profileId) => ({ profileId, status: 'accepted', invitedBy: DEMO_ME })),
      pairs,
      // Someone I unmatched is no longer in `people`, which closes the chat.
      chatOpen: people.length === ids.length && people.length > 1 && pairs.every((p) => p.score >= GROUP_MIN_SCORE),
      fourth: ids.length === START_GROUP_SIZE ? mine.filter((p) => !ids.includes(p.id) && people.every((m) => qualifies(m, p))).map((p) => p.id) : [],
      last: last && { ts: last.ts, text: last.text, senderId: last.senderId },
    };
  });
  return { groups, matchPairs };
}
