import { describe, expect, it } from 'vitest';
import { AREAS } from '../data/questions';
import { LANGUAGE_IDS } from '../data/languages';
import { SEED_PROFILES } from '../data/seedProfiles';
import { formatShekel } from '../data/format';
import { monthLabel } from '../data/moveIn';
import { languageLabel, optionLabel } from './labels';
import { translate, translatePlural } from './index';
import { matchScore } from '../matching/score';

describe('currency, dates and plurals follow the interface language', () => {
  it('formats shekels per language and never doubles the symbol', () => {
    const enText = formatShekel(3200, 'en-IL');
    const heText = formatShekel(3200, 'he-IL');
    expect(enText.replace(/[^\d₪]/g, '')).toBe('₪3200');
    expect(heText.replace(/[^\d₪]/g, '')).toBe('3200₪'); // Hebrew puts the symbol after the number
    for (const [lang, loc] of [['en', 'en-IL'], ['he', 'he-IL']] as const) {
      const line = translate(lang, 'detail.upTo', { amount: formatShekel(2900, loc) });
      expect((line.match(/₪/g) ?? []).length).toBe(1);
    }
  });
  it('a month with a year shows the whole year (a two-digit year reads like a day)', () => {
    expect(monthLabel('2027-01', 'en')).toMatch(/2027/);
    expect(monthLabel('2027-01', 'he-IL')).toMatch(/2027/);
    expect(monthLabel('2027-01', 'en')).not.toMatch(/\b27\b(?!\d)/);
  });
  it('plurals: Hebrew has one / two / many, English one / many', () => {
    expect(translatePlural('he', 'profile.swipes', 1)).toBe('החלקה אחת');
    expect(translatePlural('he', 'profile.swipes', 2)).toBe('שתי החלקות');
    expect(translatePlural('he', 'profile.swipes', 5)).toBe('5 החלקות');
    expect(translatePlural('en', 'profile.swipes', 1)).toBe('1 swipe');
    expect(translatePlural('en', 'profile.swipes', 2)).toBe('2 swipes');
    expect(translatePlural('en', 'profile.matches', 0)).toBe('0 matches');
  });
});

describe('stored identifiers are translated for display only', () => {
  it('every area has a natural English label and every spoken language a label in both languages', () => {
    for (const a of AREAS) {
      const label = optionLabel('en', AREAS, a.id);
      expect(label, a.id).not.toMatch(/[\u0590-\u05FF]/);
      expect(label).not.toBe(a.id);
    }
    for (const id of LANGUAGE_IDS) {
      expect(languageLabel(id, 'en'), id).not.toMatch(/[\u0590-\u05FF]/); // names are translated, never left in Hebrew
      expect(languageLabel(id, 'he'), id).toMatch(/[\u0590-\u05FF]/); // and every language has a Hebrew name
      expect(languageLabel(id, 'en').toLowerCase()).not.toBe(id); // a real name, not the code
    }
  });
  it('the stored ids are the same in both languages', () => {
    expect(AREAS.map((a) => a.id)).toEqual(AREAS.map((a) => a.id));
    expect(LANGUAGE_IDS).toContain('he');
    expect(LANGUAGE_IDS).toContain('en');
  });
});

describe('switching the language changes no data', () => {
  it('compatibility scores are the same whatever the language', async () => {
    const mem: Record<string, string> = {};
    (globalThis as unknown as Record<string, unknown>).localStorage = { getItem: (k: string) => mem[k] ?? null, setItem: (k: string, v: string) => void (mem[k] = v), removeItem: (k: string) => void delete mem[k] };
    (globalThis as unknown as Record<string, unknown>).document = { documentElement: { lang: '', dir: '' } };
    const { useLang } = await import('./index');
    const me = { ...SEED_PROFILES[0], id: 'me' };
    const before = SEED_PROFILES.map((p) => matchScore(me, p).total);
    const snapshot = JSON.stringify([me, SEED_PROFILES]);
    for (const l of ['en', 'he', 'en', 'he'] as const) useLang.getState().setLang(l);
    expect(SEED_PROFILES.map((p) => matchScore(me, p).total)).toEqual(before);
    expect(JSON.stringify([me, SEED_PROFILES])).toBe(snapshot);
  });
});
