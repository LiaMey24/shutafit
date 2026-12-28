import { describe, expect, it } from 'vitest';
import type { Group } from '../store/useGroups';
import { buildGroupChatList, pendingInvites, searchGroupChats } from './groupChats';

const g = (id: string, name: string, me: 'accepted' | 'invited' | null, createdAt: number, last?: number): Group => ({
  id,
  name,
  createdAt,
  pairs: [],
  chatOpen: false,
  fourth: [],
  last: last ? { ts: last, text: 'hi', senderId: 'x' } : undefined,
  members: [{ profileId: 'other', status: 'accepted', invitedBy: 'other' }, ...(me ? [{ profileId: 'me', status: me, invitedBy: 'other' }] : [])],
});

describe('group chats list', () => {
  const groups = [g('a', 'Kitchen crew', 'accepted', 100, 500), g('b', 'Weekend flat', 'accepted', 400), g('c', 'Invited only', 'invited', 900, 950), g('d', 'Not mine', null, 10, 999)];
  it('lists only groups I joined, never invitations or other people\'s groups', () => {
    expect(buildGroupChatList(groups, 'me').map((r) => r.group.id)).toEqual(['a', 'b']);
  });
  it('sorts by latest activity (creation time while a group has no message)', () => {
    expect(buildGroupChatList([g('x', 'X', 'accepted', 100, 300), g('y', 'Y', 'accepted', 400)], 'me').map((r) => r.group.id)).toEqual(['y', 'x']);
  });
  it('is empty when nobody is signed in (offline demo has no groups)', () => {
    expect(buildGroupChatList(groups, null)).toEqual([]);
  });
  it('searches by group name only, case-insensitive', () => {
    const rows = buildGroupChatList(groups, 'me');
    expect(searchGroupChats(rows, ' KITCHEN ').map((r) => r.group.id)).toEqual(['a']);
    expect(searchGroupChats(rows, '').length).toBe(2);
    expect(searchGroupChats(rows, 'nothing')).toEqual([]);
  });
  it('counts pending invitations separately', () => {
    expect(pendingInvites(groups, 'me')).toBe(1);
  });
});
