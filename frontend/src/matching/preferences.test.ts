import { describe, expect, it } from 'vitest';
import { emptyProfile } from '../data/newProfile';
import { buildDeckFrom } from '../store/deck';
import { fromRow, toRow } from '../store/cloud';
import type { Profile } from '../types';
import { conditionState } from './conditions';
import { isMandatory, matchPercent, passesDealBreakers, preferenceLevel, withMandatory, withPreference } from './preferences';

const person = (id: string, patch: Partial<Profile> = {}): Profile => {
  const p = emptyProfile();
  return { ...p, id, name: id, filters: { ...p.filters, areas: ['tlv'] }, habits: { cleanliness: 3, presence: 3, guests: 3, partner: 3, noise: 3 }, ...patch };
};
const me = person('me');

describe('step 3 preference scales', () => {
  it('starts neutral, except that a smoker is not accepted', () => {
    expect(preferenceLevel(me, 'smoking')).toBe(1);
    expect(preferenceLevel(me, 'veganKitchen')).toBe(3);
  });

  it('keeps every level and the older filter fields in step', () => {
    for (const level of [1, 2, 3, 4] as const) {
      for (const id of ['smoking', 'pets', 'kosher', 'shabbat'] as const) expect(preferenceLevel(withPreference(me, id, level), id)).toBe(level);
    }
    expect(withPreference(me, 'smoking', 2).filters.okWithSmoker).toBe(true);
    expect(withPreference(me, 'pets', 1).filters.okWithPet).toBe(false);
    expect(withPreference(me, 'pets', 2).filters.petAttitude).toBe('preferNot');
  });

  it('hides a clash with "not for me", in both directions', () => {
    const keeper = person('keeper', { filters: { ...me.filters, keepsKosher: true } });
    const no = withPreference(me, 'kosher', 1);
    expect(passesDealBreakers(no, keeper).ok).toBe(false);
    expect(passesDealBreakers(keeper, no).ok).toBe(false);
    const vegan = person('vegan', { lifestyle: ['vegan'] });
    expect(passesDealBreakers(withPreference(me, 'vegetarianKitchen', 1), vegan).ok).toBe(false);
    expect(passesDealBreakers(withPreference(me, 'veganKitchen', 1), person('veg', { lifestyle: ['vegetarian'] })).ok).toBe(true);
  });

  it('"prefer not" takes 5 points off each clash, for both people, without hiding anyone', () => {
    const keeps = { ...me.filters, keepsShabbat: true };
    const pool = [person('host', { filters: keeps }), person('other', { habits: { cleanliness: 3, presence: 3, guests: 3, partner: 3, noise: 4 } })];
    const deck = buildDeckFrom(pool, withPreference(me, 'shabbat', 2), {});
    expect(deck.map((c) => [c.profile.id, c.score])).toEqual([['host', 95], ['other', 94]]);
    const host = person('host', { filters: { ...keeps, hasPet: true } });
    const picky = withPreference(withPreference(me, 'shabbat', 2), 'pets', 2);
    expect([matchPercent(picky, host), matchPercent(host, picky)]).toEqual([90, 90]);
  });

  it('can require kosher, and drops the requirement when the answer changes', () => {
    const must = withMandatory(me, 'kosher', true);
    expect(isMandatory(must, 'kosher')).toBe(true);
    expect(passesDealBreakers(must, person('x')).ok).toBe(false);
    expect(isMandatory(withPreference(must, 'kosher', 3), 'kosher')).toBe(false);
  });

  it('reaches other users through the database row', () => {
    const p = withPreference(person('me', { lifestyle: ['vegan'] }), 'kosher', 1);
    const back = fromRow({ ...toRow(p), id: 'x' });
    expect([back.roommatePrefs, back.lifestyle]).toEqual([{ kosher: 1 }, ['vegan']]);
    expect(conditionState(back, 'kosher')).toBe('excluded');
  });
});
