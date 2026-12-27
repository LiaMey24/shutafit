import { HABIT_QUESTIONS, HOBBIES, MUSIC, SHOWS, SOCIAL_QUESTION, WEEKENDS } from '../data/questions';
import { habitLevel, habitTopic, optionLabels } from '../i18n/labels';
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

const scaleQuestions = [...HABIT_QUESTIONS, SOCIAL_QUESTION];

function valueOf(p: Profile, key: string): number | undefined {
  return key === 'socialBattery' ? p.personality.socialBattery : p.habits[key as keyof Profile['habits']];
}

/**
 * Transparent matching: lists what the two share and potential friction
 * between `me` and `other`, biggest gaps first.
 */
export function buildInsights(me: Profile, other: Profile, lang: Lang = 'he'): Insights {
  const shared: string[] = [];
  const gaps: Gap[] = [];

  const common = (a: string[], b: string[]) => a.filter((x) => b.includes(x));

  const hobbies = common(me.personality.hobbies, other.personality.hobbies);
  if (hobbies.length) shared.push(translate(lang, 'insights.hobbies', { list: optionLabels(lang, HOBBIES, hobbies) }));

  const shows = common(me.personality.shows, other.personality.shows);
  if (shows.includes('none')) shared.push(translate(lang, 'insights.noTv'));
  else if (shows.length && !shows.includes('any')) shared.push(translate(lang, 'insights.shows', { list: optionLabels(lang, SHOWS, shows) }));

  const music = common(me.personality.music, other.personality.music);
  if (music.length) shared.push(translate(lang, 'insights.music', { list: optionLabels(lang, MUSIC, music) }));

  const weekend = me.personality.weekend.filter((w) => other.personality.weekend.includes(w));
  if (weekend.length) shared.push(translate(lang, 'insights.weekend', { list: optionLabels(lang, WEEKENDS, weekend) }));

  for (const q of scaleQuestions) {
    const a = valueOf(me, q.key);
    const b = valueOf(other, q.key);
    if (!a || !b) continue; // not answered by one side (older profiles have no partner answer)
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
