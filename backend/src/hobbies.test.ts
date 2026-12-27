import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BadRequest } from './http.js';
import { HOBBY_IDS, LEGACY_HOBBY_IDS, hobbyIds } from './hobbies.js';

describe('hobbyIds', () => {
  it('accepts none, up to five known ids, and earlier choices that are still saved', () => {
    expect(hobbyIds([])).toEqual([]);
    expect(hobbyIds(['pilates', 'yoga', 'cooking', 'writing', 'gardening'])).toEqual(['pilates', 'yoga', 'cooking', 'writing', 'gardening']);
    expect(hobbyIds(['yoga', 'yoga'])).toEqual(['yoga']);
  });
  it('rejects more than five, unknown ids, other types and non-lists', () => {
    for (const bad of [['pilates', 'yoga', 'cooking', 'art', 'music', 'travel'], ['<b>x</b>'], ['Pilates'], [1], 'yoga', null, { 0: 'yoga' }]) {
      expect(() => hobbyIds(bad)).toThrow(BadRequest);
    }
  });
  it('lists the same ids as the app picker', () => {
    const src = readFileSync(new URL('../../frontend/src/data/questions.ts', import.meta.url), 'utf8');
    const ids = (name: string) => [...(src.match(new RegExp(`export const ${name}: Option\\[\\] = \\[([\\s\\S]*?)\\];`))?.[1] ?? '').matchAll(/id: '(\w+)'/g)].map((m) => m[1]);
    expect(ids('HOBBIES')).toEqual([...HOBBY_IDS]);
    expect(ids('LEGACY_HOBBIES')).toEqual([...LEGACY_HOBBY_IDS]);
  });
});
