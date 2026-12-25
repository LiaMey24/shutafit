import { describe, expect, it } from 'vitest';
import { radioKeys } from './ui';

function press(key: string, direction: 'ltr' | 'rtl', index = 2, count = 5) {
  (globalThis as unknown as Record<string, unknown>).getComputedStyle = () => ({ direction });
  let chosen = -1;
  radioKeys({ key, currentTarget: { closest: () => null }, preventDefault: () => {} } as never, index, count, (n) => (chosen = n));
  return chosen;
}

describe('arrow keys follow the reading direction (scales, segmented controls)', () => {
  it('left-to-right: Right = next, Left = previous', () => {
    expect(press('ArrowRight', 'ltr')).toBe(3);
    expect(press('ArrowLeft', 'ltr')).toBe(1);
  });
  it('right-to-left: Left = next, Right = previous (the first option is on the right)', () => {
    expect(press('ArrowLeft', 'rtl')).toBe(3);
    expect(press('ArrowRight', 'rtl')).toBe(1);
  });
  it('Up / Down, Home and End do not depend on direction, and the ends wrap', () => {
    for (const d of ['ltr', 'rtl'] as const) {
      expect(press('ArrowDown', d)).toBe(3);
      expect(press('ArrowUp', d)).toBe(1);
      expect(press('Home', d)).toBe(0);
      expect(press('End', d)).toBe(4);
    }
    expect(press('ArrowRight', 'ltr', 4)).toBe(0);
    expect(press('ArrowLeft', 'rtl', 4)).toBe(0);
  });
});
