import { describe, expect, it, vi } from 'vitest';

// Insights pull in the i18n store, which reads localStorage; the node test environment has none.
vi.hoisted(() => {
  (globalThis as { localStorage?: unknown }).localStorage = { getItem: () => null, setItem: () => {}, removeItem: () => {} };
});
import type { Profile } from '../types';
import { buildInsights } from './insights';
import { cardConditions, cardTraits, categoryScores } from './cardData';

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
    personality: { socialBattery: 3, weekend: ['couch'], hobbies: ['gaming'], shows: [], music: [] },
    ...over,
  };
}

describe('cardConditions', () => {
  it('shows nothing when the person has no deal-breakers', () => {
    expect(cardConditions(makeProfile())).toEqual({ required: [], excluded: [] });
  });

  it('maps deal-breakers to required (green) and excluded (red), and never to both', () => {
    const p = makeProfile();
    p.filters = { ...p.filters, okWithSmoker: false, okWithPet: false, keepsShabbat: true, shabbatIsDealBreaker: true, keepsKosher: true, kosherIsDealBreaker: true };
    const c = cardConditions(p);
    expect(c.required).toEqual(['shabbat', 'kosher']);
    expect(c.excluded).toEqual(['smoking', 'pets']);
    expect(c.required.filter((k) => c.excluded.includes(k))).toEqual([]);
  });

  it('ignores kosher/Shabbat that are kept but not deal-breakers', () => {
    const p = makeProfile();
    p.filters = { ...p.filters, keepsKosher: true, keepsShabbat: true };
    expect(cardConditions(p).required).toEqual([]);
  });
});

describe('cardTraits', () => {
  it('derives only clear leanings from the habit scales', () => {
    expect(cardTraits(makeProfile())).toEqual([]);
    const p = makeProfile({ habits: { cleanliness: 3, presence: 5, guests: 5, noise: 1 } });
    expect(cardTraits(p)).toEqual(['workFromHome']); // quiet / morning / hosts are living habits, not tags
    expect(cardTraits(makeProfile({ habits: { cleanliness: 3, presence: 3, guests: 3, noise: 3 } }))).toEqual([]);
  });
});

describe('categoryScores', () => {
  it('counts vegetarian and vegan in the lifestyle percentage', () => {
    const percent = (a: string[], b: string[]) =>
      categoryScores(makeProfile({ lifestyle: a }), makeProfile({ lifestyle: b })).find((c) => c.key === 'conditions')!.percent;
    expect(percent(['vegetarian'], [])).toBe(83);
    expect(percent(['vegetarian'], ['vegan'])).toBe(83);
    expect(percent(['vegan'], [])).toBe(67);
  });

  it('scores budget, conditions and lifestyle (no area: it is a deal-breaker) and omits move-in when unknown', () => {
    const a = makeProfile();
    const b = makeProfile({ id: 'y' });
    b.filters = { ...b.filters, maxBudget: 4000, areas: ['tlv', 'jlm'], hasPet: true };
    const s = Object.fromEntries(categoryScores(a, b).map((c) => [c.key, c.percent]));
    expect(s.budget).toBe(75);
    expect(s.area).toBeUndefined();
    expect(s.conditions).toBe(83); // pets differ, the other three practices match
    expect(s.lifestyle).toBe(100);
    expect(s.moveIn).toBeUndefined();
  });

  it('scores move-in by months apart when both gave a month', () => {
    const a = makeProfile({ moveIn: '2027-03' });
    expect(categoryScores(a, makeProfile({ moveIn: '2027-03' })).find((c) => c.key === 'moveIn')?.percent).toBe(100);
    expect(categoryScores(a, makeProfile({ moveIn: '2027-05' })).find((c) => c.key === 'moveIn')?.percent).toBe(60);
    expect(categoryScores(a, makeProfile({ moveIn: '2028-03' })).find((c) => c.key === 'moveIn')?.percent).toBe(0);
  });
});

describe('buildInsights language', () => {
  it('defaults to Hebrew and can produce English', () => {
    const a = makeProfile();
    const b = makeProfile({ id: 'y', personality: { socialBattery: 3, weekend: ['couch'], hobbies: ['gaming'], shows: [], music: [] } });
    const he = buildInsights(a, b).shared;
    const en = buildInsights(a, b, 'en').shared;
    expect(he.length).toBeGreaterThan(0);
    // shared interests are listed too, in the chosen language
    expect(he.some((s) => s.startsWith('תחביבים: '))).toBe(true);
    expect(en.some((s) => s.startsWith('Hobbies: '))).toBe(true);
    expect(en.join()).not.toMatch(/[\u0590-\u05FF]/);
    expect(en.some((s) => s.includes('you both'))).toBe(true);
  });

  it('keeps the gap threshold behaviour', () => {
    const a = makeProfile();
    const b = makeProfile({ id: 'y', habits: { cleanliness: 5, presence: 3, guests: 3, noise: 3 } });
    const gaps = buildInsights(a, b, 'en').gaps;
    expect(gaps).toHaveLength(1);
    expect(gaps[0]).toMatchObject({ topic: 'Cleanliness and order', mine: 'It depends', theirs: 'Out of the question', size: 2 });
  });
});
