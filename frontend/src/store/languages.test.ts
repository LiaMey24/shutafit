// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SEED_PROFILES } from '../data/seedProfiles';

const mem: Record<string, string> = {};
globalThis.localStorage = { getItem: (k: string) => mem[k] ?? null, setItem: (k: string, v: string) => void (mem[k] = v), removeItem: (k: string) => void delete mem[k] } as unknown as Storage;

// The database write is mocked, so we can make it fail (offline / server error) and then succeed (retry).
vi.mock('./cloud', async (importOriginal) => {
  const real = await importOriginal<typeof import('./cloud')>();
  return { ...real, pushProfileChecked: vi.fn(() => Promise.resolve()) };
});

const base = { ...SEED_PROFILES[0], id: 'me' };
const cloudState = (languages: string[] | undefined) => ({ me: { ...base, languages }, swipes: {}, matches: [], messages: {}, others: [], likedMe: [] });

async function setup() {
  const { useApp } = await import('./useApp');
  const { pushProfileChecked } = await import('./cloud');
  const push = vi.mocked(pushProfileChecked);
  push.mockReset();
  push.mockResolvedValue(undefined);
  return { useApp, push };
}

describe('spoken languages in the database row', () => {
  it('maps languages to the row and back, as stable ids', async () => {
    const { toRow, fromRow } = await import('./cloud');
    const row = toRow({ ...base, languages: ['he', 'en', 'ru'] });
    expect(row.languages).toEqual(['he', 'en', 'ru']);
    expect(fromRow({ ...row, id: 'x' }).languages).toEqual(['he', 'en', 'ru']);
  });

  it('writes an empty list when nothing is chosen, and drops invalid ids', async () => {
    const { toRow, fromRow } = await import('./cloud');
    expect(toRow({ ...base, languages: undefined }).languages).toEqual([]);
    expect(toRow({ ...base, languages: ['he', 'עברית', 'EN'] }).languages).toEqual(['he']);
    const row = toRow({ ...base, languages: ['en'] });
    expect(fromRow({ ...row, languages: ['fr', 'bad label', 'fr'] }).languages).toEqual(['fr']);
  });

  it('treats a database without the languages column as "unknown", not "empty"', async () => {
    const { toRow, fromRow } = await import('./cloud');
    const row: Record<string, unknown> = { ...toRow(base) };
    delete row.languages;
    expect(fromRow(row).languages).toBeUndefined();
  });
});

describe('spoken languages: saving, clearing and login sync', () => {
  beforeEach(async () => {
    const { useApp } = await import('./useApp');
    useApp.setState({ me: null, unmatched: [], languagesDirty: false, languagesAware: false });
  });

  it('clearing every language saves an empty list to the database', async () => {
    const { useApp, push } = await setup();
    useApp.setState({ me: { ...base, languages: ['he', 'en'] }, languagesAware: true });
    await useApp.getState().saveProfileChecked({ ...base, languages: [] });
    expect(push).toHaveBeenCalledOnce();
    expect(push.mock.calls[0][0].languages).toEqual([]);
    expect(useApp.getState().me?.languages).toEqual([]);
    expect(useApp.getState().languagesDirty).toBe(false);
  });

  it('after a cleared selection was saved, logging in does not bring the old one back', async () => {
    const { useApp } = await setup();
    useApp.setState({ me: { ...base, languages: ['he', 'en'] }, languagesAware: true });
    await useApp.getState().saveProfileChecked({ ...base, languages: [] });
    useApp.getState().hydrate(cloudState([])); // the database now holds []
    expect(useApp.getState().me?.languages).toEqual([]);
  });

  it('a clear that never reached the database survives the login sync and is uploaded again', async () => {
    const { useApp, push } = await setup();
    useApp.setState({ me: { ...base, languages: ['he', 'en'] }, languagesAware: true });
    push.mockRejectedValueOnce(new Error('offline'));
    await expect(useApp.getState().saveProfileChecked({ ...base, languages: [] })).rejects.toThrow('offline');
    expect(useApp.getState().languagesDirty).toBe(true);

    useApp.getState().hydrate(cloudState(['he', 'en'])); // the database still has the old selection
    expect(useApp.getState().me?.languages).toEqual([]);
    await vi.waitFor(() => expect(useApp.getState().languagesDirty).toBe(false)); // retry succeeded
    expect(push.mock.calls[push.mock.calls.length - 1][0].languages).toEqual([]);
  });

  it('a device that already knows the column adopts a selection cleared elsewhere', async () => {
    const { useApp } = await setup();
    useApp.setState({ me: { ...base, languages: ['he', 'en'] }, languagesAware: true, languagesDirty: false });
    useApp.getState().hydrate(cloudState([]));
    expect(useApp.getState().me?.languages).toEqual([]);
  });

  it('the first sync after the migration uploads selections that only existed locally', async () => {
    const { useApp, push } = await setup();
    useApp.setState({ me: { ...base, languages: ['he'] }, languagesAware: false });
    useApp.getState().hydrate(cloudState([]));
    expect(useApp.getState().me?.languages).toEqual(['he']);
    expect(useApp.getState().languagesAware).toBe(true);
    await vi.waitFor(() => expect(push).toHaveBeenCalled());
    expect(push.mock.calls[push.mock.calls.length - 1][0].languages).toEqual(['he']);
  });

  it('adopts the database selection when there is one, and keeps the local one when the column is missing', async () => {
    const { useApp } = await setup();
    useApp.setState({ me: { ...base, languages: ['he'] }, languagesAware: true });
    useApp.getState().hydrate(cloudState(['ar', 'fr']));
    expect(useApp.getState().me?.languages).toEqual(['ar', 'fr']);

    useApp.setState({ me: { ...base, languages: ['he', 'en'] }, languagesAware: false });
    useApp.getState().hydrate(cloudState(undefined));
    expect(useApp.getState().me?.languages).toEqual(['he', 'en']);
    expect(useApp.getState().languagesAware).toBe(false);
  });
});

describe('profile save failure and retry (onboarding)', () => {
  it('keeps the answers on the device when the save fails and succeeds on retry', async () => {
    const { useApp, push } = await setup();
    useApp.setState({ me: null, languagesDirty: false, languagesAware: false });
    const profile = { ...base, languages: ['he'] };

    push.mockRejectedValueOnce(new Error('network down'));
    await expect(useApp.getState().saveProfileChecked(profile)).rejects.toThrow('network down');
    expect(useApp.getState().me).toEqual(profile); // saved locally, so nothing is lost

    await expect(useApp.getState().saveProfileChecked(profile)).resolves.toBeUndefined(); // "Try again"
    expect(push).toHaveBeenCalledTimes(2);
    expect(useApp.getState().languagesDirty).toBe(false);
  });

  it('keeps this device\'s condition and lifestyle choices when the database has none', async () => {
    const { useApp, push } = await setup();
    void push;
    const local = { ...base, conditionPrefs: { hosting: 'required' as const }, hostsPartners: true, lifestyle: ['vegan'], languages: [] as string[] };
    useApp.setState({ me: local, languagesAware: true, languagesDirty: false });
    const cloud = cloudState([]);
    useApp.getState().hydrate({ ...cloud, me: { ...cloud.me, conditionPrefs: undefined, hostsPartners: undefined, lifestyle: undefined } });
    const me = useApp.getState().me!;
    expect(me.conditionPrefs).toEqual({ hosting: 'required' });
    expect(me.hostsPartners).toBe(true);
    expect(me.lifestyle).toEqual(['vegan']);
  });
});
