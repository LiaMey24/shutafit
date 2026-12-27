// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SEED_PROFILES } from '../data/seedProfiles';

const mem: Record<string, string> = {};
globalThis.localStorage = { getItem: (k: string) => mem[k] ?? null, setItem: (k: string, v: string) => void (mem[k] = v), removeItem: (k: string) => void delete mem[k] } as unknown as Storage;

// The backend is mocked, so we can make a write fail (offline / server error) and then succeed (retry).
const { api } = vi.hoisted(() => ({ api: vi.fn() }));
vi.mock('../lib/api', () => ({ api }));
vi.mock('../lib/neon', () => ({ cloudConfigured: true }));

const base = { ...SEED_PROFILES[0], id: 'me' };
const cloudState = (languages: string[] | undefined) => ({ me: { ...base, languages }, swipes: {}, matches: [], messages: {}, others: [], likedMe: [] });

async function setup() {
  const { useApp } = await import('./useApp');
  const { setCloudUser } = await import('./cloud');
  const { clearOutbox, openOutbox } = await import('./outbox');
  openOutbox('u1');
  clearOutbox(); // nothing left over from the previous test
  setCloudUser('u1');
  api.mockReset();
  api.mockResolvedValue({});
  return { useApp };
}

/** The bodies of the profile writes sent to the backend. */
const profileWrites = () => api.mock.calls.filter((c) => c[1] === '/profile').map((c) => c[2] as { languages: string[] });
const lastWrite = () => profileWrites()[profileWrites().length - 1];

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
    const { useApp } = await setup();
    useApp.setState({ me: { ...base, languages: ['he', 'en'] }, languagesAware: true });
    await useApp.getState().saveProfileChecked({ ...base, languages: [] });
    expect(profileWrites()).toHaveLength(1);
    expect(profileWrites()[0].languages).toEqual([]);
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
    const { useApp } = await setup();
    useApp.setState({ me: { ...base, languages: ['he', 'en'] }, languagesAware: true });
    api.mockRejectedValueOnce(new Error('offline'));
    await expect(useApp.getState().saveProfileChecked({ ...base, languages: [] })).rejects.toThrow('offline');
    expect(useApp.getState().languagesDirty).toBe(true);

    useApp.getState().hydrate(cloudState(['he', 'en'])); // the database still has the old selection
    expect(useApp.getState().me?.languages).toEqual([]);
    await vi.waitFor(() => expect(useApp.getState().languagesDirty).toBe(false)); // retry succeeded
    expect(lastWrite().languages).toEqual([]);
  });

  it('a device that already knows the column adopts a selection cleared elsewhere', async () => {
    const { useApp } = await setup();
    useApp.setState({ me: { ...base, languages: ['he', 'en'] }, languagesAware: true, languagesDirty: false });
    useApp.getState().hydrate(cloudState([]));
    expect(useApp.getState().me?.languages).toEqual([]);
  });

  it('the first sync after the migration uploads selections that only existed locally', async () => {
    const { useApp } = await setup();
    useApp.setState({ me: { ...base, languages: ['he'] }, languagesAware: false });
    useApp.getState().hydrate(cloudState([]));
    expect(useApp.getState().me?.languages).toEqual(['he']);
    expect(useApp.getState().languagesAware).toBe(true);
    await vi.waitFor(() => expect(profileWrites()).not.toHaveLength(0));
    expect(lastWrite().languages).toEqual(['he']);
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
    const { useApp } = await setup();
    useApp.setState({ me: null, languagesDirty: false, languagesAware: false });
    const profile = { ...base, languages: ['he'] };

    api.mockRejectedValueOnce(new Error('network down'));
    await expect(useApp.getState().saveProfileChecked(profile)).rejects.toThrow('network down');
    expect(useApp.getState().me).toEqual(profile); // saved locally, so nothing is lost

    await expect(useApp.getState().saveProfileChecked(profile)).resolves.toBeUndefined(); // "Try again"
    expect(profileWrites()).toHaveLength(2);
    expect(useApp.getState().languagesDirty).toBe(false);
  });

  it('keeps the local-only condition and lifestyle choices across the login sync', async () => {
    const { useApp } = await setup();
    const local = { ...base, conditionPrefs: { hosting: 'required' as const }, hostsPartners: true, lifestyle: ['vegan'], languages: [] as string[] };
    useApp.setState({ me: local, languagesAware: true, languagesDirty: false });
    useApp.getState().hydrate(cloudState([]));
    const me = useApp.getState().me!;
    expect(me.conditionPrefs).toEqual({ hosting: 'required' });
    expect(me.hostsPartners).toBe(true);
    expect(me.lifestyle).toEqual(['vegan']);
  });
});
