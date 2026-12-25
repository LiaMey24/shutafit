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

const startOfDay = (t: number) => {
  const d = new Date(t);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
};

/** Conversations whose participant name contains the query (case-insensitive, trimmed). An empty query keeps all. */
export function searchChats<T extends { profileId: string }>(rows: T[], query: string, nameOf: (profileId: string) => string | undefined): T[] {
  const q = query.trim().toLocaleLowerCase();
  if (!q) return rows;
  return rows.filter((r) => (nameOf(r.profileId) ?? '').toLocaleLowerCase().includes(q));
}

/**
 * Label of a date separator inside a conversation: Today, Yesterday, otherwise the weekday and date
 * (with the year only when it is not the current year). Localised by `locale`.
 */
export function chatDayLabel(ts: number, now: number, locale: string): string {
  const days = Math.round((startOfDay(now) - startOfDay(ts)) / 86_400_000);
  if (days <= 1) {
    const text = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' }).format(-Math.max(0, days), 'day');
    return text.charAt(0).toLocaleUpperCase(locale) + text.slice(1);
  }
  const sameYear = new Date(ts).getFullYear() === new Date(now).getFullYear();
  return new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'long', ...(sameYear ? {} : { year: 'numeric' }) }).format(ts);
}

export type ThreadItem = { kind: 'day'; key: string; ts: number } | { kind: 'message'; key: string; message: Message };

/** Messages in order, with a day separator before the first message of each calendar day. Never reorders or drops a message. */
export function withDaySeparators(thread: Message[]): ThreadItem[] {
  const out: ThreadItem[] = [];
  let day = NaN;
  for (const m of thread) {
    const d = startOfDay(m.ts);
    if (d !== day) {
      day = d;
      out.push({ kind: 'day', key: `day-${d}`, ts: m.ts });
    }
    out.push({ kind: 'message', key: m.id, message: m });
  }
  return out;
}

/** The text to send, or null for an empty or whitespace-only message. Emojis and inner line breaks are kept as typed. */
export function outgoingText(raw: string): string | null {
  const trimmed = raw.trim();
  return trimmed ? trimmed : null;
}
