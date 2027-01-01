import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { MAX_AREA_LENGTH, MAX_BIO_LENGTH, MAX_NAME_LENGTH, MAX_PHOTO_LENGTH, areaList, profileText, validPhoto } from './routes.js';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');

it('accepts text and areas up to the limits', () => {
  expect(profileText('a'.repeat(MAX_NAME_LENGTH), MAX_NAME_LENGTH, 'name')).toHaveLength(MAX_NAME_LENGTH);
  expect(profileText('', MAX_BIO_LENGTH, 'bio')).toBe('');
  const areas = ['tlv', 'rehovot:רחובות ההולנדית', 'a'.repeat(MAX_AREA_LENGTH)];
  expect(areaList(areas)).toEqual(areas);
  expect(areaList([])).toEqual([]);
});

it('refuses longer text and other kinds of value', () => {
  for (const bad of ['a'.repeat(MAX_BIO_LENGTH + 1), null, 7, ['a']]) expect(() => profileText(bad, MAX_BIO_LENGTH, 'bio')).toThrow();
  for (const bad of [null, 'tlv', [null], [7], [['tlv']], ['a'.repeat(MAX_AREA_LENGTH + 1)]]) expect(() => areaList(bad)).toThrow();
});

it('refuses an oversized photo', () => {
  const head = 'data:image/jpeg;base64,';
  expect(validPhoto(head + 'A'.repeat(MAX_PHOTO_LENGTH - head.length))).toBeTruthy();
  expect(() => validPhoto(head + 'A'.repeat(MAX_PHOTO_LENGTH))).toThrow();
});

it('uses the same numbers as the database and the app', () => {
  const sql = read('../db/migrations/020_profile_limits.sql');
  for (const check of [`char_length(x) > ${MAX_AREA_LENGTH}`, `char_length(name) <= ${MAX_NAME_LENGTH}`, `char_length(bio) <= ${MAX_BIO_LENGTH}`, `char_length(photo) <= ${MAX_PHOTO_LENGTH}`]) expect(sql).toContain(check);
  expect(read('../../frontend/src/data/areas.ts')).toContain(`MAX_AREA_LENGTH = ${MAX_AREA_LENGTH};`);
  expect(read('../../frontend/src/screens/Onboarding.tsx')).toContain(`maxLength={${MAX_NAME_LENGTH}} value={d.name}`);
  expect(read('../../frontend/src/screens/Onboarding.tsx')).toContain(`maxLength={${MAX_BIO_LENGTH}}`);
});
