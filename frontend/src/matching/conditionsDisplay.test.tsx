import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ConditionSubsections, PracticeTags } from '../components/ConditionUI';
import { emptyProfile } from '../data/newProfile';
import { SEED_PROFILES } from '../data/seedProfiles';
import { cardConditions } from './cardData';
import { conditionState, CONDITION_IDS, tidyPets, toggleCondition, lifestyleOf, toggleLifestyleOf, withPetAttitude, withPractice } from './conditions';
import { passesHardFilters } from './hardFilters';
import type { Profile } from '../types';

const html = (el: JSX.Element) => renderToStaticMarkup(el);

describe('a new profile starts neutral, except that a smoker is excluded (the questionnaire default)', () => {
  const p = emptyProfile();
  it('has no other required or excluded condition', () => {
    for (const id of CONDITION_IDS) expect(conditionState(p, id)).toBe(id === 'smoking' ? 'excluded' : 'neutral');
    expect(cardConditions(p)).toEqual({ required: [], excluded: ['smoking'] });
    expect(p.conditionPrefs).toBeUndefined();
  });
  it('is otherwise not a deal-breaker for anyone', () => {
    expect(p.filters.okWithSmoker).toBe(false);
    expect(p.filters.okWithPet).toBe(true);
    expect(p.filters.kosherIsDealBreaker || p.filters.shabbatIsDealBreaker).toBe(false);
    const withAreas = { ...p.filters, areas: ['tlv'] };
    const withPet = { ...withAreas, hasPet: true };
    const r = passesHardFilters(withAreas, withPet);
    expect(r.ok).toBe(true);
    expect(r.reasons).toEqual([]);
  });
  it('has an explicit empty lifestyle, never derived from the habit answers', () => {
    const withHabits: Profile = { ...p, habits: { cleanliness: 4, presence: 5, guests: 5, noise: 1 } };
    expect(lifestyleOf(withHabits)).toEqual([]);
  });
});

describe('own practices and the pet attitude stay in step with the conditions', () => {
  it('the pet attitude sets the pets condition and the other way round', () => {
    const p = emptyProfile();
    const no = withPetAttitude(p, 'no');
    expect([no.filters.okWithPet, conditionState(no, 'pets')]).toEqual([false, 'excluded']);
    const prefer = withPetAttitude(no, 'preferNot');
    expect([prefer.filters.okWithPet, prefer.filters.petAttitude, conditionState(prefer, 'pets')]).toEqual([true, 'preferNot', 'neutral']);
    expect(toggleCondition(prefer, 'pets', 'excluded').filters).toMatchObject({ okWithPet: false, petAttitude: 'no' });
    const required = toggleCondition(prefer, 'pets', 'required');
    expect(required.filters).toMatchObject({ okWithPet: true, petAttitude: 'yes' });
    expect(conditionState(withPetAttitude(required, 'preferNot'), 'pets')).toBe('neutral');
  });
  it('a kosher or Shabbat deal-breaker ends when the person no longer keeps it', () => {
    const p = toggleCondition(emptyProfile(), 'kosher', 'required');
    expect(p.filters).toMatchObject({ keepsKosher: true, kosherIsDealBreaker: true });
    expect(withPractice(p, 'keepsKosher', false).filters).toMatchObject({ keepsKosher: false, kosherIsDealBreaker: false });
  });
  it('pet details are trimmed, and dropped without a pet', () => {
    const p = emptyProfile();
    const withPet = { ...p, filters: { ...p.filters, hasPet: true, petTypes: ['cat' as const], petDetails: ' חתולה ' } };
    expect(tidyPets(withPet).filters).toMatchObject({ petTypes: ['cat'], petDetails: 'חתולה' });
    expect(tidyPets(withPractice(withPet, 'hasPet', false)).filters).toMatchObject({ petTypes: [], petDetails: '' });
  });
});

describe('explicit selections are what gets displayed', () => {
  it('shows exactly the selected conditions, on the side selected', () => {
    let p = emptyProfile();
    p = toggleCondition(p, 'pets', 'required');
    p = toggleCondition(p, 'shabbat', 'excluded');
    expect(cardConditions(p)).toEqual({ required: ['pets'], excluded: ['smoking', 'shabbat'] });
    p = toggleCondition(p, 'pets', 'required'); // click again clears it
    expect(cardConditions(p).required).toEqual([]);
  });
  it('lifestyle shows only the chosen chips', () => {
    const p = toggleLifestyleOf(emptyProfile(), 'vegan');
    expect(lifestyleOf(p)).toEqual(['vegan']);
  });
  it('profiles saved before the lifestyle field existed keep their derived chips (legacy)', () => {
    const legacy: Profile = { ...emptyProfile(), lifestyle: undefined, habits: { cleanliness: 3, presence: 5, guests: 3, noise: 1 } };
    expect(lifestyleOf(legacy)).toEqual(['workFromHome']);
  });
});

describe('demo profiles cover every review scenario', () => {
  const kinds = SEED_PROFILES.map((p) => {
    const c = cardConditions(p);
    return c.required.length && c.excluded.length ? 'both' : c.required.length ? 'required' : c.excluded.length ? 'excluded' : 'neither';
  });
  it.each(['required', 'excluded', 'both', 'neither'])('has a profile with %s conditions', (k) => expect(kinds).toContain(k));
  it('every demo profile has an explicit lifestyle selection', () => {
    expect(SEED_PROFILES.every((p) => Array.isArray(p.lifestyle))).toBe(true);
  });
  it('has a profile without lifestyle chips', () => expect(SEED_PROFILES.some((p) => lifestyleOf(p).length === 0)).toBe(true));
});

describe('profile display of conditions', () => {
  it('renders separate Required and Not suitable subsections when both exist', () => {
    const out = html(<ConditionSubsections required={['pets']} excluded={['smoking']} />);
    expect(out).toContain('data-subsection="required"');
    expect(out).toContain('data-subsection="excluded"');
    expect(out.indexOf('required')).toBeLessThan(out.indexOf('excluded'));
  });
  it('hides an empty subsection', () => {
    expect(html(<ConditionSubsections required={['pets']} excluded={[]} />)).not.toContain('data-subsection="excluded"');
    expect(html(<ConditionSubsections required={[]} excluded={['smoking']} />)).not.toContain('data-subsection="required"');
  });
  it('renders nothing at all when there are no conditions (no empty-state text)', () => {
    expect(html(<ConditionSubsections required={[]} excluded={[]} />)).toBe('');
  });
  it('shows a vegan answer with the own practices', () => {
    expect(html(<PracticeTags profile={toggleLifestyleOf(emptyProfile(), 'vegan')} />)).toContain('טבעוני');
  });
});
