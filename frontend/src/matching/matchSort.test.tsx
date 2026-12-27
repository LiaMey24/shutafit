import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import SearchBar from '../components/SearchBar';
import SortMenu from '../components/SortMenu';
import { useFilters } from '../store/useFilters';
import { SEED_PROFILES } from '../data/seedProfiles';
import { demoMatches } from '../data/demoMatches';
import { filterMatches, isNewMatch, matchDateLabel, sortMatches, type MatchRow } from './matchList';
import { EMPTY_FILTERS, matchesSearch } from './searchFilters';

const row = (id: string, name: string, createdAt: number, score: number, msgs = 0): MatchRow => ({
  match: { profileId: id, createdAt },
  score,
  name,
  messages: Array.from({ length: msgs }, (_, i) => ({ id: `${id}${i}`, from: 'me' as const, text: 'hi', ts: i })),
});
const ids = (r: MatchRow[]) => r.map((x) => x.match.profileId);

describe('Matches sorting', () => {
  const rows = [row('a', 'דניאל', 1, 90, 1), row('b', 'Zoe', 3, 60), row('c', 'אורי', 2, 90), row('d', 'Adam', 4, 75)];

  it('newest first is the default order and oldest first reverses it', () => {
    expect(ids(sortMatches(rows, 'newest'))).toEqual(['d', 'b', 'c', 'a']);
    expect(ids(sortMatches(rows, 'oldest'))).toEqual(['a', 'c', 'b', 'd']);
  });
  it('compatibility high to low, newest first among equal scores', () => {
    expect(ids(sortMatches(rows, 'score'))).toEqual(['c', 'a', 'd', 'b']);
  });
  it('alphabetical by name, locale-aware for Hebrew', () => {
    const he = ['אורי', 'בר', 'גל', 'דניאל', 'שחר', 'תמר'].map((n, i) => row(`h${i}`, n, i, 50));
    const shuffled = [he[4], he[0], he[5], he[2], he[1], he[3]];
    expect(sortMatches(shuffled, 'name', 'he-IL').map((r) => r.name)).toEqual(['אורי', 'בר', 'גל', 'דניאל', 'שחר', 'תמר']);
  });
  it('alphabetical by name for English, ignoring case', () => {
    const en = [row('1', 'bob', 1, 1), row('2', 'Alice', 2, 1), row('3', 'carol', 3, 1), row('4', 'Éva', 4, 1)];
    expect(sortMatches(en, 'name', 'en-IL').map((r) => r.name)).toEqual(['Alice', 'bob', 'carol', 'Éva']);
  });
  it('never mutates the input or changes a score or status', () => {
    const before = JSON.stringify(rows);
    for (const s of ['newest', 'oldest', 'score', 'name'] as const) {
      const out = sortMatches(rows, s, 'he-IL');
      expect(out).toHaveLength(rows.length);
      for (const r of out) expect(r).toBe(rows.find((x) => x.match.profileId === r.match.profileId)); // same rows, only reordered
    }
    expect(JSON.stringify(rows)).toBe(before);
  });
  it('works together with the All / New / In conversation tabs', () => {
    for (const s of ['newest', 'oldest', 'score', 'name'] as const) {
      expect(ids(sortMatches(filterMatches(rows, 'new', 10), s)).sort()).toEqual(['a', 'b', 'c', 'd']); // createdAt 1–4 are all within 48 h of now = 10
      expect(ids(sortMatches(filterMatches(rows, 'noChat', 10), s)).sort()).toEqual(['b', 'c', 'd']);
    }
  });
  it('works together with search and filters: sorting only reorders what they leave', () => {
    const profiles = SEED_PROFILES.slice(0, 8);
    const list = profiles.map((p, i) => row(p.id, p.name, i + 1, 40 + i));
    const f = { ...EMPTY_FILTERS, gender: 'f' as const };
    const kept = list.filter((r) => matchesSearch(profiles.find((p) => p.id === r.match.profileId)!, f));
    expect(kept.length).toBeGreaterThan(0);
    expect(kept.length).toBeLessThan(list.length);
    for (const s of ['newest', 'oldest', 'score', 'name'] as const) {
      expect(ids(sortMatches(kept, s, 'he-IL')).sort()).toEqual(ids(kept).sort());
    }
  });
});

