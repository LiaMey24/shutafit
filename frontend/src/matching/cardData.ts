import type { Profile } from '../types';
import { habitsScore } from './score';

/** Conditions shown on a profile card, taken from the profile's own deal-breaker settings. */
export type ConditionKey = 'noSmoking' | 'shabbat' | 'kosher' | 'pets';

export interface CardConditions {
  /** ✓ חובה: must be true for a roommate. */
  required: ConditionKey[];
  /** ✕ לא מתאים לי: not acceptable. */
  excluded: ConditionKey[];
}

/**
 * Maps the person's hard filters to the approved condition chips.
 * Only conditions they actually care about appear; the rest are irrelevant and are not shown.
 */
export function cardConditions(p: Profile): CardConditions {
  const f = p.filters;
  const required: ConditionKey[] = [];
  const excluded: ConditionKey[] = [];
  if (!f.okWithSmoker) required.push('noSmoking');
  if (f.keepsShabbat && f.shabbatIsDealBreaker) required.push('shabbat');
  if (f.keepsKosher && f.kosherIsDealBreaker) required.push('kosher');
  if (!f.okWithPet) excluded.push('pets');
  return { required, excluded };
}

export type TraitKey = 'workFromHome' | 'quiet' | 'earlyBird' | 'nightOwl' | 'hostsFriends';

/** Lifestyle traits (yellow ○ chips) derived from the 1–5 habit answers. Only clear leanings are shown. */
export function cardTraits(p: Profile): TraitKey[] {
  const h = p.habits;
  const out: TraitKey[] = [];
  if (h.presence >= 4) out.push('workFromHome');
  if (h.noise <= 2) out.push('quiet');
  if (h.sleep <= 2) out.push('earlyBird');
  if (h.sleep >= 4) out.push('nightOwl');
  if (h.guests >= 4) out.push('hostsFriends');
  return out;
}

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
 * - conditions: how many of smoking / pets / kosher / Shabbat practices are the same
 * - lifestyle: the habits block of the score
 * - moveIn: 100 for the same month, minus 20 per month apart (only when both gave a month)
 */
export function categoryScores(me: Profile, other: Profile): CategoryScore[] {
  const a = me.filters;
  const b = other.filters;
  const out: CategoryScore[] = [];

  const hi = Math.max(a.maxBudget, b.maxBudget);
  out.push({ key: 'budget', percent: hi > 0 ? Math.round((100 * Math.min(a.maxBudget, b.maxBudget)) / hi) : 100 });

  const shared = a.areas.filter((x) => b.areas.includes(x)).length;
  const shorter = Math.min(a.areas.length, b.areas.length);
  out.push({ key: 'area', percent: shorter > 0 ? Math.round((100 * shared) / shorter) : 0 });

  const practices: [boolean, boolean][] = [
    [a.smokes, b.smokes],
    [a.hasPet, b.hasPet],
    [a.keepsKosher, b.keepsKosher],
    [a.keepsShabbat, b.keepsShabbat],
  ];
  out.push({ key: 'conditions', percent: Math.round((100 * practices.filter(([x, y]) => x === y).length) / practices.length) });

  out.push({ key: 'lifestyle', percent: Math.round(100 * habitsScore(me.habits, other.habits)) });

  if (me.moveIn && other.moveIn) {
    out.push({ key: 'moveIn', percent: Math.max(0, 100 - 20 * monthGap(me.moveIn, other.moveIn)) });
  }
  return out;
}
