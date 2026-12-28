import type { Personality, Profile, ScaleKey } from '../types';

/** Relative weights inside the living-habits block (habitsScore divides by the total). */
export const HABIT_WEIGHTS: Record<ScaleKey, number> = {
  cleanliness: 0.25,
  noise: 0.2,
  presence: 0.15,
  guests: 0.1,
  partner: 0.1,
  socialBattery: 0.1,
};

/** The answers the habits block compares: the living habits and social energy (0 or missing = not answered). */
export type ScaleValues = Partial<Record<ScaleKey, number>>;
export const scaleValues = (p: Profile): ScaleValues => ({ ...p.habits, socialBattery: p.personality.socialBattery });

/** Weights inside the personality block (sum = 1). */
export const PERSONALITY_WEIGHTS = {
  hobbies: 0.3,
  socialBattery: 0.25,
  shows: 0.15,
  music: 0.15,
  weekend: 0.15,
};

/** Share of the final score that comes from habits; the rest is personality. */
export const HABITS_SHARE = 0.6;

/** Similarity of two 1–5 answers: 1 when equal, 0 when at opposite ends. */
export function scaleSimilarity(a: number, b: number): number {
  return 1 - Math.abs(a - b) / 4;
}

/** Overlap of two tag lists. Neutral (0.5) when either side picked nothing. */
export function jaccard(a: string[], b: string[]): number {
  if (a.length === 0 || b.length === 0) return 0.5;
  const sa = new Set(a);
  const inter = b.filter((x) => sa.has(x)).length;
  const union = new Set([...a, ...b]).size;
  return inter / union;
}

/** "Don't care" is neutral, like picking nothing. */
export function showsSimilarity(a: string[], b: string[]): number {
  return a.includes('any') || b.includes('any') ? 0.5 : jaccard(a, b);
}

/** Weighted similarity of the habits both people answered (older profiles miss some). */
export function habitsScore(a: ScaleValues, b: ScaleValues): number {
  let sum = 0;
  let weights = 0;
  for (const k of Object.keys(HABIT_WEIGHTS) as ScaleKey[]) {
    const x = a[k];
    const y = b[k];
    if (!x || !y) continue;
    sum += HABIT_WEIGHTS[k] * scaleSimilarity(x, y);
    weights += HABIT_WEIGHTS[k];
  }
  return weights ? sum / weights : 0.5;
}

export function personalityScore(a: Personality, b: Personality): number {
  const w = PERSONALITY_WEIGHTS;
  return (
    w.hobbies * jaccard(a.hobbies, b.hobbies) +
    // Optional answer: unanswered (0) is neutral, like an empty tag list, never a negative similarity.
    w.socialBattery * (a.socialBattery > 0 && b.socialBattery > 0 ? scaleSimilarity(a.socialBattery, b.socialBattery) : 0.5) +
    w.shows * showsSimilarity(a.shows, b.shows) +
    w.music * jaccard(a.music, b.music) +
    w.weekend * jaccard(a.weekend, b.weekend)
  );
}

export interface ScoreBreakdown {
  total: number;
  habits: number;
  personality: number;
}

/** Layers 2 + 3: holistic match score, 0–100. */
export function matchScore(a: Profile, b: Profile): ScoreBreakdown {
  const h = habitsScore(scaleValues(a), scaleValues(b));
  const p = personalityScore(a.personality, b.personality);
  return {
    total: Math.round(100 * (HABITS_SHARE * h + (1 - HABITS_SHARE) * p)),
    habits: Math.round(100 * h),
    personality: Math.round(100 * p),
  };
}

/**
 * LIVING compatibility, 0–100: the living habits only. This is the one score shown on Discover, Matches, Chat and the
 * match screen, the one that orders the Discover deck and the one the minimum-compatibility filter (default 60 %) compares
 * with. Hobbies and personality answers never change it, and it never decides who appears (that is the hard filters).
 */
export function livingScore(a: Profile, b: Profile): number {
  return Math.round(100 * habitsScore(scaleValues(a), scaleValues(b)));
}

/**
 * The separate Personality compatibility percentage is HIDDEN until the team (Michelle) agrees on the minimum amount of
 * comparable answers. The rule is implemented and tested, only the display is switched off.
 */
export const SHOW_PERSONALITY_SCORE = false;
/** Proposed minimum: the comparable questions must carry at least half of the personality weight. To be agreed. */
export const MIN_COMPARABLE_WEIGHT = 0.5;

export interface PersonalityCompat {
  /** 0–100, or null when there are not enough comparable answers (never a guess). */
  percent: number | null;
  /** How many of the five questions both people answered, and the share of the weight they carry. */
  answered: number;
  weight: number;
}

/**
 * Personality compatibility from explicit answers only. A question counts when BOTH people answered it (an empty list, an
 * unset scale and a "don't care" TV answer are not answers); the percentage is the weighted average over those questions
 * alone, and is null below MIN_COMPARABLE_WEIGHT. Skipped questions are never filled with a neutral value here.
 */
export function personalityCompat(a: Personality, b: Personality): PersonalityCompat {
  const w = PERSONALITY_WEIGHTS;
  const parts: [number, number][] = [];
  if (a.socialBattery > 0 && b.socialBattery > 0) parts.push([w.socialBattery, scaleSimilarity(a.socialBattery, b.socialBattery)]);
  if (a.weekend.length && b.weekend.length) parts.push([w.weekend, jaccard(a.weekend, b.weekend)]);
  if (a.hobbies.length && b.hobbies.length) parts.push([w.hobbies, jaccard(a.hobbies, b.hobbies)]);
  const answeredShows = (x: string[]) => x.length > 0 && !x.includes('any');
  if (answeredShows(a.shows) && answeredShows(b.shows)) parts.push([w.shows, jaccard(a.shows, b.shows)]);
  if (a.music.length && b.music.length) parts.push([w.music, jaccard(a.music, b.music)]);
  const weight = parts.reduce((sum, [x]) => sum + x, 0);
  const percent = weight >= MIN_COMPARABLE_WEIGHT - 1e-9 ? Math.round((100 * parts.reduce((sum, [x, sim]) => sum + x * sim, 0)) / weight) : null;
  return { percent, answered: parts.length, weight: Math.round(weight * 100) / 100 };
}
