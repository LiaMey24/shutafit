import type { PetAttitude, Profile } from '../types';

/**
 * The roommate conditions (partner hosting is not one: it is only a step 4 scenario that affects the score). Each has three states about the *roommate*:
 * required (✓ חובה), excluded (✕ לא מתאים לי) or neutral (not set).
 */
export const CONDITION_IDS = ['smoking', 'pets', 'shabbat', 'kosher'] as const;
export type ConditionId = (typeof CONDITION_IDS)[number];
export type ConditionState = 'required' | 'excluded' | 'neutral';
/** Stored shape of the preferences that the older fields cannot express. */
export type ConditionPrefs = Partial<Record<ConditionId, 'required' | 'excluded'>>;

/**
 * State of one condition for a profile.
 * The legacy hard-filter fields stay the source of truth for what the matching engine already enforces
 * (smokers / pets excluded, kosher / Shabbat required). Everything else lives in `Profile.conditionPrefs`
 * and is NOT enforced by the matching engine (see docs/integration-gaps.md).
 */
export function conditionState(p: Profile, id: ConditionId): ConditionState {
  const f = p.filters;
  if (id === 'smoking' && !f.okWithSmoker) return 'excluded';
  if (id === 'pets' && !f.okWithPet) return 'excluded';
  if (id === 'kosher' && f.keepsKosher && f.kosherIsDealBreaker) return 'required';
  if (id === 'shabbat' && f.keepsShabbat && f.shabbatIsDealBreaker) return 'required';
  // "Not for me" on the step 3 scale. Smoking and pets are carried by the filter fields above.
  if (id !== 'smoking' && id !== 'pets' && p.roommatePrefs?.[id] === 1) return 'excluded';
  // Older builds could also store "required" smoking / pets (and they are still in people's browsers). Nothing asks for
  // that or enforces it any more, so it is ignored: only kosher and Shabbat can be a must, through the fields above.
  return p.conditionPrefs?.[id] === 'excluded' ? 'excluded' : 'neutral';
}

/** True when the matching engine (hardFilters.ts) enforces this state today. */
export function isEnforced(id: ConditionId, state: ConditionState): boolean {
  if (state === 'neutral') return true;
  return (id === 'smoking' && state === 'excluded') || (id === 'pets' && state === 'excluded') || ((id === 'kosher' || id === 'shabbat') && state === 'required');
}

/**
 * Sets one condition to a state and clears the other side, so a condition is never in both sections.
 * Existing answers are never deleted: the person's own practices (smokes, hasPet, keepsKosher,
 * keepsShabbat) are only touched when "required kosher / Shabbat" needs them (that is how the matching
 * engine reads a deal-breaker: "I keep it, and a roommate who does not is a deal-breaker").
 */
export function withConditionState(p: Profile, id: ConditionId, state: ConditionState): Profile {
  const f = { ...p.filters };
  const prefs: ConditionPrefs = { ...p.conditionPrefs };
  delete prefs[id];
  if (id === 'smoking') f.okWithSmoker = state !== 'excluded';
  if (id === 'pets') {
    f.okWithPet = state !== 'excluded';
    // The three-state pet answer must agree with okWithPet; "prefer not" stays when the condition is only cleared.
    if (state === 'excluded') f.petAttitude = 'no';
    else if (state === 'required' || f.petAttitude === 'no') f.petAttitude = 'yes';
  }
  if (id === 'kosher') {
    f.kosherIsDealBreaker = state === 'required';
    if (state === 'required') f.keepsKosher = true;
  }
  if (id === 'shabbat') {
    f.shabbatIsDealBreaker = state === 'required';
    if (state === 'required') f.keepsShabbat = true;
  }
  const legacy = (id === 'smoking' || id === 'pets') ? state === 'excluded' : (id === 'kosher' || id === 'shabbat') && state === 'required';
  if (state === 'excluded' && !legacy) prefs[id] = state;
  const next: Profile = { ...p, filters: f };
  if (Object.keys(prefs).length) next.conditionPrefs = prefs;
  else delete next.conditionPrefs;
  return next;
}

