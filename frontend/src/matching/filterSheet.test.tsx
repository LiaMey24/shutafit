import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import FilterSheet from '../components/FilterSheet';
import ProfileCardHead from '../components/ProfileCardHead';
import { SEED_PROFILES } from '../data/seedProfiles';
import { livingScore } from './score';
import { passesHardFilters } from './hardFilters';
import { EMPTY_FILTERS } from './searchFilters';
import type { Profile } from '../types';

/** The sample "Dana" profile (same answers as src/data/demoProfile.ts). */
const me: Profile = {
  ...SEED_PROFILES[0],
  id: 'me',
  habits: { cleanliness: 4, presence: 3, guests: 2, partner: 1, noise: 2 },
  personality: { socialBattery: 3, weekend: ['trips'], hobbies: ['cooking', 'yoga', 'reading'], shows: ['drama', 'docu'], music: ['israeli', 'pop'] },
  filters: { maxBudget: 3200, areas: ['tlv', 'ramatgan'], smokes: false, okWithSmoker: false, hasPet: false, okWithPet: true, keepsKosher: false, kosherIsDealBreaker: false, keepsShabbat: false, shabbatIsDealBreaker: false },
};
const score = (id: string) => livingScore(me, SEED_PROFILES.find((p) => p.id === id)!);

describe('demo data', () => {
  it('keeps the low living-score examples low', () => {
    expect(score('d4')).toBe(51);
    expect(score('d15')).toBe(53);
    expect(score('d8')).toBe(60);
  });
  it('has highly compatible profiles (80 %+) that pass the hard filters', () => {
    const high = ['d21', 'd22', 'd23', 'd24'].map((id) => SEED_PROFILES.find((p) => p.id === id)).filter(Boolean) as Profile[];
    expect(high.length).toBe(4);
    for (const p of high) {
      expect(livingScore(me, p)).toBeGreaterThanOrEqual(80);
      expect(passesHardFilters(me.filters, p.filters).ok).toBe(true);
    }
  });
});

describe('filter sheet', () => {
  it('offers only budget, age, gender, move-in and spoken languages', () => {
    const html = renderToStaticMarkup(<FilterSheet filters={EMPTY_FILTERS} onChange={() => {}} count={3} onClose={() => {}} />);
    const titles = [...html.matchAll(/<h3[^>]*>([^<]*)<\/h3>/g)].map((m) => m[1]);
    expect(titles).toEqual(['תקציב', 'גיל', 'מגדר', 'כניסה לדירה', 'שפות מדוברות']);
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
