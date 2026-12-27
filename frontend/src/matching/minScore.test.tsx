import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import FilterSheet from '../components/FilterSheet';
import ProfileCardHead from '../components/ProfileCardHead';
import { SEED_PROFILES } from '../data/seedProfiles';
import { buildDeckFrom } from '../store/deck';
import { matchScore } from './score';
import { passesHardFilters } from './hardFilters';
import {
  EMPTY_FILTERS,
  MIN_SCORE,
  activeFilterCount,
  isEmptyFilters,
  isSectionActive,
  lowerMinimumTarget,
  meetsMinScore,
  resetSection,
} from './searchFilters';
import type { Profile } from '../types';

/** The sample "Dana" profile (same answers as src/data/demoProfile.ts). */
const me: Profile = {
  ...SEED_PROFILES[0],
  id: 'me',
  habits: { cleanliness: 4, sleep: 2, presence: 3, guests: 2, noise: 2 },
  personality: { socialBattery: 3, weekend: ['trips'], hobbies: ['cooking', 'yoga', 'reading'], shows: ['drama', 'docu'], music: ['indie', 'pop'] },
  filters: { maxBudget: 3200, areas: ['tlv', 'ramatgan'], smokes: false, okWithSmoker: false, hasPet: false, okWithPet: true, keepsKosher: false, kosherIsDealBreaker: false, keepsShabbat: false, shabbatIsDealBreaker: false },
};
const score = (id: string) => matchScore(me, SEED_PROFILES.find((p) => p.id === id)!).total;

describe('minimum compatibility filter', () => {
  it('defaults to 60 % with a 0–100 range in 5 % steps', () => {
    expect(EMPTY_FILTERS.minScore).toBe(60);
    expect(MIN_SCORE).toMatchObject({ min: 0, max: 100, step: 5, default: 60 });
  });
  it('is not an active filter at the default and counts when it differs', () => {
    expect(activeFilterCount(EMPTY_FILTERS)).toBe(0);
    expect(isEmptyFilters(EMPTY_FILTERS)).toBe(true);
    expect(activeFilterCount({ ...EMPTY_FILTERS, minScore: 40 })).toBe(1);
    expect(activeFilterCount({ ...EMPTY_FILTERS, minScore: 0 })).toBe(1);
    expect(activeFilterCount({ ...EMPTY_FILTERS, minScore: 40, gender: 'f' })).toBe(2);
  });
  it('does not count on the Matches screen (matches are not filtered by score)', () => {
    expect(activeFilterCount({ ...EMPTY_FILTERS, minScore: 40 }, 'matches')).toBe(0);
  });
  it('resetting the section or all filters restores the default', () => {
    const f = { ...EMPTY_FILTERS, minScore: 85 };
    expect(isSectionActive(f, 'minScore')).toBe(true);
    expect(resetSection(f, 'minScore').minScore).toBe(60);
    expect({ ...EMPTY_FILTERS, text: f.text }.minScore).toBe(60);
  });
  it('keeps people at or above the minimum', () => {
    expect(meetsMinScore(60, EMPTY_FILTERS)).toBe(true);
    expect(meetsMinScore(59, EMPTY_FILTERS)).toBe(false);
    expect(meetsMinScore(0, { ...EMPTY_FILTERS, minScore: 0 })).toBe(true);
  });
  it('lowers to the lowest step that reveals the best hidden profile, or null when none is hidden', () => {
    expect(lowerMinimumTarget([82, 59, 52, 35], EMPTY_FILTERS)).toBe(55);
    expect(lowerMinimumTarget([70, 65], EMPTY_FILTERS)).toBeNull();
    expect(lowerMinimumTarget([], EMPTY_FILTERS)).toBeNull();
    expect(lowerMinimumTarget([20], { ...EMPTY_FILTERS, minScore: 25 })).toBe(20);
  });
});

describe('Discover deck with the minimum', () => {
  const deck = buildDeckFrom(SEED_PROFILES, me, {});
  const shown = deck.filter((c) => meetsMinScore(c.score, EMPTY_FILTERS));
  it('keeps the descending compatibility sort', () => {
    const scores = shown.map((c) => c.score);
    expect(scores).toEqual([...scores].sort((a, b) => b - a));
  });
  it('shows only 60 %+ by default and never changes a score', () => {
    expect(shown.every((c) => c.score >= 60)).toBe(true);
    for (const c of shown) expect(c.score).toBe(matchScore(me, c.profile).total);
  });
  it('never bypasses the hard filters, even at 0 %', () => {
    const lowest = deck.filter((c) => meetsMinScore(c.score, { ...EMPTY_FILTERS, minScore: 0 }));
    expect(lowest.length).toBe(deck.length);
    expect(lowest.every((c) => passesHardFilters(me.filters, c.profile.filters).ok)).toBe(true);
    expect(lowest.map((c) => c.profile.id)).not.toContain('d4'); // smoker, "not suitable" for this user
  });
});

describe('demo data', () => {
  it('keeps the low-score examples unchanged', () => {
    expect(score('d4')).toBe(34); // 35 before Dev's updated demo answers (weekend list, trimmed tags)
    expect(score('d15')).toBe(34);
    expect(score('d8')).toBe(42);
  });
  it('has highly compatible profiles (80 %+) that pass the hard filters', () => {
    const high = ['d21', 'd22', 'd23', 'd24'].map((id) => SEED_PROFILES.find((p) => p.id === id)).filter(Boolean) as Profile[];
    expect(high.length).toBe(4);
    for (const p of high) {
      expect(matchScore(me, p).total).toBeGreaterThanOrEqual(80);
      expect(passesHardFilters(me.filters, p.filters).ok).toBe(true);
    }
  });
});

describe('filter sheet', () => {
  const sheet = (scope?: 'discover' | 'matches', minScore = 60) =>
    renderToStaticMarkup(<FilterSheet filters={{ ...EMPTY_FILTERS, minScore }} onChange={() => {}} count={3} onClose={() => {}} scope={scope} />);
  it('offers the minimum slider on Discover (0–100, step 5)', () => {
    const html = sheet('discover', 65);
    expect(html).toMatch(/type="range"[^>]*min="0"[^>]*max="100"[^>]*step="5"[^>]*value="65"/);
  });
  it('does not offer it on Matches', () => {
    expect(sheet('matches')).not.toContain('max="100"');
  });
});

describe('card layout regressions', () => {
  it('shows every area without ellipsis truncation, with a +N for more than three', () => {
    const many: Profile = { ...SEED_PROFILES[0], filters: { ...SEED_PROFILES[0].filters, areas: ['tlv', 'ramatgan', 'herzliya', 'jlm', 'haifa'] } };
    const html = renderToStaticMarkup(<ProfileCardHead profile={many} score={80} />);
    expect(html).not.toContain('truncate');
    expect(html).toMatch(/ \+2</);
    const three = renderToStaticMarkup(<ProfileCardHead profile={{ ...many, filters: { ...many.filters, areas: ['tlv', 'ramatgan', 'herzliya'] } }} />);
    expect(three).not.toMatch(/ \+\d</);
  });
});