describe('Sort menu', () => {
  const options = [{ id: 'newest' as const, label: 'Newest first' }, { id: 'name' as const, label: 'Name: alphabetical' }];
  it('shows its label and the selected option, with the menu closed', () => {
    const html = renderToStaticMarkup(<SortMenu label="Sort by" options={options} value="name" onChange={() => {}} />);
    expect(html).toContain('Sort by');
    expect(html).toContain('Name: alphabetical');
    expect(html).toContain('aria-expanded="false"');
    expect(html).not.toContain('role="menu"');
  });
});

describe('Matches search is independent of the Discover filters', () => {
  it('counts only its own active filters, not the Discover ones', () => {
    useFilters.getState().set({ ...EMPTY_FILTERS, gender: 'f' });
    const matches = renderToStaticMarkup(<SearchBar scope="matches" filters={EMPTY_FILTERS} onChange={() => {}} onOpenFilters={() => {}} />);
    expect(matches).toContain('<button');
    expect(matches).not.toContain('sr-only');
    const own = renderToStaticMarkup(<SearchBar scope="matches" filters={{ ...EMPTY_FILTERS, gender: 'f' }} onChange={() => {}} onOpenFilters={() => {}} />);
    expect(own).toContain('sr-only');
    useFilters.getState().reset();
  });
  it('shows the Matches text from its own value, not from the shared filter store', () => {
    useFilters.getState().set({ ...EMPTY_FILTERS, text: 'discover-only' });
    const html = renderToStaticMarkup(<SearchBar scope="matches" filters={{ ...EMPTY_FILTERS, text: 'mine' }} onChange={() => {}} onOpenFilters={() => {}} />);
    expect(html).toContain('value="mine"');
    expect(html).not.toContain('discover-only');
    useFilters.getState().reset();
  });
});

describe('New match = created within the last 48 hours', () => {
  const H = 3_600_000;
  const now = new Date(2026, 11, 24, 12, 0, 0).getTime();
  it('is new just under 48 hours, and not new at exactly 48 hours or later', () => {
    expect(isNewMatch(now - 48 * H + 1, now)).toBe(true);
    expect(isNewMatch(now - 48 * H, now)).toBe(false);
    expect(isNewMatch(now - 48 * H - 1, now)).toBe(false);
    expect(isNewMatch(now, now)).toBe(true);
    expect(isNewMatch(now + H, now)).toBe(true); // clock skew: never treated as old
  });
  it('the New tab uses the same rule and All keeps every match regardless of age', () => {
    const rows = [row('fresh', 'A', now - 1 * H, 50), row('edge', 'B', now - 48 * H + 1, 50), row('old', 'C', now - 48 * H, 50), row('ancient', 'D', now - 400 * 24 * H, 50)];
    expect(ids(filterMatches(rows, 'new', now))).toEqual(['fresh', 'edge']);
    expect(ids(filterMatches(rows, 'all', now))).toEqual(['fresh', 'edge', 'old', 'ancient']);
  });
  it('starting a conversation neither makes an old match new nor makes a new one old', () => {
    const rows = [row('newChat', 'A', now - 2 * H, 50, 3), row('newQuiet', 'B', now - 2 * H, 50, 0), row('oldChat', 'C', now - 5 * 24 * H, 50, 3), row('oldQuiet', 'D', now - 5 * 24 * H, 50, 0)];
    expect(ids(filterMatches(rows, 'new', now))).toEqual(['newChat', 'newQuiet']);
    // "No chat yet" = no messages at any age; the old match without messages is included, matches with messages are not
    expect(ids(filterMatches(rows, 'noChat', now))).toEqual(['newQuiet', 'oldQuiet']);
  });
  it('the badge disappears by itself as time passes, without removing the match', () => {
    const r = row('x', 'X', now, 50);
    expect(isNewMatch(r.match.createdAt, now + 47 * H)).toBe(true);
    expect(isNewMatch(r.match.createdAt, now + 49 * H)).toBe(false);
    expect(filterMatches([r], 'all', now + 49 * H)).toHaveLength(1);
  });
});

