import { describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  (globalThis as { localStorage?: unknown }).localStorage = { getItem: () => null, setItem: () => {}, removeItem: () => {} };
});
import type { Profile } from '../types';
import {
  EMPTY_FILTERS,
  MOVE_IN_RANGE,
  activeFilterCount,
  matchesSearch,
  moveInMode,
  resetSection,
  setMoveInMode,
  setMoveInMonth,
  toggleArea,
  toggleLifestyle,
  toggleTrait,
} from './searchFilters';

function makeProfile(over: Partial<Profile> = {}): Profile {
  return {
    id: 'x',
    name: 'בדיקה',
    age: 26,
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
    habits: { cleanliness: 3, sleep: 3, presence: 3, guests: 3, noise: 3 },
    personality: { socialBattery: 3, weekend: ['couch'], hobbies: [], shows: [], music: [] },
    ...over,
  };
}

describe('lifestyle filter', () => {
  it('requires every selected trait (derived from habits) and ignores it when empty', () => {
    const homebody = makeProfile({ habits: { cleanliness: 3, sleep: 3, presence: 5, guests: 3, noise: 1 } });
    const plain = makeProfile();
    expect(matchesSearch(plain, EMPTY_FILTERS)).toBe(true);
    const wfh = toggleLifestyle(EMPTY_FILTERS, 'workFromHome');
    expect(matchesSearch(homebody, wfh)).toBe(true);
    expect(matchesSearch(plain, wfh)).toBe(false);
    const both = toggleLifestyle(wfh, 'vegan');
    expect(matchesSearch(homebody, both)).toBe(false);
  });

  it('counts as an active section and resets', () => {
    const f = toggleLifestyle(EMPTY_FILTERS, 'vegetarian');
    expect(activeFilterCount(f)).toBe(1);
    expect(resetSection(f, 'lifestyle').lifestyle).toEqual([]);
    expect(toggleLifestyle(f, 'vegetarian').lifestyle).toEqual([]);
  });
});

describe('conditions and areas never sit on both sides', () => {
  it('toggleTrait keeps a trait out of the opposite list', () => {
    const f = toggleTrait(toggleTrait(EMPTY_FILTERS, 'pets', 'include'), 'pets', 'exclude');
    expect(f.include).toEqual([]);
    expect(f.exclude).toEqual(['pets']);
  });

  it('toggleArea includes, excludes and deselects', () => {
    let f = toggleArea(EMPTY_FILTERS, 'tlv', 'include');
    expect(f.includeAreas).toEqual(['tlv']);
    f = toggleArea(f, 'tlv', 'exclude');
    expect(f.includeAreas).toEqual([]);
    expect(f.excludeAreas).toEqual(['tlv']);
    f = toggleArea(f, 'tlv', 'exclude');
    expect(f.excludeAreas).toEqual([]);
  });
});

describe('move-in modes', () => {
  it('maps flexible / soon / month onto the month window and back', () => {
    expect(moveInMode(EMPTY_FILTERS)).toBe('flexible');
    const soon = setMoveInMode(EMPTY_FILTERS, 'soon');
    expect(soon.moveIn).toEqual([0, 1]);
    expect(moveInMode(soon)).toBe('soon');
    const month = setMoveInMonth(setMoveInMode(EMPTY_FILTERS, 'month'), 4);
    expect(month.moveIn).toEqual([4, 4]);
    expect(moveInMode(month)).toBe('month');
    expect(setMoveInMode(month, 'month')).toBe(month); // keeps the chosen month
    expect(setMoveInMode(month, 'flexible').moveIn).toEqual([MOVE_IN_RANGE.min, MOVE_IN_RANGE.max]);
  });

  it('hides profiles without a move-in month once a window is chosen (existing behaviour)', () => {
    expect(matchesSearch(makeProfile(), setMoveInMode(EMPTY_FILTERS, 'soon'))).toBe(false);
  });
});
