import { areaLabel, searchAreas, toAreaId } from '../data/areas';
import { AREAS } from '../data/questions';
import { describe, expect, it, vi } from 'vitest';

// The store persists to localStorage, which the node test environment lacks.
vi.hoisted(() => {
  (globalThis as { localStorage?: unknown }).localStorage = { getItem: () => null, setItem: () => {}, removeItem: () => {} };
});
import type { Profile } from '../types';
import { passesHardFilters } from './hardFilters';
import { buildInsights } from './insights';
import { pickShows, toShows } from '../data/questions';
import { jaccard, matchScore, showsSimilarity } from './score';
import { HABIT_QUESTIONS, scaleValue } from '../data/questions';
import { SEED_PROFILES } from '../data/seedProfiles';
import { groupCompatibility } from './group';
import { monthKey } from '../data/moveIn';
import { EMPTY_FILTERS, activeFilterCount, cycleArea, matchesSearch, resetSection, toggleTrait, type SearchFilters } from './searchFilters';
import { filterMatches, sortMatches, type MatchRow } from './matchList';
import { useApp } from '../store/useApp';

function makeProfile(over: Partial<Profile> = {}): Profile {
  return {
    id: 'x',
    name: 'בדיקה',
    age: 25,
    occupation: '',
    bio: '',
    filters: {
      maxBudget: 3000,
      areas: ['tlv'],
      smokes: false,
      okWithSmoker: true,
      hasPet: false,
      okWithPet: true,
      keepsKosher: false,
      kosherIsDealBreaker: false,
      keepsShabbat: false,
      shabbatIsDealBreaker: false,
    },
    habits: { cleanliness: 3, presence: 3, guests: 3, noise: 3 },
    personality: {
      socialBattery: 3,
      weekend: ['couch'],
      hobbies: ['gaming', 'cooking'],
      shows: ['comedy'],
      music: ['pop'],
    },
    ...over,
  };
}

const withFilters = (f: Partial<Profile['filters']>) =>
  makeProfile({ filters: { ...makeProfile().filters, ...f } });

describe('hard filters', () => {
  it('lets two compatible profiles through', () => {
    expect(passesHardFilters(makeProfile().filters, makeProfile().filters).ok).toBe(true);
  });

  it('blocks a smoker for someone who does not accept smokers, in both directions', () => {
    const smoker = withFilters({ smokes: true });
    const strict = withFilters({ okWithSmoker: false });
    expect(passesHardFilters(smoker.filters, strict.filters)).toEqual({ ok: false, reasons: ['עישון'] });
    expect(passesHardFilters(strict.filters, smoker.filters).ok).toBe(false);
  });

  it('blocks a pet owner for someone with an allergy', () => {
    const cat = withFilters({ hasPet: true });
    const allergic = withFilters({ okWithPet: false });
    expect(passesHardFilters(cat.filters, allergic.filters).reasons).toContain('חיית מחמד');
  });

  it('blocks only when kashrut is marked as a deal-breaker', () => {
    const soft = withFilters({ keepsKosher: true });
    const strict = withFilters({ keepsKosher: true, kosherIsDealBreaker: true });
    const none = makeProfile();
    expect(passesHardFilters(soft.filters, none.filters).ok).toBe(true);
    expect(passesHardFilters(strict.filters, none.filters).reasons).toEqual(['כשרות']);
    expect(passesHardFilters(strict.filters, soft.filters).ok).toBe(true);
  });

  it('blocks when there is no shared area or budgets are far apart', () => {
    expect(passesHardFilters(makeProfile().filters, withFilters({ areas: ['haifa'] }).filters).reasons).toEqual(['אזור']);
    expect(passesHardFilters(makeProfile().filters, withFilters({ maxBudget: 1800 }).filters).reasons).toEqual(['תקציב']);
    expect(passesHardFilters(makeProfile().filters, withFilters({ maxBudget: 2400 }).filters).ok).toBe(true);
  });
});

