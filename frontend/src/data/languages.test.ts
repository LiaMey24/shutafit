import { describe, expect, it } from 'vitest';
import { MAX_LANGUAGES, normalizeLanguages, toggleLanguage } from './languages';

describe('spoken languages', () => {
  it('keeps only valid, unique ids and ignores bad input', () => {
    expect(normalizeLanguages(['he', 'en', 'he', 'EN', 'עברית', '', 5, null, 'ru'])).toEqual(['he', 'en', 'ru']);
    expect(normalizeLanguages(undefined)).toEqual([]);
    expect(normalizeLanguages('he')).toEqual([]);
  });

  it('returns a canonical order regardless of the order of selection', () => {
    expect(normalizeLanguages(['fr', 'en', 'he', 'de'])).toEqual(['he', 'en', 'fr', 'de']);
    expect(toggleLanguage(['en'], 'he')).toEqual(['he', 'en']);
  });

  it('caps the list length', () => {
    const many = Array.from({ length: 30 }, (_, i) => `a${String.fromCharCode(97 + (i % 26))}`);
    expect(normalizeLanguages(many).length).toBeLessThanOrEqual(MAX_LANGUAGES);
  });

  it('toggles an id on and off, keeping the others and their order', () => {
    expect(toggleLanguage(undefined, 'he')).toEqual(['he']);
    expect(toggleLanguage(['he'], 'en')).toEqual(['he', 'en']);
    expect(toggleLanguage(['he', 'en'], 'he')).toEqual(['en']);
  });
});
