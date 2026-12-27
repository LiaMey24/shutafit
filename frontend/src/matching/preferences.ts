import type { PreferenceLevel, PreferenceId, Profile } from '../types';
import { conditionState, withConditionState, type ConditionId } from './conditions';
import { passesHardFilters, type FilterResult } from './hardFilters';
import { livingScore } from './score';

/**
 * Step 3 of the questionnaire: how I feel about each of these in a shared flat, on four levels.
 * 1 not for me (never matched) · 2 prefer not (lowers the percentage) · 3 neutral · 4 suits me.
 */
export const PREFERENCE_IDS = ['smoking', 'pets', 'shabbat', 'hosting', 'kosher', 'vegetarianKitchen', 'veganKitchen'] as const;
/** Display order, from "works for me" to "not for me": right to left in Hebrew, left to right in English. */
export const PREFERENCE_LEVELS: readonly PreferenceLevel[] = [4, 3, 2, 1];
/** Points each "prefer not" clash takes off the match percentage. */
export const PREFER_NOT_PENALTY = 5;

const isCondition = (id: PreferenceId): id is ConditionId => id !== 'vegetarianKitchen' && id !== 'veganKitchen';

/** The level shown on the scale. The hard-filter fields win, so older answers appear where they belong. */
export function preferenceLevel(p: Profile, id: PreferenceId): PreferenceLevel {
  const stored = p.roommatePrefs?.[id];
  if (!isCondition(id)) return stored ?? 3;
  const state = conditionState(p, id);
  if (state === 'excluded') return 1;
  if (state === 'required') return 4;
  if (id === 'pets' && p.filters.petAttitude === 'preferNot') return 2;
  // A stored "not for me" that the filters no longer carry is out of date.
  return stored && stored !== 1 ? stored : 3;
}

/** Saves an answer and keeps the older deal-breaker fields in step with it. */
export function withPreference(p: Profile, id: PreferenceId, level: PreferenceLevel): Profile {
  let next = p;
  if (isCondition(id)) {
    const keepMandatory = level === 4 && isMandatory(p, id);
    next = withConditionState(p, id, level === 1 ? 'excluded' : keepMandatory ? 'required' : 'neutral');
    if (id === 'pets') next = { ...next, filters: { ...next.filters, petAttitude: level === 1 ? 'no' : level === 2 ? 'preferNot' : 'yes' } };
  }
  return { ...next, roommatePrefs: { ...next.roommatePrefs, [id]: level } };
}

/** Kosher and Shabbat can also be a must: the roommate has to keep it too. */
export function isMandatory(p: Profile, id: PreferenceId): boolean {
  return (id === 'kosher' || id === 'shabbat') && conditionState(p, id) === 'required';
}

export function withMandatory(p: Profile, id: 'kosher' | 'shabbat', mandatory: boolean): Profile {
  const next = withConditionState(p, id, mandatory ? 'required' : 'neutral');
  return { ...next, roommatePrefs: { ...next.roommatePrefs, [id]: 4 } };
}

/** Is this true of the person? Unknown counts as no. */
function does(p: Profile, id: PreferenceId): boolean {
  switch (id) {
    case 'smoking': return p.filters.smokes;
    case 'pets': return p.filters.hasPet;
    case 'shabbat': return p.filters.keepsShabbat;
    case 'kosher': return p.filters.keepsKosher;
    case 'hosting': return !!p.hostsPartners;
    case 'vegetarianKitchen': return !!p.lifestyle?.some((x) => x === 'vegetarian' || x === 'vegan');
    case 'veganKitchen': return !!p.lifestyle?.includes('vegan');
  }
}

/** Smoking and pets are already reported by passesHardFilters. */
const REASONS: Partial<Record<PreferenceId, string>> = {
  shabbat: 'שמירת שבת',
  kosher: 'כשרות',
  hosting: 'אירוח ללינה',
  vegetarianKitchen: 'מטבח צמחוני',
  veganKitchen: 'מטבח טבעוני',
};

/** The hard filters plus every "not for me" answer, checked in both directions. */
export function passesDealBreakers(a: Profile, b: Profile): FilterResult {
  const reasons = [...passesHardFilters(a.filters, b.filters).reasons];
  for (const id of PREFERENCE_IDS) {
    const reason = REASONS[id];
    if (reason && ((preferenceLevel(a, id) === 1 && does(b, id)) || (preferenceLevel(b, id) === 1 && does(a, id)))) reasons.push(reason);
  }
  return { ok: reasons.length === 0, reasons: [...new Set(reasons)] };
}

/** How many "prefer not" answers the two run into, in both directions. */
export function preferNotCount(a: Profile, b: Profile): number {
  return PREFERENCE_IDS.reduce(
    (n, id) => n + Number(preferenceLevel(a, id) === 2 && does(b, id)) + Number(preferenceLevel(b, id) === 2 && does(a, id)),
    0,
  );
}

/** The percentage shown everywhere: living-habit similarity, less the "prefer not" clashes. The same for both people. */
export function matchPercent(a: Profile, b: Profile): number {
  return Math.max(0, livingScore(a, b) - PREFER_NOT_PENALTY * preferNotCount(a, b));
}