describe('match score', () => {
  it('gives 100 for identical answers', () => {
    expect(matchScore(makeProfile(), makeProfile()).total).toBe(100);
  });

  it('drops when habits are opposite', () => {
    const end = (v: number) => ({ habits: { cleanliness: v, presence: v, guests: v, partner: v, noise: v, weekendHome: v }, personality: { ...makeProfile().personality, socialBattery: v } });
    const s = matchScore(makeProfile(end(1)), makeProfile(end(5)));
    expect(s.habits).toBe(0);
    expect(s.total).toBeLessThanOrEqual(40); // only the personality share remains
  });

  it('scores friends and partner visits separately, and skips a missing partner answer', () => {
    const base = { ...makeProfile().habits, guests: 1, partner: 1 };
    const quiet = makeProfile({ habits: base });
    expect(matchScore(quiet, makeProfile({ habits: { ...base, partner: 5 } })).habits).toBe(89);
    expect(matchScore(quiet, makeProfile({ habits: { ...base, guests: 5 } })).habits).toBe(89);
    const old = makeProfile({ habits: { ...base, partner: undefined } });
    const other = makeProfile({ habits: { ...base, partner: 5 } });
    expect(matchScore(old, other).total).toBe(100);
    const { shared, gaps } = buildInsights(old, other);
    expect(gaps).toEqual([]);
    expect(shared.some((s) => s.startsWith('אירוח בני זוג'))).toBe(false);
  });

  it('every demo profile answers every habit', () => {
    for (const s of SEED_PROFILES) for (const q of HABIT_QUESTIONS) expect(q.options[(scaleValue(s, q.key) ?? 0) - 1], `${s.id} ${q.key}`).toBeDefined();
  });

  it('the house profile averages only the members who answered', () => {
    const old = makeProfile({ id: 'a' });
    const withPartner = makeProfile({ id: 'b', habits: { ...makeProfile().habits, partner: 5 } });
    expect(groupCompatibility([old, withPartner]).house.find((h) => h.key === 'partner')?.level).toBe('לא מפריע לי');
    expect(groupCompatibility([old]).house.some((h) => h.key === 'partner')).toBe(false);
  });

  it('jaccard is neutral when a list is empty', () => {
    expect(jaccard([], ['a'])).toBe(0.5);
    expect(jaccard(['a', 'b'], ['b', 'c'])).toBeCloseTo(1 / 3);
  });
});

describe('insights', () => {
  it('reports big habit gaps and shared habits, without the personality answers sign-up no longer asks', () => {
    const me = makeProfile({ habits: { cleanliness: 3, presence: 3, guests: 3, noise: 3, weekendHome: 1 } });
    const other = makeProfile({ habits: { cleanliness: 3, presence: 4, guests: 3, noise: 3, weekendHome: 5 } });
    const { gaps, shared } = buildInsights(me, other);
    expect(gaps).toEqual([{ topic: 'סוף שבוע', mine: 'בעיקר בחוץ', theirs: 'בעיקר בבית', size: 4 }]);
    expect(shared.some((s) => s.startsWith('סופ״ש'))).toBe(false);
    expect(shared.length).toBeGreaterThan(0); // shared habits (e.g. cleanliness) are still listed
    expect(shared.some((s) => s.startsWith('נוכחות'))).toBe(false); // gap of 1 is neither shared nor friction
  });
});

describe('matches list', () => {
  const row = (id: string, createdAt: number, score: number, msgs = 0): MatchRow => ({
    match: { profileId: id, createdAt },
    score,
    messages: Array.from({ length: msgs }, (_, i) => ({ id: `${id}${i}`, from: 'me', text: 'hi', ts: i })),
  });
  const rows = [row('a', 1, 90, 1), row('b', 3, 60), row('c', 2, 90)];

  it('sorts newest first and by score with newest as tiebreak', () => {
    expect(sortMatches(rows, 'newest').map((r) => r.match.profileId)).toEqual(['b', 'c', 'a']);
    expect(sortMatches(rows, 'score').map((r) => r.match.profileId)).toEqual(['c', 'a', 'b']);
  });

  it('filters new (48 hour rule, see matchSort.test.tsx) vs no chat yet', () => {
    // createdAt 1, 2, 3 are all "just now" relative to now = 4
    expect(filterMatches(rows, 'new', 4).map((r) => r.match.profileId)).toEqual(['a', 'b', 'c']);
    expect(filterMatches(rows, 'noChat').map((r) => r.match.profileId)).toEqual(['b', 'c']);
    expect(filterMatches(rows, 'all')).toHaveLength(3);
  });

  it('unmatch removes match and chat but keeps the swipe', () => {
    const s = useApp.getState();
    useApp.setState({
      swipes: { a: 'like' },
      matches: [{ profileId: 'a', createdAt: 1 }],
      messages: { a: [{ id: '1', from: 'me', text: 'hi', ts: 1 }] },
    });
    s.unmatch('a');
    const after = useApp.getState();
    expect(after.matches).toEqual([]);
    expect(after.messages.a).toBeUndefined();
    expect(after.swipes.a).toBe('like');
  });
});

