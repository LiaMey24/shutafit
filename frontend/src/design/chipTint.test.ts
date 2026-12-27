import { describe, expect, it } from 'vitest';
import { CHIP_SELECTED } from './tokens';
import { en } from '../i18n/en';

describe('dark-mode chips use faint tints, not bright pastels', () => {
  it.each(['required', 'excluded', 'lifestyle', 'female', 'male'] as const)('%s has a tinted background, soft border and light text in dark mode', (v) => {
    expect(CHIP_SELECTED[v]).toMatch(/dark:bg-\w+-200\/10/);
    expect(CHIP_SELECTED[v]).toMatch(/dark:border-\w+-200\/60/);
    expect(CHIP_SELECTED[v]).toMatch(/dark:text-\w+-200/);
  });
  it('the light-mode look is unchanged', () => {
    expect(CHIP_SELECTED.required).toContain('bg-ok-50');
    expect(CHIP_SELECTED.excluded).toContain('text-no-800');
  });
});

describe('microcopy', () => {
  it('uses the approved English Matches subtitle', () => {
    expect(en.matches.subtitle).toBe('Good fits start with a hello.');
    expect(en.nav.matches).toBe('Matches'); // navigation labels stay functional
  });
});
