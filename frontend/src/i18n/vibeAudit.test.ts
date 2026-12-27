import { describe, expect, it } from 'vitest';
import { en } from './en';
import { he } from './he';

/**
 * Personality / "vibe" content (hobbies, music, shows, weekend style, shared interests) is not shown on profiles,
 * cards, Matches or Chat. It stays only where the questionnaire asks it (`onboarding`). This test fails if such
 * wording comes back into any other text group.
 */
const SCREEN_GROUPS = ['card', 'detail', 'match', 'matches', 'chat', 'chats', 'insights', 'insightsView', 'profile', 'discover'] as const;
const WORDS = {
  he: /תחביב|וייב|vibe|מוזיקה|בינג|סדרות|סופ״ש|אישיות|תחומי עניין/i,
  en: /hobb|vibe|music|binge|shows|series|weekend|personality|interests/i,
};

/** Hobbies are the only personality item shown: in My Profile (editable) and under the bio on the full profile. Not on cards. */
const ALLOWED = new Set(['card.hobbies', 'profile.hobbies', 'profile.hobbiesHint', 'profile.addHobbies']);

function strings(o: unknown, path = ''): [string, string][] {
  if (typeof o === 'string') return [[path, o]];
  if (typeof o !== 'object' || o === null) return [];
  return Object.entries(o).flatMap(([k, v]) => strings(v, path ? `${path}.${k}` : k));
}

describe('no personality / vibe wording outside the questionnaire', () => {
  for (const [lang, dict] of [['he', he], ['en', en]] as const) {
    it(`${lang}: screens and insights are free of it`, () => {
      const hits = SCREEN_GROUPS.flatMap((g) => strings((dict as Record<string, unknown>)[g], g)).filter(([key, v]) => !ALLOWED.has(key) && WORDS[lang].test(v));
      expect(hits).toEqual([]);
    });
  }
});
