import { describe, expect, it } from 'vitest';
import { BadRequest } from './http.js';
import { validAge } from './routes.js';

describe('profile age', () => {
  it('accepts whole ages from 18 to 99', () => {
    for (const age of [18, 25, 99]) expect(validAge(age)).toBe(age);
  });

  it('rejects everything else', () => {
    for (const age of [0, 17, 100, 25.5, NaN, '25', '', null]) expect(() => validAge(age)).toThrow(BadRequest);
  });
});
