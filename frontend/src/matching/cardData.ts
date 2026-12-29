import { areasOverlap } from '../data/areas';
import type { Profile } from '../types';
import { habitsScore, scaleValues } from './score';

import { conditionState, CONDITION_IDS, derivedTraits, practices, type ConditionId, type LifestyleId } from './conditions';

export const KITCHEN_IDS = ['vegetarianKitchen', 'veganKitchen'] as const;
export type ConditionKey = ConditionId | (typeof KITCHEN_IDS)[number];
export type TraitKey = LifestyleId;

export interface CardConditions {
  /** ✓ חובה: must be true for a roommate. */
  required: ConditionKey[];
  /** ✕ לא מתאים לי: not acceptable. */
  excluded: ConditionKey[];
}

/** The profile's roommate conditions in the approved two-section form (see conditions.ts). Neutral ones are not listed. */
export function cardConditions(p: Profile): CardConditions {
  return {
    required: CONDITION_IDS.filter((id) => conditionState(p, id) === 'required'),
    // The kitchen questions of sign-up step 3 have no "required" state; "not for me" is a deal-breaker like the others.
    excluded: [...CONDITION_IDS.filter((id) => conditionState(p, id) === 'excluded'), ...KITCHEN_IDS.filter((id) => p.roommatePrefs?.[id] === 1)],
  };
}

/** Habit-derived lifestyle traits (the fallback when no lifestyle chips were selected). */
export const cardTraits = derivedTraits;


export type CategoryKey = 'budget' | 'area' | 'conditions' | 'lifestyle' | 'moveIn';

export interface CategoryScore {
  key: CategoryKey;
  /** 0–100. */
  percent: number;
}

/** Months between two "YYYY-MM" keys (absolute). */
function monthGap(a: string, b: string): number {
  const [ya, ma] = a.split('-').map(Number);
  const [yb, mb] = b.split('-').map(Number);
  return Math.abs((ya - yb) * 12 + (ma - mb));
}

/**
 * Per-category compatibility for the "match details" tab. This only explains the result;
 * the overall score still comes from matchScore() in score.ts.
 * - budget: lower max budget as a share of the higher one
 * - area: shared areas relative to the shorter list
 * - conditions: how many of smoking / pets / Shabbat / kosher / vegetarian / vegan practices are the same
 * - lifestyle: the habits block of the score
 * - moveIn: 100 for the same month, minus 20 per month apart (only when both gave a month)
 */
export function categoryScores(me: Profile, other: Profile): CategoryScore[] {
  const a = me.filters;
  const b = other.filters;
  const out: CategoryScore[] = [];

  const hi = Math.max(a.maxBudget, b.maxBudget);
  out.push({ key: 'budget', percent: hi > 0 ? Math.round((100 * Math.min(a.maxBudget, b.maxBudget)) / hi) : 100 });

  // The same rule as the hard filter: a whole city overlaps each of its neighborhoods.
  const [short, long] = a.areas.length <= b.areas.length ? [a.areas, b.areas] : [b.areas, a.areas];
  const shared = short.filter((x) => long.some((y) => areasOverlap(x, y))).length;
  out.push({ key: 'area', percent: short.length > 0 ? Math.round((100 * shared) / short.length) : 0 });

  const eats = (p: Profile, ...diets: LifestyleId[]) => !!p.lifestyle?.some((x) => diets.includes(x as LifestyleId));
  const same = [
    ...CONDITION_IDS.map((id) => practices(me, id) === practices(other, id)),
    eats(me, 'vegetarian', 'vegan') === eats(other, 'vegetarian', 'vegan'),
    eats(me, 'vegan') === eats(other, 'vegan'),
  ];
  out.push({ key: 'conditions', percent: Math.round((100 * same.filter(Boolean).length) / same.length) });

  out.push({ key: 'lifestyle', percent: Math.round(100 * habitsScore(scaleValues(me), scaleValues(other))) });

  if (me.moveIn && other.moveIn) {
    out.push({ key: 'moveIn', percent: Math.max(0, 100 - 20 * monthGap(me.moveIn, other.moveIn)) });
  }
  return out;
}
