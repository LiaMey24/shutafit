import { BadRequest } from './http.js';

/**
 * Hobby ids a profile may store: the 18 choices of the picker plus earlier choices that people may still have saved
 * (kept, never silently dropped). Mirrors HOBBIES / LEGACY_HOBBIES in frontend/src/data/questions.ts (a test checks they match).
 */
export const HOBBY_IDS = [
  'pilates', 'yoga', 'sports', 'dancing', 'photography', 'cooking', 'baking', 'mixology', 'reading', 'gaming',
  'boardgames', 'music', 'instrument', 'movies', 'art', 'fashion', 'travel', 'gardening',
] as const;
export const LEGACY_HOBBY_IDS = ['writing', 'hiking'] as const;
export const MAX_HOBBIES = 5;

const ALLOWED = new Set<string>([...HOBBY_IDS, ...LEGACY_HOBBY_IDS]);

/** At most five known ids, no repeats; anything else is a bad request. An empty list is fine (hobbies are optional). */
export function hobbyIds(value: unknown): string[] {
  if (!Array.isArray(value) || value.length > MAX_HOBBIES || value.some((v) => typeof v !== 'string' || !ALLOWED.has(v))) throw new BadRequest('invalid hobbies');
  return [...new Set(value as string[])];
}
