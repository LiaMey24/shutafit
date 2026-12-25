import { describe, expect, it } from 'vitest';
import { SEED_PROFILES } from '../data/seedProfiles';
import type { Profile } from '../types';
import { CONDITION_IDS, LIFESTYLE_IDS, RETIRED_LIFESTYLE_IDS, conditionState, isEnforced, lifestyleOf, toggleCondition, toggleLifestyleOf, withConditionState } from './conditions';
import { cardConditions } from './cardData';
import { passesHardFilters } from './hardFilters';
import { EMPTY_FILTERS, matchesSearch, toggleLanguageFilter, toggleTrait, type SearchFilters } from './searchFilters';

const neutralFilters = { ...SEED_PROFILES[0].filters, smokes: false, okWithSmoker: true, hasPet: false, okWithPet: true, keepsKosher: false, kosherIsDealBreaker: false, keepsShabbat: false, shabbatIsDealBreaker: false };
const base = (): Profile => ({ ...SEED_PROFILES[0], id: 'me', filters: neutralFilters, languages: undefined, conditionPrefs: undefined, hostsPartners: undefined, lifestyle: undefined });
const f = (over: Partial<SearchFilters>): SearchFilters => ({ ...EMPTY_FILTERS, ...over });

describe('condition states', () => {
  it('has the same five conditions in both sections', () => {
    expect(CONDITION_IDS).toEqual(['smoking', 'pets', 'shabbat', 'kosher', 'hosting']);
  });

  it('every condition can be required, excluded or neutral, and the other side is cleared', () => {
    for (const id of CONDITION_IDS) {
      let p = toggleCondition(base(), id, 'required');
      expect(conditionState(p, id)).toBe('required');
      p = toggleCondition(p, id, 'excluded');
      expect(conditionState(p, id)).toBe('excluded');
      expect(cardConditions(p).required).not.toContain(id);
      p = toggleCondition(p, id, 'excluded'); // clicking the active chip again clears it
      expect(conditionState(p, id)).toBe('neutral');
    }
  });

  it('conditions are independent of each other', () => {
    let p = toggleCondition(base(), 'smoking', 'excluded');
    p = toggleCondition(p, 'hosting', 'required');
    expect(conditionState(p, 'smoking')).toBe('excluded');
    expect(conditionState(p, 'hosting')).toBe('required');
    expect(conditionState(p, 'pets')).toBe('neutral');
  });

  it('keeps writing the legacy hard-filter fields the matching engine reads', () => {
    const p = withConditionState(withConditionState(withConditionState(base(), 'smoking', 'excluded'), 'pets', 'excluded'), 'kosher', 'required');
    expect(p.filters.okWithSmoker).toBe(false);
    expect(p.filters.okWithPet).toBe(false);
    expect(p.filters.keepsKosher && p.filters.kosherIsDealBreaker).toBe(true);
    expect(p.conditionPrefs).toBeUndefined(); // nothing extra stored for what the legacy fields already express
    const back = withConditionState(p, 'smoking', 'neutral');
    expect(back.filters.okWithSmoker).toBe(true);
  });

  it('stores states the legacy fields cannot express in conditionPrefs, without touching the personal answers', () => {
    const start = base();
    const p = withConditionState(withConditionState(start, 'smoking', 'required'), 'shabbat', 'excluded');
    expect(p.conditionPrefs).toEqual({ smoking: 'required', shabbat: 'excluded' });
    expect(p.filters).toEqual(start.filters);
    expect(p.habits).toEqual(start.habits);
    expect(p.personality).toEqual(start.personality);
    expect(isEnforced('smoking', 'required')).toBe(false);
    expect(isEnforced('smoking', 'excluded')).toBe(true);
  });

  it('does not change who sees whom: hard filters ignore conditionPrefs', () => {
    const a = base();
    const b = SEED_PROFILES[1];
    const before = passesHardFilters(a.filters, b.filters);
    const a2 = withConditionState(withConditionState(a, 'hosting', 'required'), 'shabbat', 'excluded');
    expect(passesHardFilters(a2.filters, b.filters)).toEqual(before);
  });

  it('turning required kosher off keeps the person\'s own kosher practice', () => {
    const on = withConditionState(base(), 'kosher', 'required');
    const off = withConditionState(on, 'kosher', 'neutral');
    expect(off.filters.keepsKosher).toBe(true);
    expect(off.filters.kosherIsDealBreaker).toBe(false);
  });
});

