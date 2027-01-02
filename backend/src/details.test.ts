import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { gender, moveInMonth, PROFILE_COLUMNS } from './routes.js';

it('accepts a gender, a month, or no answer', () => {
  for (const g of ['f', 'm', null]) expect(gender(g)).toBe(g);
  for (const m of ['2027-01', '2027-12', '2020-05', null]) expect(moveInMonth(m)).toBe(m);
});

it('refuses other values', () => {
  for (const bad of ['x', '', 1, ['f']]) expect(() => gender(bad)).toThrow();
  for (const bad of ['2027-13', '2027-00', '2027-1', '2027-01-01', '', 202701, ['2027-01']]) expect(() => moveInMonth(bad)).toThrow();
});

it('writes both columns, which the migration adds with the same rules', () => {
  expect(PROFILE_COLUMNS).toContain('gender');
  expect(PROFILE_COLUMNS).toContain('move_in');
  const sql = readFileSync(new URL('../db/migrations/021_profile_gender_move_in.sql', import.meta.url), 'utf8');
  expect(sql).toContain("check (gender in ('f', 'm'))");
  expect(sql).toContain("check (move_in ~ '^[0-9]{4}-(0[1-9]|1[0-2])$')");
});