/** Toggle from a chip: clicking the active state clears it, otherwise switches to it (and leaves the other side). */
export function toggleCondition(p: Profile, id: ConditionId, side: 'required' | 'excluded'): Profile {
  return withConditionState(p, id, conditionState(p, id) === side ? 'neutral' : side);
}

/** Sets the three-state "willing to live with a pet" answer and keeps the pets condition in step with it. */
export function withPetAttitude(p: Profile, attitude: PetAttitude): Profile {
  const next = withConditionState(p, 'pets', attitude === 'no' ? 'excluded' : 'neutral');
  return { ...next, filters: { ...next.filters, petAttitude: attitude } };
}

/** Changes an own practice. A kosher / Shabbat deal-breaker needs the own practice, so it ends with it. */
export function withPractice(p: Profile, id: 'smokes' | 'hasPet' | 'keepsKosher' | 'keepsShabbat', value: boolean): Profile {
  const f = { ...p.filters, [id]: value };
  if (id === 'keepsKosher' && !value) f.kosherIsDealBreaker = false;
  if (id === 'keepsShabbat' && !value) f.shabbatIsDealBreaker = false;
  return { ...p, filters: f };
}

/** Pet kinds and details are kept only for someone who has a pet. */
export function tidyPets(p: Profile): Profile {
  const { hasPet, petTypes, petDetails } = p.filters;
  return { ...p, filters: { ...p.filters, petTypes: hasPet ? (petTypes ?? []) : [], petDetails: hasPet ? (petDetails?.trim() ?? '') : '' } };
}

/** Does this profile have / do the condition? Used by the Discover filters. `undefined` = not known. */
export function practices(p: Profile, id: ConditionId): boolean | undefined {
  switch (id) {
    case 'smoking': return p.filters.smokes;
    case 'pets': return p.filters.hasPet;
    case 'shabbat': return p.filters.keepsShabbat;
    case 'kosher': return p.filters.keepsKosher;
  }
}

/**
 * Lifestyle tags shown in the picker and on profiles (yellow ○): descriptive tags that the living-habit scales cannot express.
 * Order is the display order.
 */
export const LIFESTYLE_IDS = ['workFromHome', 'vegetarian', 'vegan', 'lgbtq'] as const;
export type LifestyleId = (typeof LIFESTYLE_IDS)[number];

/**
 * Tags that used to be offered but duplicate a living habit (sleep, noise, guests). They are no longer shown or offered,
 * but whatever is already stored is kept untouched (no cleanup), see `toggleLifestyleOf`.
 */
export const RETIRED_LIFESTYLE_IDS = ['quiet', 'earlyBird', 'nightOwl', 'hostsFriends'] as const;

/** Lifestyle traits derived from the habit answers, for profiles saved before the field existed. Only "works from home" remains. */
export function derivedTraits(p: Profile): LifestyleId[] {
  return p.habits.presence >= 4 ? ['workFromHome'] : [];
}

/**
 * The visible lifestyle tags: what the person selected (retired tags in stored data are ignored for display), or, for
 * profiles saved before this field existed, the trait derived from their habit answers.
 */
export function lifestyleOf(p: Profile): LifestyleId[] {
  const own = p.lifestyle?.filter((x): x is LifestyleId => (LIFESTYLE_IDS as readonly string[]).includes(x));
  return p.lifestyle ? (own ?? []) : derivedTraits(p);
}

/**
 * Toggles a lifestyle tag, starting from the derived trait when nothing was chosen yet. Keeps canonical order, and keeps any
 * retired tags that were already stored (non-destructive).
 */
export function toggleLifestyleOf(p: Profile, id: LifestyleId): Profile {
  const cur = lifestyleOf(p);
  const next = cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id];
  const retired = (p.lifestyle ?? []).filter((x) => (RETIRED_LIFESTYLE_IDS as readonly string[]).includes(x));
  return { ...p, lifestyle: [...LIFESTYLE_IDS.filter((x) => next.includes(x)), ...retired] };
}