describe('lifestyle tags', () => {
  it('offers the four descriptive tags, in order', () => {
    expect(LIFESTYLE_IDS).toEqual(['workFromHome', 'vegetarian', 'vegan', 'lgbtq']);
  });

  it('falls back to the trait derived from habits until the person chooses', () => {
    const p: Profile = { ...base(), habits: { cleanliness: 3, sleep: 5, presence: 5, guests: 3, noise: 3 } };
    expect(lifestyleOf(p)).toEqual(['workFromHome']); // night owl is no longer a tag: sleep is a living habit
    const chosen = toggleLifestyleOf(p, 'vegan');
    expect(chosen.lifestyle).toEqual(['workFromHome', 'vegan']);
    expect(chosen.habits).toEqual(p.habits); // habit answers are never changed
    expect(lifestyleOf(toggleLifestyleOf(chosen, 'workFromHome'))).toEqual(['vegan']);
  });

  it('an explicit empty selection stays empty', () => {
    const p = { ...base(), lifestyle: [] };
    expect(lifestyleOf(p)).toEqual([]);
  });

  it('retired tags are hidden but never deleted from stored data', () => {
    const stored = { ...base(), lifestyle: ['quiet', 'earlyBird', 'vegan', 'hostsFriends', 'nightOwl'] };
    expect(lifestyleOf(stored)).toEqual(['vegan']); // only the visible tags
    const toggled = toggleLifestyleOf(stored, 'lgbtq');
    expect(lifestyleOf(toggled)).toEqual(['vegan', 'lgbtq']);
    for (const id of RETIRED_LIFESTYLE_IDS.filter((x) => stored.lifestyle.includes(x))) expect(toggled.lifestyle).toContain(id);
    expect(toggleLifestyleOf(toggled, 'vegan').lifestyle).toEqual(expect.arrayContaining(['lgbtq', 'quiet', 'earlyBird', 'hostsFriends', 'nightOwl']));
  });
});

describe('Discover filters for the new fields', () => {
  it('filters by spoken languages (any of the selected)', () => {
    const he = { ...base(), languages: ['he'] };
    const en = { ...base(), languages: ['en', 'fr'] };
    const none = { ...base(), languages: undefined };
    const flt = toggleLanguageFilter(toggleLanguageFilter(EMPTY_FILTERS, 'fr'), 'ru');
    expect(matchesSearch(en, flt)).toBe(true);
    expect(matchesSearch(he, flt)).toBe(false);
    expect(matchesSearch(none, flt)).toBe(false);
    expect(toggleLanguageFilter(flt, 'fr').languages).toEqual(['ru']);
  });

  it('required / not-for-me work for all five conditions, including hosting', () => {
    const host = { ...base(), hostsPartners: true };
    const noHost = { ...base(), hostsPartners: false };
    const unknown = { ...base(), hostsPartners: undefined };
    expect(matchesSearch(host, f({ include: ['hosting'] }))).toBe(true);
    expect(matchesSearch(noHost, f({ include: ['hosting'] }))).toBe(false);
    expect(matchesSearch(unknown, f({ include: ['hosting'] }))).toBe(false);
    expect(matchesSearch(host, f({ exclude: ['hosting'] }))).toBe(false);
    expect(matchesSearch(noHost, f({ exclude: ['hosting'] }))).toBe(true);
    const both = toggleTrait(toggleTrait(EMPTY_FILTERS, 'hosting', 'include'), 'hosting', 'exclude');
    expect(both.include).toEqual([]);
    expect(both.exclude).toEqual(['hosting']);
  });

  it('lifestyle filter uses the selected chips, including the new ones', () => {
    const veg = { ...base(), lifestyle: ['vegetarian', 'lgbtq'] };
    expect(matchesSearch(veg, f({ lifestyle: ['vegetarian'] }))).toBe(true);
    expect(matchesSearch(veg, f({ lifestyle: ['vegan'] }))).toBe(false);
  });
});

