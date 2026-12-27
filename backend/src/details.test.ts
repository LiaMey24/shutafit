import { describe, expect, it } from 'vitest';
import { BadRequest } from './http.js';
import { PROFILE_COLUMNS, validGender, validMoveIn } from './routes.js';

describe('profile gender and move-in month', () => {
  it('are writable profile columns', () => {
    expect(PROFILE_COLUMNS).toContain('gender');
    expect(PROFILE_COLUMNS).toContain('move_in');
  });

  it('accepts a gender or null, and nothing else', () => {
    for (const ok of ['f', 'm', null]) expect(validGender(ok)).toBe(ok);
    for (const bad of ['F', 'female', '', 'x', 1, true, ['f'], {}]) expect(() => validGender(bad)).toThrow(BadRequest);
  });

  it('accepts a month (past ones too) or null, and nothing else', () => {
    for (const ok of ['2027-01', '2027-12', '2020-05', null]) expect(validMoveIn(ok)).toBe(ok);
    for (const bad of ['2027-13', '2027-00', '2027-1', '27-01', '2027-01-15', '', ' 2027-01', 202701, ['2027-01']]) {
      expect(() => validMoveIn(bad)).toThrow(BadRequest);
    }
  });
});
