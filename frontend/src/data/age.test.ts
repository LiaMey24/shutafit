import { describe, expect, it } from 'vitest';
import { isValidAge } from './age';

describe('isValidAge', () => {
  it('accepts whole ages from 18 to 99', () => {
    for (const age of [18, 25, 99]) expect(isValidAge(age)).toBe(true);
  });

  it('rejects ages the database would refuse, and out-of-range or empty values', () => {
    for (const age of [0, 16, 17, 100, 25.5, NaN]) expect(isValidAge(age)).toBe(false);
  });
});
