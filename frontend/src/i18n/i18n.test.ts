import { describe, expect, it } from 'vitest';
import { en } from './en';
import { he } from './he';
import { dirOf, translate } from './index';

function keys(o: object, prefix = ''): string[] {
  return Object.entries(o).flatMap(([k, v]) => (typeof v === 'string' ? [prefix + k] : keys(v as object, `${prefix}${k}.`)));
}

describe('i18n', () => {
  it('has the same keys in Hebrew and English', () => {
    expect(keys(en).sort()).toEqual(keys(he).sort());
  });

  it('has no empty strings', () => {
    for (const dict of [he, en]) for (const k of keys(dict)) expect(translate(dict === he ? 'he' : 'en', k as never).length).toBeGreaterThan(0);
  });

  it('uses the same placeholders in both languages', () => {
    const ph = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join(',');
    for (const k of keys(he)) expect(ph(translate('en', k as never)), k).toBe(ph(translate('he', k as never)));
  });

  it('translates and interpolates', () => {
    expect(translate('he', 'nav.discover')).toBe('גילוי');
    expect(translate('en', 'nav.discover')).toBe('Discover');
    expect(translate('en', 'onboarding.stepOf', { n: 2, total: 4 })).toBe('Step 2 of 4');
    expect(translate('he', 'discover.likeAction', { name: 'נועה' })).toBe('מתאים לי: נועה');
  });

  it('maps language to direction', () => {
    expect(dirOf('he')).toBe('rtl');
    expect(dirOf('en')).toBe('ltr');
  });
});
