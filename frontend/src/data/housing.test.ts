// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { passesHardFilters } from '../matching/hardFilters';
import { matchPercent, passesDealBreakers } from '../matching/preferences';
import { EMPTY_FILTERS, matchesSearch } from '../matching/searchFilters';
import { fromRow, toRow } from '../store/cloud';
import type { Profile } from '../types';
import { demoProfile } from './demoProfile';
import { HOUSING_TYPES, ROOMMATE_COUNTS } from './housing';
import { SEED_PROFILES } from './seedProfiles';

const me = demoProfile();
const row = (p: Profile): Record<string, unknown> => ({ ...toRow(p), id: 'u-1' });

describe('optional housing answers', () => {
  it('survive the trip to the database and back', () => {
    for (const roommateCount of ROOMMATE_COUNTS) {
      for (const housingType of HOUSING_TYPES) {
        expect(fromRow(row({ ...me, roommateCount, housingType }))).toMatchObject({ roommateCount, housingType });
      }
    }
  });

  it('are sent as null when unanswered, so an answer can be removed', () => {
    expect(toRow({ ...me, roommateCount: undefined, housingType: undefined })).toMatchObject({ roommate_count: null, housing_type: null });
  });

  it('stay unanswered for existing rows, with or without the columns, and for unknown values', () => {
    const { roommate_count: _a, housing_type: _b, ...before } = row(me);
    for (const r of [before, { ...before, roommate_count: null, housing_type: null }, { ...before, roommate_count: '9', housing_type: 'castle' }]) {
      const p = fromRow(r);
      expect(p.roommateCount).toBeUndefined();
      expect(p.housingType).toBeUndefined();
    }
  });

  it('change neither the hard filters nor the score', () => {
    for (const other of SEED_PROFILES) {
      const a: Profile = { ...me, roommateCount: '1', housingType: 'room' };
      const b: Profile = { ...other, roommateCount: '3', housingType: 'sharedStudio' };
      expect(passesHardFilters(a.filters, b.filters)).toEqual(passesHardFilters(me.filters, other.filters));
      expect(passesDealBreakers(a, b)).toEqual(passesDealBreakers(me, other));
      expect(matchesSearch(b, EMPTY_FILTERS)).toBe(matchesSearch(other, EMPTY_FILTERS));
      expect(matchPercent(a, b)).toBe(matchPercent(me, other));
    }
  });
});
