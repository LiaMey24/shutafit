import { areasOverlap, cityOf } from '../data/areas';
import { monthsFromNow } from '../data/moveIn';
import type { Gender, Profile } from '../types';
import { practices, lifestyleOf, type ConditionId, type LifestyleId } from './conditions';

type LifestyleKey = LifestyleId;
/** Conditions used by the Discover filters: the same five as in the profile (see conditions.ts). */
export type TraitKey = ConditionId;

/** Slider ranges. The top end of each slider means "no upper limit" (40+ / 5,500+). */
export const AGE_RANGE = { min: 18, max: 40, step: 1 } as const;
export const BUDGET_RANGE = { min: 1800, max: 5500, step: 100 } as const;

/**
 * Minimum compatibility (presentation filter on Discover only; it never changes a score and never bypasses
 * the hard filters). Adjustable 0–100 % in 5 % steps. The default is 0 (everyone who passes the hard filters is shown);
 * a 60 % default is a proposal the team has not decided on, see docs/michelle-review-scoring.md.
 */
export const MIN_SCORE = { min: 0, max: 100, step: 5, default: 0 } as const;

/** Move-in window in months from now; the top end means "no upper limit". */
export const MOVE_IN_RANGE = { min: 0, max: 11, step: 1 } as const;

export interface SearchFilters {
  text: string;
  moveIn: [number, number];
  age: [number, number];
  budget: [number, number];
  gender: 'all' | Gender;
  /** Must have the trait (green ✓). */
  include: TraitKey[];
  /** Must not have the trait (red ✕). */
  exclude: TraitKey[];
  includeAreas: string[];
  excludeAreas: string[];
  /** Lifestyle traits the roommate must have (yellow ○). Derived from habits, see cardTraits(). */
  lifestyle: LifestyleKey[];
  /** Spoken languages: shows people who speak at least one of them. */
  languages: string[];
  /** Minimum compatibility, in percent (Discover only). */
  minScore: number;
}

export const EMPTY_FILTERS: SearchFilters = {
  text: '',
  moveIn: [MOVE_IN_RANGE.min, MOVE_IN_RANGE.max],
  age: [AGE_RANGE.min, AGE_RANGE.max],
  budget: [BUDGET_RANGE.min, BUDGET_RANGE.max],
  gender: 'all',
  include: [],
  exclude: [],
  includeAreas: [],
  excludeAreas: [],
  lifestyle: [],
  languages: [],
  minScore: MIN_SCORE.default,
};

/** Independent sections of the filter sheet, each with its own reset. */
export type Section = 'age' | 'budget' | 'moveIn' | 'gender' | 'include' | 'exclude' | 'areas' | 'lifestyle' | 'languages' | 'minScore';

export function resetSection(f: SearchFilters, section: Section): SearchFilters {
  switch (section) {
    case 'age': return { ...f, age: EMPTY_FILTERS.age };
    case 'budget': return { ...f, budget: EMPTY_FILTERS.budget };
    case 'moveIn': return { ...f, moveIn: EMPTY_FILTERS.moveIn };
    case 'gender': return { ...f, gender: 'all' };
    case 'include': return { ...f, include: [] };
    case 'exclude': return { ...f, exclude: [] };
    case 'areas': return { ...f, includeAreas: [], excludeAreas: [] };
    case 'lifestyle': return { ...f, lifestyle: [] };
    case 'languages': return { ...f, languages: [] };
    case 'minScore': return { ...f, minScore: MIN_SCORE.default };
  }
}

export function isSectionActive(f: SearchFilters, section: Section): boolean {
  switch (section) {
    case 'age': return f.age[0] !== AGE_RANGE.min || f.age[1] !== AGE_RANGE.max;
    case 'budget': return f.budget[0] !== BUDGET_RANGE.min || f.budget[1] !== BUDGET_RANGE.max;
    case 'moveIn': return f.moveIn[0] !== MOVE_IN_RANGE.min || f.moveIn[1] !== MOVE_IN_RANGE.max;
    case 'gender': return f.gender !== 'all';
    case 'include': return f.include.length > 0;
    case 'exclude': return f.exclude.length > 0;
    case 'areas': return f.includeAreas.length + f.excludeAreas.length > 0;
    case 'lifestyle': return f.lifestyle.length > 0;
    case 'languages': return f.languages.length > 0;
    case 'minScore': return f.minScore !== MIN_SCORE.default;
  }
}

const SECTIONS: Section[] = ['age', 'budget', 'moveIn', 'gender', 'include', 'exclude', 'areas', 'lifestyle', 'languages'];

/** Where the filters are used: the minimum compatibility only exists on Discover (matches already are matches). */
export type FilterScope = 'discover' | 'matches';

/** Number of active sections (the text search is not counted). The minimum counts when it differs from the default. */
export function activeFilterCount(f: SearchFilters, scope: FilterScope = 'discover'): number {
  return SECTIONS.filter((s) => isSectionActive(f, s)).length + (scope === 'discover' && isSectionActive(f, 'minScore') ? 1 : 0);
}

export function isEmptyFilters(f: SearchFilters, scope: FilterScope = 'discover'): boolean {
  return !f.text.trim() && activeFilterCount(f, scope) === 0;
}

/** Presentation filter: keeps candidates whose (unchanged) compatibility is at least the chosen minimum. */
export function meetsMinScore(score: number, f: SearchFilters): boolean {
  return score >= f.minScore;
}

/**
 * The lowest minimum (a multiple of the slider step) that would reveal the best candidate hidden below
 * the current minimum, or null when nobody is hidden. Used by the "lower the minimum" button.
 */
