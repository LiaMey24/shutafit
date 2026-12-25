import { HABIT_QUESTIONS } from '../data/questions';
import { habitLevel, habitTopic } from '../i18n/labels';
import { translate, type Lang } from '../i18n';
import type { Profile } from '../types';

/** A habit gap of this many scale points or more is shown as a friction point. */
export const GAP_THRESHOLD = 2;

export interface Gap {
  topic: string;
  mine: string;
  theirs: string;
  /** Distance on the 1–5 scale (2–4). */
  size: number;
}

export interface Insights {
  shared: string[];
  gaps: Gap[];
}

// Housing habits only: social energy is a personality question (still asked, stored and scored), so it is not compared here.
const scaleQuestions = HABIT_QUESTIONS;

function valueOf(p: Profile, key: string): number {
  return p.habits[key as keyof Profile['habits']];
}

/**
 * Transparent matching: lists habits the two share and potential friction
 * between `me` and `other`, biggest gaps first. Habits only (no interests / vibe).
 */
export function buildInsights(me: Profile, other: Profile, lang: Lang = 'he'): Insights {
  const shared: string[] = [];
  const gaps: Gap[] = [];

  // Presentation only: interests (hobbies, shows, music) and the weekend style are not shown as shared items anywhere.
  // They stay in the questionnaire and in the score; only living habits are compared here.
  for (const q of scaleQuestions) {
    const a = valueOf(me, q.key);
    const b = valueOf(other, q.key);
    const size = Math.abs(a - b);
    if (size === 0) {
      shared.push(translate(lang, 'insights.both', { topic: habitTopic(lang, q.key), level: habitLevel(lang, q.key, a) }));
    } else if (size >= GAP_THRESHOLD) {
      gaps.push({ topic: habitTopic(lang, q.key), mine: habitLevel(lang, q.key, a), theirs: habitLevel(lang, q.key, b), size });
    }
  }

  gaps.sort((x, y) => y.size - x.size);
  return { shared, gaps };
}