describe('own practice vs roommate preference (independence and legacy coupling)', () => {
  it('smoking, pets and hosting: own practice and roommate preference are independent', () => {
    const smokerWhoWantsNoSmokers = withConditionState({ ...base(), filters: { ...neutralFilters, smokes: true } }, 'smoking', 'excluded');
    expect(smokerWhoWantsNoSmokers.filters.smokes).toBe(true);
    expect(conditionState(smokerWhoWantsNoSmokers, 'smoking')).toBe('excluded');
    const petOwnerWhoExcludesPets = withConditionState({ ...base(), filters: { ...neutralFilters, hasPet: true } }, 'pets', 'excluded');
    expect(petOwnerWhoExcludesPets.filters.hasPet).toBe(true);
    expect(conditionState(petOwnerWhoExcludesPets, 'pets')).toBe('excluded');
    const hostsButExcludes = withConditionState({ ...base(), hostsPartners: true }, 'hosting', 'excluded');
    expect(hostsButExcludes.hostsPartners).toBe(true);
    expect(conditionState(hostsButExcludes, 'hosting')).toBe('excluded');
    // and the other way round: changing the preference never touches the practice
    expect(withConditionState(smokerWhoWantsNoSmokers, 'smoking', 'neutral').filters.smokes).toBe(true);
  });

  it('LEGACY COUPLING (kosher, Shabbat): a required preference exists only together with the own practice', () => {
    // 1. choosing "required" also switches the person's own practice on
    const required = withConditionState(base(), 'kosher', 'required');
    expect(base().filters.keepsKosher).toBe(false);
    expect(required.filters.keepsKosher).toBe(true);
    // 2. a deal-breaker flag without the own practice is invisible in the UI (neutral) ...
    const orphan = { ...base(), filters: { ...neutralFilters, keepsShabbat: false, shabbatIsDealBreaker: true } };
    expect(conditionState(orphan, 'shabbat')).toBe('neutral');
    // ... and the matching engine ignores it too, so the two readings agree
    const other = { ...base(), filters: { ...neutralFilters, keepsShabbat: false } };
    expect(passesHardFilters(orphan.filters, other.filters).ok).toBe(true);
    // 3. "I keep it but accept others who do not" is representable (own practice on, deal-breaker off)
    const tolerant = { ...base(), filters: { ...neutralFilters, keepsKosher: true, kosherIsDealBreaker: false } };
    expect(conditionState(tolerant, 'kosher')).toBe('neutral');
    // 4. "I do not keep it but require a roommate who does" is NOT representable in an enforced way
    const wanted = withConditionState({ ...base(), filters: { ...neutralFilters, keepsKosher: false } }, 'kosher', 'required');
    expect(wanted.filters.keepsKosher).toBe(true); // the own practice had to change to make it enforceable
  });

  it('excluded kosher / Shabbat do not need or change the own practice (stored, not enforced)', () => {
    const p = withConditionState({ ...base(), filters: { ...neutralFilters, keepsKosher: true } }, 'kosher', 'excluded');
    expect(p.filters.keepsKosher).toBe(true);
    expect(p.conditionPrefs).toEqual({ kosher: 'excluded' });
    expect(isEnforced('kosher', 'excluded')).toBe(false);
  });
});
