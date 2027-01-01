import { describe, expect, it } from 'vitest';
import { PROFILE_COLUMNS, housingType, roommateCount } from './routes.js';

describe('optional housing answers', () => {
  it('can be written by the profile owner', () => {
    expect(PROFILE_COLUMNS).toContain('roommate_count');
    expect(PROFILE_COLUMNS).toContain('housing_type');
  });

  it('accepts the known options and no answer', () => {
    for (const v of ['1', '2', '3', '4+', 'any', null]) expect(roommateCount(v)).toBe(v);
    for (const v of ['sharedApartment', 'room', 'sharedStudio', null]) expect(housingType(v)).toBe(v);
  });

  it('refuses anything else', () => {
    for (const v of ['0', '4', 2, '', 'ANY', ['1'], {}]) expect(() => roommateCount(v)).toThrow('invalid roommate_count');
    for (const v of ['house', '', 1, ['room'], {}]) expect(() => housingType(v)).toThrow('invalid housing_type');
  });
});