export function lowerMinimumTarget(hiddenScores: number[], f: SearchFilters): number | null {
  const below = hiddenScores.filter((s) => s < f.minScore);
  if (below.length === 0) return null;
  const best = Math.max(...below);
  return Math.max(MIN_SCORE.min, Math.floor(best / MIN_SCORE.step) * MIN_SCORE.step);
}

/** Marks a trait as include or exclude; a trait is never in both lists. */
export function toggleTrait(f: SearchFilters, key: TraitKey, list: 'include' | 'exclude'): SearchFilters {
  const other = list === 'include' ? 'exclude' : 'include';
  const on = f[list].includes(key);
  return {
    ...f,
    [list]: on ? f[list].filter((k) => k !== key) : [...f[list], key],
    [other]: f[other].filter((k) => k !== key),
  };
}

/** Include / exclude a single area from a checkbox or an exclude button; an area is never in both lists. */
export function toggleArea(f: SearchFilters, id: string, list: 'include' | 'exclude'): SearchFilters {
  const key = list === 'include' ? 'includeAreas' : 'excludeAreas';
  const otherKey = list === 'include' ? 'excludeAreas' : 'includeAreas';
  const on = f[key].includes(id);
  return { ...f, [key]: on ? f[key].filter((a) => a !== id) : [...f[key], id], [otherKey]: f[otherKey].filter((a) => a !== id) };
}

/** Language chips are plain on/off toggles. */
export function toggleLanguageFilter(f: SearchFilters, id: string): SearchFilters {
  return { ...f, languages: f.languages.includes(id) ? f.languages.filter((k) => k !== id) : [...f.languages, id] };
}

/** Lifestyle chips are plain on/off toggles. */
export function toggleLifestyle(f: SearchFilters, key: LifestyleKey): SearchFilters {
  return { ...f, lifestyle: f.lifestyle.includes(key) ? f.lifestyle.filter((k) => k !== key) : [...f.lifestyle, key] };
}

/**
 * The move-in filter is stored as a window of months from now. The sheet offers three modes on top of it:
 * flexible = the whole range (no filter), soon = this month and next, month = one chosen month.
 */
export type MoveInMode = 'soon' | 'month' | 'flexible';

export function moveInMode(f: SearchFilters): MoveInMode {
  const [a, b] = f.moveIn;
  if (a === MOVE_IN_RANGE.min && b === MOVE_IN_RANGE.max) return 'flexible';
  if (a === 0 && b === 1) return 'soon';
  return 'month';
}

/** Switches mode. For "month" the current month offset is kept when it already is one, else next month. */
export function setMoveInMode(f: SearchFilters, mode: MoveInMode): SearchFilters {
  if (mode === 'flexible') return { ...f, moveIn: [MOVE_IN_RANGE.min, MOVE_IN_RANGE.max] };
  if (mode === 'soon') return { ...f, moveIn: [0, 1] };
  if (moveInMode(f) === 'month') return f;
  return { ...f, moveIn: [1, 1] };
}

export function setMoveInMonth(f: SearchFilters, offset: number): SearchFilters {
  return { ...f, moveIn: [offset, offset] };
}

/** Area chip cycle: off → include → exclude → off. */
export function cycleArea(f: SearchFilters, id: string): SearchFilters {
  if (f.includeAreas.includes(id))
    return { ...f, includeAreas: f.includeAreas.filter((a) => a !== id), excludeAreas: [...f.excludeAreas, id] };
  if (f.excludeAreas.includes(id)) return { ...f, excludeAreas: f.excludeAreas.filter((a) => a !== id) };
  return { ...f, includeAreas: [...f.includeAreas, id] };
}

export function matchesSearch(p: Profile, f: SearchFilters): boolean {
  const q = f.text.trim().toLowerCase();
  if (q && !`${p.name} ${p.occupation} ${p.bio}`.toLowerCase().includes(q)) return false;

  const [ageMin, ageMax] = f.age;
  if (p.age < ageMin) return false;
  if (ageMax < AGE_RANGE.max && p.age > ageMax) return false;

  const [bMin, bMax] = f.budget;
  if (p.filters.maxBudget < bMin) return false;
  if (bMax < BUDGET_RANGE.max && p.filters.maxBudget > bMax) return false;

  const [mMin, mMax] = f.moveIn;
  // Flexible people (no month) fit any month, so the filter only narrows those who named one.
  if (p.moveIn && (mMin !== MOVE_IN_RANGE.min || mMax !== MOVE_IN_RANGE.max)) {
    const m = monthsFromNow(p.moveIn);
    if (m < mMin || (mMax < MOVE_IN_RANGE.max && m > mMax)) return false;
  }

  if (f.gender !== 'all' && p.gender !== f.gender) return false;

  const areas = p.filters.areas;
  if (f.includeAreas.length && !f.includeAreas.some((a) => areas.some((x) => areasOverlap(a, x)))) return false;
  if (f.excludeAreas.some((a) => areas.some((x) => x === a || cityOf(x) === a))) return false;

  if (f.lifestyle.length) {
    const traits = lifestyleOf(p);
    if (f.lifestyle.some((k) => !traits.includes(k))) return false;
  }

  // Spoken languages: people who did not say which languages they speak are hidden while this filter is on.
  if (f.languages.length && !(p.languages ?? []).some((l) => f.languages.includes(l))) return false;

  // Required: the person must have/do it (unknown counts as no). Not for me: hide people known to have/do it.
  if (f.include.some((k) => practices(p, k) !== true)) return false;
  if (f.exclude.some((k) => practices(p, k) === true)) return false;
  return true;
}
