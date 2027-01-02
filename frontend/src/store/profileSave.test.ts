// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SEED_PROFILES } from '../data/seedProfiles';
import { ApiError } from '../lib/api';
import type { Profile } from '../types';

const mem: Record<string, string> = {};
globalThis.localStorage = { getItem: (k: string) => mem[k] ?? null, setItem: (k: string, v: string) => void (mem[k] = v), removeItem: (k: string) => void delete mem[k] } as unknown as Storage;

// A signed-in account whose database write is mocked, so it can fail and then succeed.
vi.mock('./cloud', async (importOriginal) => {
  const real = await importOriginal<typeof import('./cloud')>();
  return { ...real, cloudUser: () => 'u-1', pushProfileChecked: vi.fn(() => Promise.resolve()) };
});

const base: Profile = { ...SEED_PROFILES[0], id: 'me', languages: ['he'] };
const edited: Profile = { ...base, filters: { ...base.filters, maxBudget: 5200 } };
const cloudState = (me: Profile | null, hasDetails = true) => ({ me, hasDetails, swipes: {}, matches: [], messages: {}, others: [], likedMe: [] });

async function setup() {
  const { useApp } = await import('./useApp');
  const { pushProfileChecked } = await import('./cloud');
  const push = vi.mocked(pushProfileChecked);
  push.mockReset();
  push.mockResolvedValue(undefined);
  useApp.getState().reset();
  useApp.setState({ me: base });
  return { useApp, push };
}
const settle = () => new Promise((done) => setTimeout(done, 0));

describe('a profile change that does not reach the database', () => {
  beforeEach(() => void vi.spyOn(console, 'warn').mockImplementation(() => {}));

  it('is marked, survives the next load, and is sent again', async () => {
    const { useApp, push } = await setup();
    push.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    useApp.getState().saveProfile(edited);
    await settle();
    expect(useApp.getState()).toMatchObject({ profileDirty: true, saveProblem: 'retrying' });

    useApp.getState().hydrate(cloudState(base)); // the database still holds the old answers
    expect(useApp.getState().me?.filters.maxBudget).toBe(5200);
    await settle();
    expect(push).toHaveBeenLastCalledWith(edited);
    expect(useApp.getState()).toMatchObject({ profileDirty: false, saveProblem: null });
  });

  it('says why: refused by the server, or no valid login', async () => {
    const { useApp, push } = await setup();
    for (const [status, problem] of [[400, 'refused'], [413, 'refused'], [401, 'login'], [500, 'retrying'], [429, 'retrying']] as const) {
      push.mockRejectedValueOnce(new ApiError('x', status));
      await expect(useApp.getState().saveProfileChecked({ ...edited })).rejects.toThrow('x');
      expect(useApp.getState().saveProblem).toBe(problem);
    }
  });

  it('stays unsaved when an older save succeeds but the newer one fails', async () => {
    const { useApp, push } = await setup();
    push.mockResolvedValueOnce(undefined).mockRejectedValueOnce(new TypeError('Failed to fetch'));
    useApp.getState().saveProfile({ ...base, bio: 'first' });
    useApp.getState().saveProfile(edited);
    await settle();
    expect(useApp.getState()).toMatchObject({ profileDirty: true, saveProblem: 'retrying' });
  });

  it('is not sent twice while a save is on its way', async () => {
    const { useApp, push } = await setup();
    let done = () => {};
    push.mockReturnValueOnce(new Promise<void>((resolve) => (done = resolve)));
    useApp.getState().saveProfile(edited);
    useApp.getState().retryProfile();
    expect(push).toHaveBeenCalledOnce();
    done();
    await settle();
    useApp.getState().retryProfile(); // nothing left
    expect(push).toHaveBeenCalledOnce();
  });

  it('a saved profile is replaced by the database copy as before', async () => {
    const { useApp, push } = await setup();
    useApp.getState().hydrate(cloudState(edited));
    expect(useApp.getState().me?.filters.maxBudget).toBe(5200);
    expect(push).not.toHaveBeenCalled();
  });
});

describe('gender and move-in month', () => {
  it('go to the row and come back; anything else is sent as no answer', async () => {
    const { toRow, fromRow } = await import('./cloud');
    expect(fromRow(toRow({ ...base, gender: 'm', moveIn: '2027-03' }))).toMatchObject({ gender: 'm', moveIn: '2027-03' });
    expect(toRow({ ...base, gender: undefined, moveIn: '' })).toMatchObject({ gender: null, move_in: null });
  });

  it('that were kept only on this device are uploaded once the database can hold them', async () => {
    const { useApp, push } = await setup();
    useApp.setState({ me: { ...base, gender: 'f', moveIn: '2027-03' } });
    useApp.getState().hydrate(cloudState({ ...base, gender: undefined, moveIn: undefined }));
    await settle();
    expect(push.mock.calls[0][0]).toMatchObject({ gender: 'f', moveIn: '2027-03' });

    // A server that dropped them (an older backend) gets them again; once they come back, the database wins.
    useApp.getState().hydrate(cloudState({ ...base, gender: undefined, moveIn: undefined }));
    expect(useApp.getState().me).toMatchObject({ gender: 'f', moveIn: '2027-03' });
    useApp.getState().hydrate(cloudState({ ...base, gender: 'f', moveIn: '2027-03' }));
    expect(useApp.getState().detailsAware).toBe(true);
  });

  it('are kept while the database has no columns, and the database wins once it has been seen', async () => {
    const { useApp, push } = await setup();
    useApp.setState({ me: { ...base, gender: 'f' } });
    useApp.getState().hydrate(cloudState({ ...base, gender: undefined }, false));
    expect(useApp.getState().me?.gender).toBe('f');
    expect(useApp.getState().detailsAware).toBe(false);

    useApp.setState({ detailsAware: true });
    useApp.getState().hydrate(cloudState({ ...base, gender: undefined })); // cleared elsewhere
    expect(useApp.getState().me?.gender).toBeUndefined();
    expect(push).not.toHaveBeenCalled();
  });

  it('an old "not for me" that the database lacks is kept and uploaded', async () => {
    for (const stored of [undefined, {}, { smoking: 1 as const }]) {
      const { useApp, push } = await setup();
      useApp.setState({ me: { ...base, roommatePrefs: undefined, conditionPrefs: { shabbat: 'excluded' } } });
      useApp.getState().hydrate(cloudState({ ...base, roommatePrefs: stored, conditionPrefs: undefined }));
      await settle();
      expect(push.mock.calls[0][0]).toMatchObject({ roommatePrefs: { ...stored, shabbat: 1 }, conditionPrefs: { shabbat: 'excluded' } });
    }
  });

  it('an answer in the database wins over an old "not for me" on this device', async () => {
    const { useApp, push } = await setup();
    useApp.setState({ me: { ...base, roommatePrefs: undefined, conditionPrefs: { shabbat: 'excluded' } } });
    useApp.getState().hydrate(cloudState({ ...base, roommatePrefs: { shabbat: 3 } }));
    expect(useApp.getState().me?.roommatePrefs).toEqual({ shabbat: 3 });
    expect(push).not.toHaveBeenCalled();
  });

  it('"not for me" for Shabbat survives the round trip', async () => {
    const { toRow, fromRow } = await import('./cloud');
    const old = { ...base, roommatePrefs: undefined, conditionPrefs: { shabbat: 'excluded' as const } };
    const row = toRow(old);
    expect(row.roommate_prefs).toEqual({ shabbat: 1 });
    expect(fromRow(row).conditionPrefs).toEqual({ shabbat: 'excluded' });
  });
});
