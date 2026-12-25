import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ConditionSubsections, LifestyleTags } from '../components/ConditionUI';
import { emptyProfile } from '../data/newProfile';
import { SEED_PROFILES } from '../data/seedProfiles';
import { cardConditions, cardLifestyle } from './cardData';
import { conditionState, CONDITION_IDS, toggleCondition, toggleLifestyleOf } from './conditions';
import { passesHardFilters } from './hardFilters';
import type { Profile } from '../types';

const html = (el: JSX.Element) => renderToStaticMarkup(el);

describe('a new profile starts neutral', () => {
  const p = emptyProfile();
  it('has no required or excluded condition', () => {
    for (const id of CONDITION_IDS) expect(conditionState(p, id)).toBe('neutral');
    expect(cardConditions(p)).toEqual({ required: [], excluded: [] });
    expect(p.conditionPrefs).toBeUndefined();
  });
  it('is not a deal-breaker for anyone (matching sees no filter)', () => {
    expect(p.filters.okWithSmoker).toBe(true);
    expect(p.filters.okWithPet).toBe(true);
    expect(p.filters.kosherIsDealBreaker || p.filters.shabbatIsDealBreaker).toBe(false);
    const withAreas = { ...p.filters, areas: ['tlv'] };
    const smokerWithPet = { ...withAreas, smokes: true, hasPet: true };
    const r = passesHardFilters(withAreas, smokerWithPet);
    expect(r.ok).toBe(true);
    expect(r.reasons).toEqual([]);
  });
  it('has an explicit empty lifestyle, never derived from the habit answers', () => {
    const withHabits: Profile = { ...p, habits: { cleanliness: 4, sleep: 1, presence: 5, guests: 5, noise: 1 } };
    expect(cardLifestyle(withHabits)).toEqual([]);
  });
});

describe('explicit selections are what gets displayed', () => {
  it('shows exactly the selected conditions, on the side selected', () => {
    let p = emptyProfile();
    p = toggleCondition(p, 'pets', 'required');
    p = toggleCondition(p, 'hosting', 'excluded');
    p = toggleCondition(p, 'smoking', 'excluded');
    expect(cardConditions(p)).toEqual({ required: ['pets'], excluded: ['smoking', 'hosting'] });
    p = toggleCondition(p, 'pets', 'required'); // click again clears it
    expect(cardConditions(p).required).toEqual([]);
  });
  it('lifestyle shows only the chosen chips', () => {
    const p = toggleLifestyleOf(emptyProfile(), 'vegan');
    expect(cardLifestyle(p)).toEqual(['vegan']);
  });
  it('profiles saved before the lifestyle field existed keep their derived chips (legacy)', () => {
    const legacy: Profile = { ...emptyProfile(), lifestyle: undefined, habits: { cleanliness: 3, sleep: 1, presence: 5, guests: 3, noise: 1 } };
    expect(cardLifestyle(legacy)).toEqual(['workFromHome']);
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
  it('has a profile without lifestyle chips', () => expect(SEED_PROFILES.some((p) => cardLifestyle(p).length === 0)).toBe(true));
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
    expect(html(<LifestyleTags ids={[]} />)).not.toContain('<li');
  });
});
