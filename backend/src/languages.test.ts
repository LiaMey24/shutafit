import { describe, expect, it } from 'vitest';
import { PROFILE_COLUMNS, BadRequest, languageIds } from './routes.js';

describe('profile languages', () => {
  it('is a writable profile column', () => {
    expect(PROFILE_COLUMNS).toContain('languages');
  });

  it('accepts ISO-style ids and removes duplicates', () => {
    expect(languageIds(['he', 'en', 'he', 'ru'])).toEqual(['he', 'en', 'ru']);
    expect(languageIds([])).toEqual([]);
  });

  it('rejects labels, uppercase, non-arrays and too many entries', () => {
    for (const bad of [['עברית'], ['EN'], ['english'], 'he', [1], null, Array.from({ length: 13 }, (_, i) => `a${String.fromCharCode(97 + i)}`)]) {
      expect(() => languageIds(bad)).toThrow(BadRequest);
    }
  });
});
