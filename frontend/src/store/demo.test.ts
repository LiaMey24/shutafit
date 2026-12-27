// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { demoProfile } from '../data/demoProfile';
import { toggleCondition, toggleLifestyleOf } from '../matching/conditions';

const mem: Record<string, string> = {};
globalThis.localStorage = { getItem: (k: string) => mem[k] ?? null, setItem: (k: string, v: string) => void (mem[k] = v), removeItem: (k: string) => void delete mem[k] } as unknown as Storage;

vi.mock('./cloud', async (importOriginal) => {
  const real = await importOriginal<typeof import('./cloud')>();
  return { ...real, pushProfile: vi.fn(() => Promise.resolve()), pushProfileChecked: vi.fn(() => Promise.resolve()) };
});

describe('offline demo profile', () => {
  beforeEach(() => {
    for (const k of Object.keys(mem)) delete mem[k];
  });

  it('is complete: every editable field has a value', () => {
    const p = demoProfile();
    expect(p.languages?.length).toBeGreaterThan(0);
    expect(p.lifestyle?.length).toBeGreaterThan(0);
    expect(Object.keys(p.conditionPrefs ?? {}).length).toBeGreaterThan(0);
    expect(p.filters.areas.length).toBeGreaterThan(0);
    expect(demoProfile()).not.toBe(demoProfile()); // a fresh copy each time
  });

  it('loads, can be edited in every section, persists, and restores to the original', async () => {
    const { useApp } = await import('./useApp');
    useApp.getState().loadDemoProfile();
    expect(useApp.getState().me).toEqual(demoProfile());

    let me = useApp.getState().me!;
    useApp.getState().saveProfile({ ...me, languages: ['ru'] });
    me = useApp.getState().me!;
    useApp.getState().saveProfile(toggleCondition(me, 'kosher', 'required'));
    me = useApp.getState().me!;
    useApp.getState().saveProfile(toggleLifestyleOf(me, 'vegan'));
    const edited = useApp.getState().me!;
    expect(edited.languages).toEqual(['ru']);
    expect(edited.filters.kosherIsDealBreaker).toBe(true);
    expect(edited.lifestyle).toContain('vegan');
    expect(JSON.parse(mem['shutafit-v1']).state.me.languages).toEqual(['ru']); // persisted for refresh

    useApp.getState().loadDemoProfile(); // restore
    expect(useApp.getState().me).toEqual(demoProfile());
  });

  it('keeps swipes and matches when the demo profile is restored', async () => {
    const { useApp } = await import('./useApp');
    useApp.getState().loadDemoProfile();
    useApp.setState({ swipes: { d1: 'like' } });
    useApp.getState().loadDemoProfile();
    expect(useApp.getState().swipes).toEqual({ d1: 'like' });
  });
});