describe('Match date label', () => {
  const now = new Date(2026, 11, 24, 12, 0, 0).getTime();
  const daysAgo = (d: number, hour = 9) => new Date(2026, 11, 24 - d, hour, 0, 0).getTime();
  it('English: Today, Yesterday, N days ago, then a date', () => {
    expect(matchDateLabel(daysAgo(0, 8), now, 'en')).toBe('Today');
    expect(matchDateLabel(daysAgo(1, 23), now, 'en')).toBe('Yesterday');
    expect(matchDateLabel(daysAgo(5), now, 'en')).toBe('5 days ago');
    expect(matchDateLabel(daysAgo(12), now, 'en')).toMatch(/Dec/);
    expect(matchDateLabel(daysAgo(12), now, 'en')).not.toMatch(/2026/);
    expect(matchDateLabel(new Date(2025, 5, 1).getTime(), now, 'en')).toMatch(/2025/);
  });
  it('Hebrew uses Hebrew words and dates', () => {
    expect(matchDateLabel(daysAgo(0), now, 'he-IL')).toBe('היום');
    expect(matchDateLabel(daysAgo(1), now, 'he-IL')).toBe('אתמול');
    expect(matchDateLabel(daysAgo(5), now, 'he-IL')).toMatch(/5/);
    expect(matchDateLabel(daysAgo(30), now, 'he-IL')).toMatch(/נוב|דצמ/);
  });
});

describe('No chat yet tab', () => {
  it('lists every match without messages regardless of age, and a started chat leaves the tab', () => {
    const now = 1_000_000_000_000;
    const D = 24 * 3_600_000;
    const quiet = [row('a', 'A', now - 1000, 50), row('b', 'B', now - 3 * D, 50), row('c', 'C', now - 400 * D, 50)];
    expect(ids(filterMatches(quiet, 'noChat', now))).toEqual(['a', 'b', 'c']);
    const started = quiet.map((r) => (r.match.profileId === 'b' ? { ...r, messages: [{ id: 'm', from: 'me', text: 'hi', ts: now }] } : r));
    expect(ids(filterMatches(started, 'noChat', now))).toEqual(['a', 'c']);
    expect(filterMatches(started, 'all', now)).toHaveLength(3);
  });
});

describe('Offline demo matches and every sort order', () => {
  const now = Date.now();
  const demo = demoMatches(now);
  const rows: MatchRow[] = demo.matches.map((m, i) => ({ match: m, score: 40 + ((i * 17) % 55), name: SEED_PROFILES.find((p) => p.id === m.profileId)?.name ?? '', messages: demo.messages[m.profileId] ?? [] }));
  it('has recent and older matches, with and without conversations', () => {
    const fresh = filterMatches(rows, 'new', now);
    const old = rows.filter((r) => !isNewMatch(r.match.createdAt, now));
    expect(fresh.length).toBeGreaterThanOrEqual(3);
    expect(old.length).toBeGreaterThanOrEqual(3);
    expect(fresh.some((r) => r.messages.length > 0)).toBe(true);
    expect(fresh.some((r) => r.messages.length === 0)).toBe(true);
    expect(old.some((r) => r.messages.length > 0)).toBe(true);
    expect(old.some((r) => r.messages.length === 0)).toBe(true);
    expect(demo.matches.every((m) => SEED_PROFILES.some((p) => p.id === m.profileId))).toBe(true);
  });
  it('newest / oldest are exact opposites of the creation time', () => {
    const newest = sortMatches(rows, 'newest').map((r) => r.match.createdAt);
    const oldest = sortMatches(rows, 'oldest').map((r) => r.match.createdAt);
    expect(newest).toEqual([...newest].sort((a, b) => b - a));
    expect(oldest).toEqual([...newest].reverse());
  });
  it('compatibility and name sorts order correctly with these timestamps', () => {
    const scores = sortMatches(rows, 'score').map((r) => r.score);
    expect(scores).toEqual([...scores].sort((a, b) => b - a));
    const names = sortMatches(rows, 'name', 'he-IL').map((r) => r.name ?? '');
    expect(names).toEqual([...names].sort(new Intl.Collator('he-IL', { sensitivity: 'base' }).compare));
  });
  it('conversation messages come after the match and are from either side', () => {
    for (const m of demo.matches) for (const msg of demo.messages[m.profileId] ?? []) {
      expect(msg.ts).toBeGreaterThan(m.createdAt);
      expect([ 'me', m.profileId ]).toContain(msg.from);
    }
  });
});
