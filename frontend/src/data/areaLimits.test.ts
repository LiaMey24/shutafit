import { expect, it } from 'vitest';
import { ALL_AREAS, MAX_AREAS, MAX_AREA_LENGTH } from './areas';

// The server refuses a longer area id, so a new neighbourhood must fit.
it('keeps every listed area within the limits', () => {
  expect(ALL_AREAS.filter((a) => a.id.length > MAX_AREA_LENGTH)).toEqual([]);
  expect(ALL_AREAS.length).toBeLessThanOrEqual(MAX_AREAS);
});
