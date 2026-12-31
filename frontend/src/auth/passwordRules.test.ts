import { describe, expect, it } from 'vitest';
import { PASSWORD_RULES, isValidPassword } from './passwordRules';

const unmet = (p: string) => PASSWORD_RULES.filter((r) => !r.met(p)).map((r) => r.id);

describe('password rules', () => {
  it('needs at least 8 characters', () => {
    expect(unmet('Abcdefg')).toEqual(['length']);
    expect(unmet('Abcdefgh')).toEqual([]);
  });

  it('accepts every printable ASCII character except the space', () => {
    for (let code = 0x21; code <= 0x7e; code++) expect(isValidPassword('Abcdefgh' + String.fromCharCode(code))).toBe(true);
  });

  it.each([' ', '\t', '\n', '\x1f', '\x7f', '\u00a0', 'é', 'א', '１', 'Ａ', '🙂'])('refuses %j', (c) => {
    expect(unmet('Abcdefgh' + c)).toEqual(['chars']);
    expect(unmet(c + 'Abcdefgh')).toEqual(['chars']);
  });

  it('needs an uppercase and a lowercase English letter', () => {
    expect(unmet('abcdefgh')).toEqual(['upper']);
    expect(unmet('ABCDEFGH')).toEqual(['lower']);
    expect(unmet('12345678!')).toEqual(['upper', 'lower']);
  });

  it('does not require digits or special characters', () => {
    expect(isValidPassword('abcdEFGH')).toBe(true);
  });

  it('meets nothing when empty', () => {
    expect(unmet('')).toEqual(['length', 'chars', 'upper', 'lower']);
  });
});
