import type { Match, Message } from '../types';

export type MatchSort = 'newest' | 'oldest' | 'score' | 'name';
export type MatchFilter = 'all' | 'new' | 'noChat';

export interface MatchRow {
  match: Match;
  score: number;
  messages: Message[];
  /** Display name, used by the alphabetical sort. */
  name?: string;
}

/** A match is "new" for this long after it was created. */
export const NEW_MATCH_HOURS = 48;
const NEW_MATCH_MS = NEW_MATCH_HOURS * 3_600_000;

/**
 * New = created less than 48 hours ago, from the real creation timestamp. At exactly 48 hours it is no longer new.
 * Messages never matter: starting a conversation neither starts nor ends the "new" period, and after the period the
 * match simply loses its badge (it stays in the list and in the All tab).
 */
export function isNewMatch(createdAt: number, now: number = Date.now()): boolean {
  return now - createdAt < NEW_MATCH_MS;
}

/**
 * Applies the Matches-screen tab: all, new (the 48 hour rule above) or "no chat yet" (no messages exchanged, at any
 * match age). Opening a chat creates no message, so it does not change the "no chat yet" status.
 */
export function filterMatches(rows: MatchRow[], filter: MatchFilter, now: number = Date.now()): MatchRow[] {
  if (filter === 'all') return rows;
  return rows.filter((r) => (filter === 'new' ? isNewMatch(r.match.createdAt, now) : r.messages.length === 0));
}

/**
 * The group matches a tab shows: all of them under "all", those whose group has no message yet (or that have no group)
 * under "no chat yet", and none under "new", since a group match has no date of its own.
 */
export function filterGroupMatches<T extends { group?: { last?: unknown } }>(items: T[], filter: MatchFilter): T[] {
  if (filter === 'all') return items;
  return filter === 'noChat' ? items.filter((i) => !i.group?.last) : [];
}

/**
 * Subtle date under a match card: "Today", "Yesterday", "5 days ago" (calendar days, up to 6), then a formatted
 * date (with the year only when it is not the current year). Localised by `locale`.
 */
export function matchDateLabel(createdAt: number, now: number, locale: string): string {
  const startOfDay = (t: number) => new Date(new Date(t).setHours(0, 0, 0, 0)).getTime();
  const days = Math.round((startOfDay(now) - startOfDay(createdAt)) / 86_400_000);
  if (days < 7) {
    const text = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' }).format(-Math.max(0, days), 'day');
    return text.charAt(0).toLocaleUpperCase(locale) + text.slice(1);
  }
  const sameYear = new Date(createdAt).getFullYear() === new Date(now).getFullYear();
  return new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', ...(sameYear ? {} : { year: 'numeric' }) }).format(createdAt);
}

/**
 * Sort order of the Matches list. Does not mutate and never changes a row (score, status, messages).
 *  - newest / oldest: by when the match was made
 *  - score: highest compatibility first
 *  - name: alphabetical, locale-aware (Hebrew and Latin names), case- and accent-insensitive
 * Ties fall back to the newest match first, so the order is always stable.
 */
export function sortMatches(rows: MatchRow[], sort: MatchSort, locale = 'he-IL'): MatchRow[] {
  const collator = new Intl.Collator(locale, { sensitivity: 'base', numeric: true });
  const byNewest = (a: MatchRow, b: MatchRow) => b.match.createdAt - a.match.createdAt;
  return [...rows].sort((a, b) => {
    switch (sort) {
      case 'oldest':
        return -byNewest(a, b);
      case 'score':
        return b.score - a.score || byNewest(a, b);
      case 'name':
        return collator.compare(a.name ?? '', b.name ?? '') || byNewest(a, b);
      default:
        return byNewest(a, b);
    }
  });
}
