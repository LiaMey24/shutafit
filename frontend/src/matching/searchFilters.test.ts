import { describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  (globalThis as { localStorage?: unknown }).localStorage = { getItem: () => null, setItem: () => {}, removeItem: () => {} };
});
import type { Profile } from '../types';
import {
  EMPTY_FILTERS,
  MOVE_IN_RANGE,
  matchesSearch,
  moveInMode,
  setMoveInMode,
  setMoveInMonth,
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
    habits: { cleanliness: 3, presence: 3, guests: 3, noise: 3 },
    personality: { socialBattery: 3, weekend: ['couch'], hobbies: [], shows: [], music: [] },
    ...over,
  };
}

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
