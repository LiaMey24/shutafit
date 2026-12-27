// @vitest-environment node
import { expect, it } from 'vitest';
import { SEED_PROFILES } from '../data/seedProfiles';

const old = (weekend: string) => ({ ...SEED_PROFILES[0], personality: { socialBattery: 3, weekend, hobbies: ['cocktails', 'yoga'], shows: ['crime', 'drama'], music: ['indie', 'pop'] } });
const mem: Record<string, string> = {
  // Saved by the app before the weekend answer became a list (zustand's default version is 0).
  'shutafit-v1': JSON.stringify({ version: 0, state: { me: { ...old('couch'), id: 'me' }, others: [{ ...old('mixed'), id: 'real-1' }], swipes: { d2: 'like' }, matches: [{ profileId: 'd2', createdAt: 1 }] } }),
};
globalThis.localStorage = { getItem: (k: string) => mem[k] ?? null, setItem: (k: string, v: string) => void (mem[k] = v), removeItem: (k: string) => void delete mem[k] } as unknown as Storage;

it('keeps a profile saved before the questionnaire changed, without the removed answers', async () => {
  const { useApp } = await import('./useApp');
  const { me, others, matches, swipes } = useApp.getState();
  expect(me?.personality).toEqual({ socialBattery: 3, weekend: ['couch'], hobbies: ['yoga'], shows: ['drama'], music: ['pop'] });
  expect(others[0].personality.weekend).toEqual([]);
  expect(matches).toHaveLength(1);
  expect(swipes).toEqual({ d2: 'like' });
});
