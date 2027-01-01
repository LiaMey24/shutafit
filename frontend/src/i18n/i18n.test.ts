import { describe, expect, it } from 'vitest';
import { en } from './en';
import { he } from './he';
import { dirOf, translate, translatePlural } from './index';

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
    // One/Two plural forms may spell the number out ("one topic"), so only the other forms must match.
    for (const k of keys(he).filter((k) => !/(One|Two)$/.test(k))) expect(ph(translate('en', k as never)), k).toBe(ph(translate('he', k as never)));
  });

  it('translates and interpolates', () => {
    expect(translate('he', 'nav.discover')).toBe('גילוי');
    expect(translate('en', 'nav.discover')).toBe('Discover');
    expect(translate('en', 'onboarding.stepOf', { n: 2, total: 4 })).toBe('Step 2 of 4');
    expect(translate('he', 'discover.likeAction', { name: 'נועה' })).toBe('מתאים לי: נועה');
  });

  it('picks the right plural form (Hebrew has a dual)', () => {
    expect(translatePlural('he', 'chat.gapsBanner', 1)).toBe('כדאי לתאם ציפיות לגבי נושא אחד');
    expect(translatePlural('he', 'chat.gapsBanner', 2)).toBe('כדאי לתאם ציפיות לגבי שני נושאים');
    expect(translatePlural('he', 'chat.gapsBanner', 5)).toBe('כדאי לתאם ציפיות לגבי 5 נושאים');
    expect(translatePlural('en', 'chat.gapsBanner', 1)).toBe('Worth aligning expectations on 1 topic');
    expect(translatePlural('en', 'chat.gapsBanner', 3)).toBe('Worth aligning expectations on 3 topics');
    expect(translatePlural('en', 'profile.swipes', 1)).toBe('1 swipe');
    expect(translatePlural('en', 'profile.swipes', 0)).toBe('0 swipes');
  });

  it('maps language to direction', () => {
    expect(dirOf('he')).toBe('rtl');
    expect(dirOf('en')).toBe('ltr');
  });
});
