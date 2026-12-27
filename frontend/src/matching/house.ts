import { HABIT_QUESTIONS } from '../data/questions';
import type { HabitKey, Habits, Profile } from '../types';
import { passesHardFilters } from './hardFilters';
import { HABITS_SHARE, habitsScore, personalityScore } from './score';

/** An existing household that is looking for one more roommate. */
export interface House {
  id: string;
  area: string;
  /** Monthly rent of the free room, per person. */
  rent: number;
  about: string;
  memberIds: string[];
}

/** The "house profile": the members' average on each habit (not rounded). */
export function houseHabits(members: Profile[]): Habits {
  return Object.fromEntries(
    HABIT_QUESTIONS.map((q) => {
      const k = q.key as HabitKey;
      return [k, members.reduce((sum, m) => sum + m.habits[k], 0) / members.length];
    }),
  ) as unknown as Habits;
}

/** One score for a candidate against the house: habits against the average, personality against each member. */
export function houseScore(candidate: Profile, members: Profile[]): number {
  const habits = habitsScore(candidate.habits, houseHabits(members));
  const personality = members.reduce((sum, m) => sum + personalityScore(candidate.personality, m.personality), 0) / members.length;
  return Math.round(100 * (HABITS_SHARE * habits + (1 - HABITS_SHARE) * personality));
}

/**
 * Deal-breakers between a candidate and a house, checked against every member in both directions. The room's own area and
 * rent replace the members' search areas and budgets: they already live there.
 */
export function houseClashes(candidate: Profile, house: House, members: Profile[]): string[] {
  const f = candidate.filters;
  const reasons: string[] = [];
  if (house.rent > f.maxBudget) reasons.push('תקציב');
  if (!f.areas.includes(house.area)) reasons.push('אזור');
  for (const m of members) {
    reasons.push(...passesHardFilters(f, { ...m.filters, areas: f.areas, maxBudget: f.maxBudget }).reasons);
  }
  return [...new Set(reasons)];
}
