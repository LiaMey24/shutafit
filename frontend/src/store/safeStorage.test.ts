// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SEED_PROFILES } from '../data/seedProfiles';
import { lastWriteOk, safeStorage } from './safeStorage';

/** A storage that is full above `limit` characters per value. */
const mem: Record<string, string> = {};
let limit = Infinity;
const fake = {
  getItem: (k: string) => mem[k] ?? null,
  setItem: (k: string, v: string) => {
    if (v.length > limit) throw new DOMException('full', 'QuotaExceededError');
    mem[k] = v;
  },
  removeItem: (k: string) => void delete mem[k],
} as unknown as Storage;
globalThis.localStorage = fake;

beforeEach(() => {
  limit = Infinity;
  delete mem.k;
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});

describe('safeStorage', () => {
  const value = JSON.stringify({ state: { me: 'x', others: ['y'.repeat(500)] }, version: 0 });

  it('writes the value as is when there is room', () => {
    safeStorage(fake).setItem('k', value);
    expect(mem.k).toBe(value);
    expect(lastWriteOk()).toBe(true);
  });

  it('drops the other users when full', () => {
    limit = 100;
    safeStorage(fake).setItem('k', value);
    expect(JSON.parse(mem.k)).toEqual({ state: { me: 'x', others: [] }, version: 0 });
    expect(lastWriteOk()).toBe(true);
  });

  it('keeps the previous value and reports failure when there is still no room', () => {
    mem.k = 'old';
    limit = 10;
    safeStorage(fake).setItem('k', value);
    expect(mem.k).toBe('old');
    expect(lastWriteOk()).toBe(false);
  });
});

describe('saveProfile', () => {
  it('returns false when the profile could not be stored', async () => {
    const { useApp } = await import('./useApp');
    const me = { ...SEED_PROFILES[0], id: 'me' };
    expect(useApp.getState().saveProfile(me)).toBe(true);
    limit = 5000;
    expect(useApp.getState().saveProfile({ ...me, photo: 'p'.repeat(10_000) })).toBe(false);
    expect(useApp.getState().saveProfile(me)).toBe(true);
  });
});
