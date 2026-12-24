import type { Profile } from '../types';

/**
 * The five conditions of the approved design. Each has three states about the *roommate*:
 * required (✓ חובה), excluded (✕ לא מתאים לי) or neutral (not set).
 */
export const CONDITION_IDS = ['smoking', 'pets', 'shabbat', 'kosher', 'hosting'] as const;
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
  return p.conditionPrefs?.[id] ?? 'neutral';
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
  if (id === 'pets') f.okWithPet = state !== 'excluded';
  if (id === 'kosher') {
    f.kosherIsDealBreaker = state === 'required';
    if (state === 'required') f.keepsKosher = true;
  }
  if (id === 'shabbat') {
    f.shabbatIsDealBreaker = state === 'required';
    if (state === 'required') f.keepsShabbat = true;
  }
  const legacy = (id === 'smoking' || id === 'pets') ? state === 'excluded' : (id === 'kosher' || id === 'shabbat') && state === 'required';
  if (state !== 'neutral' && !legacy) prefs[id] = state;
  const next: Profile = { ...p, filters: f };
  if (Object.keys(prefs).length) next.conditionPrefs = prefs;
  else delete next.conditionPrefs;
  return next;
}

/** Toggle from a chip: clicking the active state clears it, otherwise switches to it (and leaves the other side). */
export function toggleCondition(p: Profile, id: ConditionId, side: 'required' | 'excluded'): Profile {
  return withConditionState(p, id, conditionState(p, id) === side ? 'neutral' : side);
}

/** Does this profile have / do the condition? Used by the Discover filters. `undefined` = not known. */
export function practices(p: Profile, id: ConditionId): boolean | undefined {
  switch (id) {
    case 'smoking': return p.filters.smokes;
    case 'pets': return p.filters.hasPet;
    case 'shabbat': return p.filters.keepsShabbat;
    case 'kosher': return p.filters.keepsKosher;
    case 'hosting': return p.hostsPartners;
  }
}

/** Lifestyle traits derived from the 1–5 habit answers. Only clear leanings are shown. */
export function derivedTraits(p: Profile): LifestyleId[] {
  const h = p.habits;
  const out: LifestyleId[] = [];
  if (h.presence >= 4) out.push('workFromHome');
  if (h.noise <= 2) out.push('quiet');
  if (h.sleep <= 2) out.push('earlyBird');
  if (h.sleep >= 4) out.push('nightOwl');
  if (h.guests >= 4) out.push('hostsFriends');
  return out;
}

/** Lifestyle chips (yellow ○). The first five can also be derived from the habit answers. */
export const LIFESTYLE_IDS = ['workFromHome', 'quiet', 'earlyBird', 'nightOwl', 'hostsFriends', 'lgbtq', 'vegetarian', 'vegan'] as const;
export type LifestyleId = (typeof LIFESTYLE_IDS)[number];

/**
 * The person's lifestyle chips: what they selected, or (for profiles saved before this field existed,
 * and the demo profiles) the traits derived from their habit answers.
 */
export function lifestyleOf(p: Profile): LifestyleId[] {
  const own = p.lifestyle?.filter((x): x is LifestyleId => (LIFESTYLE_IDS as readonly string[]).includes(x));
  return own ?? derivedTraits(p);
}

/** Toggles a lifestyle chip, starting from the derived traits when nothing was chosen yet. Keeps canonical order. */
export function toggleLifestyleOf(p: Profile, id: LifestyleId): Profile {
  const cur = lifestyleOf(p);
  const next = cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id];
  return { ...p, lifestyle: LIFESTYLE_IDS.filter((x) => next.includes(x)) };
}
