import { useEffect } from 'react';
import { create } from 'zustand';
import { useAuth } from '../auth/useAuth';
import { api } from '../lib/api';
import type { MatchPair } from '../matching/groupMatches';
import { cloudUser } from './cloud';

export interface GroupMember {
  profileId: string;
  status: 'invited' | 'accepted';
  invitedBy: string;
}

export interface GroupPair {
  a: string;
  b: string;
  /** Mutual match between the two. */
  matched: boolean;
  score: number;
}

export interface Group {
  id: string;
  name: string;
  members: GroupMember[];
  /** Every two accepted members, as the server sees them. */
  pairs: GroupPair[];
  /** The server's answer: the chat opens only when every pair qualifies. */
  chatOpen: boolean;
  /** My matches who may join this group of three as its fourth. */
  fourth: string[];
  createdAt: number;
  /** Latest message (the Chats list sorts and previews with it); undefined while the group has none. */
  last?: { ts: number; text: string; senderId: string };
}

export interface GroupMessage {
  id: string;
  senderId: string;
  text: string;
  ts: number;
}

interface GroupsState {
  groups: Group[];
  /** Pairs among my matches that qualify with each other: the raw material of group matches. */
  matchPairs: MatchPair[];
  /** True once the first load finished, so a screen can tell "not found" from "not loaded". */
  loaded: boolean;
  messages: Record<string, GroupMessage[]>;
}

/** Server state only (not persisted): groups are shared between people. */
export const useGroups = create<GroupsState>()(() => ({ groups: [], matchPairs: [], loaded: false, messages: {} }));

type Row = Record<string, string>;

export async function refreshGroups() {
  const uid = cloudUser();
  if (!uid) return;
  try {
    const data = await api<{ groups: (Row & { chat_open: boolean })[]; members: Row[]; pairs: (GroupPair & { group_id: string })[]; matchPairs: MatchPair[]; fourth: Row[] }>('GET', '/groups');
    if (cloudUser() !== uid) return;
    useGroups.setState({
      loaded: true,
      matchPairs: data.matchPairs,
      groups: data.groups.map((g) => ({
        id: g.id,
        name: g.name,
        chatOpen: g.chat_open,
        fourth: data.fourth.filter((c) => c.group_id === g.id).map((c) => c.profile_id),
        pairs: data.pairs.filter((p) => p.group_id === g.id).map(({ a, b, matched, score }) => ({ a, b, matched, score })),
        createdAt: new Date(g.created_at).getTime(),
        last: g.last_at ? { ts: new Date(g.last_at).getTime(), text: g.last_body, senderId: g.last_sender } : undefined,
        members: data.members
          .filter((m) => m.group_id === g.id)
          .map((m) => ({ profileId: m.profile_id, status: m.status as GroupMember['status'], invitedBy: m.invited_by })),
      })),
    });
  } catch (e) {
    console.warn('[groups] refresh failed', e);
  }
}

export async function refreshGroupChat(groupId: string) {
  const uid = cloudUser();
  if (!uid) return;
  try {
    const rows = await api<Row[]>('GET', `/groups/${groupId}/messages`);
    if (cloudUser() !== uid) return;
    const list = rows.map((r) => ({ id: r.id, senderId: r.sender_id, text: r.body, ts: new Date(r.sent_at).getTime() }));
    // Skip identical polls, so the chat does not re-render and re-scroll every few seconds.
    if (list.length === useGroups.getState().messages[groupId]?.length) return;
    useGroups.setState((s) => ({ messages: { ...s.messages, [groupId]: list } }));
  } catch (e) {
    console.warn('[groups] chat refresh failed', e);
  }
}

/** The actions below throw when the server refuses, so screens can show an error. */
export async function createGroup(name: string, memberIds: string[]): Promise<string> {
  const { id } = await api<{ id: string }>('POST', '/groups', { name, memberIds });
  await refreshGroups();
  return id;
}

export async function inviteMember(groupId: string, profileId: string) {
  await api('POST', `/groups/${groupId}/members`, { profileId });
  await refreshGroups();
}

export async function acceptInvite(groupId: string) {
  await api('PUT', `/groups/${groupId}/accept`);
  await refreshGroups();
}

export async function leaveGroup(groupId: string) {
  await api('DELETE', `/groups/${groupId}/membership`);
  await refreshGroups();
}

export async function sendGroupMessage(groupId: string, body: string) {
  await api('POST', `/groups/${groupId}/messages`, { id: crypto.randomUUID(), body });
  await refreshGroupChat(groupId);
}

/** While logged in: keeps groups and invitations fresh; clears them on logout. */
export function useGroupsSync(intervalMs: number) {
  const userId = useAuth((s) => (s.status === 'in' ? s.user?.id : undefined));
  useEffect(() => {
    useGroups.setState({ groups: [], matchPairs: [], loaded: false, messages: {} });
    if (!userId) return;
    void refreshGroups();
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void refreshGroups();
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [userId, intervalMs]);
}
