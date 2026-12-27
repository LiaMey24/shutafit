import { HABIT_QUESTIONS } from '../data/questions';
import type { HabitKey, Profile } from '../types';
import { passesHardFilters } from './hardFilters';
import { buildInsights } from './insights';
import { matchScore } from './score';
import type { Lang } from '../i18n';
import { habitLevel, habitTopic, reasonLabels } from '../i18n/labels';

/** Invited members included. Mirrored by the group_members_cap trigger in the database. */
export const MAX_GROUP_SIZE = 5;

export interface Pair {
  a: Profile;
  b: Profile;
  score: number;
  /** Topics with a friction-level gap. */
  gapTopics: string[];
  /** Deal-breakers that clash between the two, as text ('' when there are none). */
  clashes: string;
}

export interface GroupCompatibility {
  /** Average of all pairwise scores, or null with fewer than two members. */
  score: number | null;
  /** Worst pair first. */
  pairs: Pair[];
  /** The "house profile": the members' average on each habit, rounded to the 1–5 scale. */
  house: { key: HabitKey; topic: string; level: string }[];
}

export function groupCompatibility(members: Profile[], lang: Lang = 'he'): GroupCompatibility {
  const pairs: Pair[] = members.flatMap((a, i) =>
    members.slice(i + 1).map((b) => ({
      a,
      b,
      score: matchScore(a, b).total,
      gapTopics: buildInsights(a, b, lang).gaps.map((g) => g.topic),
      clashes: reasonLabels(lang, passesHardFilters(a.filters, b.filters).reasons),
    })),
  );
  pairs.sort((x, y) => x.score - y.score);
  const score = pairs.length ? Math.round(pairs.reduce((sum, p) => sum + p.score, 0) / pairs.length) : null;
  const house = members.length
    ? HABIT_QUESTIONS.flatMap((q) => {
        // Only members who answered count (older profiles have no partner answer).
        const answers = members.map((m) => m.habits[q.key]).filter((v): v is number => !!v);
        if (!answers.length) return [];
        const avg = Math.round(answers.reduce((sum, v) => sum + v, 0) / answers.length);
        return { key: q.key as HabitKey, topic: habitTopic(lang, q.key), level: habitLevel(lang, q.key, avg) };
      })
    : [];
  return { score, pairs, house };
}
