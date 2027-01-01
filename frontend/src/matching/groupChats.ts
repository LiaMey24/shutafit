import type { Group } from '../store/useGroups';

export interface GroupChatRow {
  group: Group;
  /** Latest message time, or the group's creation time while it has no message. */
  activity: number;
}

/**
 * Group conversations for the Chats tab: only groups I have JOINED (status accepted; an invitation is not a chat until it
 * is accepted), most recent activity first. Membership and consent are enforced by the database; this only presents them.
 */
export function buildGroupChatList(groups: Group[], myId: string | null): GroupChatRow[] {
  if (!myId) return [];
  return groups
    .filter((g) => g.members.some((m) => m.profileId === myId && m.status === 'accepted'))
    .map((group) => ({ group, activity: group.last?.ts ?? group.createdAt }))
    .sort((a, b) => b.activity - a.activity);
}

/** Groups whose name contains the query (case-insensitive, trimmed). An empty query keeps all. */
export function searchGroupChats(rows: GroupChatRow[], query: string): GroupChatRow[] {
  const q = query.trim().toLocaleLowerCase();
  return q ? rows.filter((r) => r.group.name.toLocaleLowerCase().includes(q)) : rows;
}

/** Number of invitations waiting for my answer. */
export function pendingInvites(groups: Group[], myId: string | null): number {
  return myId ? groups.filter((g) => g.members.some((m) => m.profileId === myId && m.status === 'invited')).length : 0;
}