describe('search filters', () => {
  const p = makeProfile({ age: 26, gender: 'f', filters: { ...makeProfile().filters, maxBudget: 3000, areas: ['tlv', 'haifa'] } });
  const f = (o: Partial<SearchFilters>): SearchFilters => ({ ...EMPTY_FILTERS, ...o });

  it('filters by age and budget range; the top end means no limit', () => {
    expect(matchesSearch(p, f({ age: [25, 30] }))).toBe(true);
    expect(matchesSearch(p, f({ age: [18, 25] }))).toBe(false);
    expect(matchesSearch(p, f({ budget: [3500, 5500] }))).toBe(false);
    expect(matchesSearch(p, f({ budget: [1800, 2500] }))).toBe(false);
    expect(matchesSearch(makeProfile({ age: 55 }), f({ age: [30, 40] }))).toBe(true);
  });

  it('filters by move-in window', () => {
    const soon = makeProfile({ moveIn: monthKey(1) });
    expect(matchesSearch(soon, f({ moveIn: [0, 2] }))).toBe(true);
    expect(matchesSearch(soon, f({ moveIn: [3, 6] }))).toBe(false);
    expect(matchesSearch(makeProfile({ moveIn: monthKey(11) }), f({ moveIn: [5, 11] }))).toBe(true);
    expect(matchesSearch(makeProfile(), f({ moveIn: [0, 3] }))).toBe(false);
    expect(matchesSearch(makeProfile(), f({}))).toBe(true);
  });

  it('filters by gender', () => {
    expect(matchesSearch(p, f({ gender: 'f' }))).toBe(true);
    expect(matchesSearch(p, f({ gender: 'm' }))).toBe(false);
    expect(matchesSearch(makeProfile(), f({ gender: 'f' }))).toBe(false);
  });

  it('includes and excludes lifestyle traits, never both', () => {
    const smoker = withFilters({ smokes: true });
    expect(matchesSearch(smoker, f({ include: ['smoking'] }))).toBe(true);
    expect(matchesSearch(smoker, f({ exclude: ['smoking'] }))).toBe(false);
    expect(matchesSearch(p, f({ include: ['smoking'] }))).toBe(false);
    expect(matchesSearch(p, f({ exclude: ['smoking'] }))).toBe(true);
    const both = toggleTrait(toggleTrait(EMPTY_FILTERS, 'smoking', 'include'), 'smoking', 'exclude');
    expect(both.include).toEqual([]);
    expect(both.exclude).toEqual(['smoking']);
  });

  it('includes and excludes areas', () => {
    expect(matchesSearch(p, f({ includeAreas: ['jlm', 'tlv'] }))).toBe(true);
    expect(matchesSearch(p, f({ includeAreas: ['jlm'] }))).toBe(false);
    expect(matchesSearch(p, f({ excludeAreas: ['haifa'] }))).toBe(false);
    expect(matchesSearch(p, f({ excludeAreas: ['jlm'] }))).toBe(true);
    expect(cycleArea(cycleArea(EMPTY_FILTERS, 'tlv'), 'tlv').excludeAreas).toEqual(['tlv']);
  });

  it('each section resets on its own', () => {
    const busy = f({ age: [20, 25], budget: [2000, 3000], gender: 'f', include: ['pets'], exclude: ['smoking'], includeAreas: ['tlv'] });
    expect(activeFilterCount(busy)).toBe(6);
    const afterAge = resetSection(busy, 'age');
    expect(afterAge.age).toEqual(EMPTY_FILTERS.age);
    expect(afterAge.budget).toEqual([2000, 3000]);
    expect(afterAge.include).toEqual(['pets']);
    expect(resetSection(busy, 'areas').includeAreas).toEqual([]);
    expect(activeFilterCount(resetSection(resetSection(busy, 'include'), 'exclude'))).toBe(4);
  });
});

describe('tv answers', () => {
  it('keeps "none" and "do not care" apart from genres', () => {
    expect(pickShows(['drama', 'comedy'], ['drama', 'comedy', 'none'])).toEqual(['none']);
    expect(pickShows(['any'], ['any', 'news'])).toEqual(['news']);
    expect(showsSimilarity(['any'], ['drama'])).toBe(0.5);
  });

  it('drops answers that are no longer offered', () => {
    expect(toShows(['crime', 'drama', 'anime'])).toEqual(['drama']);
  });
});

describe('neighborhoods and typed areas', () => {
  const inAreas = (...areas: string[]) => makeProfile({ filters: { ...makeProfile().filters, areas } }).filters;

  it('matches a whole city with its neighborhoods, not two different neighborhoods', () => {
    expect(passesHardFilters(inAreas('tlv'), inAreas('tlv:פלורנטין')).ok).toBe(true);
    expect(passesHardFilters(inAreas('tlv:יפו'), inAreas('tlv:פלורנטין')).ok).toBe(false);
    expect(passesHardFilters(inAreas('tlv:יפו'), inAreas('haifa')).ok).toBe(false);
  });

  it('turns typed text into a listed id when the name is known', () => {
    expect(toAreaId('  תל אביב ')).toBe('tlv');
    expect(toAreaId('פלורנטין, תל אביב')).toBe('tlv:פלורנטין');
    expect(toAreaId('זכרון   יעקב')).toBe('זכרון יעקב');
  });

  it('suggests neighborhoods while typing and skips selected ones', () => {
    expect(searchAreas('פלור', []).map((a) => a.id)).toEqual(['tlv:פלורנטין']);
    expect(searchAreas('פלור', ['tlv:פלורנטין'])).toEqual([]);
    expect(searchAreas('', [])).toEqual([]);
    expect(searchAreas('תל אביב-יפו', []).map((a) => a.id)).toEqual(['tlv:יפו']);
    expect(toAreaId("שכונה ב', באר שבע")).toBe('beersheva:שכונה ב׳');
  });

  it('knows every city of the filter sheet by the same id and name', () => {
    for (const a of AREAS) expect(areaLabel(a.id)).toBe(a.label);
  });
});
