import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { MAX_AREAS, MAX_AREA_LENGTH, MAX_BIO_LENGTH, MAX_LIST_ITEMS, MAX_NAME_LENGTH, MAX_OCCUPATION_LENGTH, MAX_PHOTO_LENGTH, shortList, profileText, validPhoto } from './routes.js';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');

it('accepts text and areas up to the limits', () => {
  expect(profileText('a'.repeat(MAX_NAME_LENGTH), MAX_NAME_LENGTH, 'name')).toHaveLength(MAX_NAME_LENGTH);
  expect(profileText('', MAX_BIO_LENGTH, 'bio')).toBe('');
  const areas = ['tlv', 'rehovot:רחובות ההולנדית', 'a'.repeat(MAX_AREA_LENGTH)];
  expect(shortList(areas, MAX_AREAS, 'areas')).toEqual(areas);
  expect(shortList([], MAX_AREAS, 'areas')).toEqual([]);
});

it('refuses longer text and other kinds of value', () => {
  for (const bad of ['a'.repeat(MAX_BIO_LENGTH + 1), null, 7, ['a']]) expect(() => profileText(bad, MAX_BIO_LENGTH, 'bio')).toThrow();
  for (const bad of [null, 'tlv', [null], [7], [['tlv']], ['a'.repeat(MAX_AREA_LENGTH + 1)]]) expect(() => shortList(bad, MAX_AREAS, 'areas')).toThrow();
  expect(() => shortList(Array(MAX_AREAS + 1).fill('tlv'), MAX_AREAS, 'areas')).toThrow();
});

it('refuses an oversized photo', () => {
  const head = 'data:image/jpeg;base64,';
  expect(validPhoto(head + 'A'.repeat(MAX_PHOTO_LENGTH - head.length))).toBeTruthy();
  expect(() => validPhoto(head + 'A'.repeat(MAX_PHOTO_LENGTH))).toThrow();
});

it('uses the same numbers as the database and the app', () => {
  const sql = read('../db/migrations/020_profile_limits.sql');
  for (const check of [`char_length(x) > ${MAX_AREA_LENGTH}`, `char_length(name) <= ${MAX_NAME_LENGTH}`, `char_length(occupation) <= ${MAX_OCCUPATION_LENGTH}`, `char_length(bio) <= ${MAX_BIO_LENGTH}`, `char_length(photo) <= ${MAX_PHOTO_LENGTH}`, `short_list(areas, ${MAX_AREAS})`, `short_list(music, ${MAX_LIST_ITEMS})`]) expect(sql).toContain(check);
  const areas = read('../../frontend/src/data/areas.ts');
  expect(areas).toContain(`MAX_AREA_LENGTH = ${MAX_AREA_LENGTH};`);
  expect(areas).toContain(`MAX_AREAS = ${MAX_AREAS};`);
  for (const screen of ['Onboarding', 'MyProfile']) {
    const source = read(`../../frontend/src/screens/${screen}.tsx`);
    expect(source).toContain(`maxLength={${MAX_BIO_LENGTH}}`);
    expect(source).toContain(`maxLength={${MAX_OCCUPATION_LENGTH}}`);
  }
  expect(read('../../frontend/src/screens/Onboarding.tsx')).toContain(`maxLength={${MAX_NAME_LENGTH}} value={d.name}`);
  // The crop step aims below this; even pure noise ends under 200,000 characters.
  const target = Number(read('../../frontend/src/photo/image.ts').match(/MAX_DATA_URL = ([\d_]+)/)![1].replaceAll('_', ''));
  expect(target * 2).toBeLessThanOrEqual(MAX_PHOTO_LENGTH);
});
