import type { Match, Message } from '../types';

export interface ChatRow {
  profileId: string;
  last: Message;
}

/**
 * Conversations for the Chats tab: matches that have at least one message, newest message first.
 * (Matches with no messages yet live on the Matches screen as "new".)
 */
export function buildChatList(matches: Match[], messages: Record<string, Message[]>): ChatRow[] {
  return matches
    .flatMap((m) => {
      const thread = messages[m.profileId];
      return thread && thread.length > 0 ? [{ profileId: m.profileId, last: thread[thread.length - 1] }] : [];
    })
    .sort((a, b) => b.last.ts - a.last.ts);
}

export type DayBucket = 'today' | 'yesterday' | 'week' | 'older';

/** Calendar-day distance in the local time zone: today, yesterday, within the last 6 days, or older. */
export function dayBucket(ts: number, now: number): DayBucket {
  const startOf = (t: number) => {
    const d = new Date(t);
    return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  };
  const days = Math.round((startOf(now) - startOf(ts)) / 86_400_000);
  if (days <= 0) return 'today';
  if (days === 1) return 'yesterday';
  if (days < 7) return 'week';
  return 'older';
}
