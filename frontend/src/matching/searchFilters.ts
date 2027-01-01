import { monthsFromNow } from '../data/moveIn';
import type { Gender, Profile } from '../types';

/** Slider ranges. The top end of each slider means "no upper limit" (40+ / 5,500+). */
export const AGE_RANGE = { min: 18, max: 40, step: 1 } as const;
export const BUDGET_RANGE = { min: 1800, max: 5500, step: 100 } as const;

/** Move-in window in months from now; the top end means "no upper limit". */
export const MOVE_IN_RANGE = { min: 0, max: 11, step: 1 } as const;

export interface SearchFilters {
  text: string;
  moveIn: [number, number];
  age: [number, number];
  budget: [number, number];
  gender: 'all' | Gender;
  /** Spoken languages: shows people who speak at least one of them. */
  languages: string[];
}

export const EMPTY_FILTERS: SearchFilters = {
  text: '',
  moveIn: [MOVE_IN_RANGE.min, MOVE_IN_RANGE.max],
  age: [AGE_RANGE.min, AGE_RANGE.max],
  budget: [BUDGET_RANGE.min, BUDGET_RANGE.max],
  gender: 'all',
  languages: [],
};

/** Independent sections of the filter sheet, each with its own reset. */
export type Section = 'age' | 'budget' | 'moveIn' | 'gender' | 'languages';

export function resetSection(f: SearchFilters, section: Section): SearchFilters {
  switch (section) {
    case 'age': return { ...f, age: EMPTY_FILTERS.age };
    case 'budget': return { ...f, budget: EMPTY_FILTERS.budget };
    case 'moveIn': return { ...f, moveIn: EMPTY_FILTERS.moveIn };
    case 'gender': return { ...f, gender: 'all' };
    case 'languages': return { ...f, languages: [] };
  }
}

export function isSectionActive(f: SearchFilters, section: Section): boolean {
  switch (section) {
    case 'age': return f.age[0] !== AGE_RANGE.min || f.age[1] !== AGE_RANGE.max;
    case 'budget': return f.budget[0] !== BUDGET_RANGE.min || f.budget[1] !== BUDGET_RANGE.max;
    case 'moveIn': return f.moveIn[0] !== MOVE_IN_RANGE.min || f.moveIn[1] !== MOVE_IN_RANGE.max;
    case 'gender': return f.gender !== 'all';
    case 'languages': return f.languages.length > 0;
  }
}

const SECTIONS: Section[] = ['age', 'budget', 'moveIn', 'gender', 'languages'];

/** Number of active sections (the text search is not counted). */
export function activeFilterCount(f: SearchFilters): number {
  return SECTIONS.filter((s) => isSectionActive(f, s)).length;
}

export function isEmptyFilters(f: SearchFilters): boolean {
  return !f.text.trim() && activeFilterCount(f) === 0;
}

/** Language chips are plain on/off toggles. */
export function toggleLanguageFilter(f: SearchFilters, id: string): SearchFilters {
  return { ...f, languages: f.languages.includes(id) ? f.languages.filter((k) => k !== id) : [...f.languages, id] };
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
  if (mMin !== MOVE_IN_RANGE.min || mMax !== MOVE_IN_RANGE.max) {
    if (!p.moveIn) return false;
    const m = monthsFromNow(p.moveIn);
    if (m < mMin || (mMax < MOVE_IN_RANGE.max && m > mMax)) return false;
  }

  if (f.gender !== 'all' && p.gender !== f.gender) return false;

  // Spoken languages: people who did not say which languages they speak are hidden while this filter is on.
  if (f.languages.length && !(p.languages ?? []).some((l) => f.languages.includes(l))) return false;

  return true;
}
