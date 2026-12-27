// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { currentMoveIn, monthKey } from '../data/moveIn';
import { SEED_PROFILES } from '../data/seedProfiles';
import { EMPTY_FILTERS, matchesSearch, setMoveInMode, setMoveInMonth } from '../matching/searchFilters';
import type { Profile } from '../types';

const mem: Record<string, string> = {};
globalThis.localStorage = { getItem: (k: string) => mem[k] ?? null, setItem: (k: string, v: string) => void (mem[k] = v), removeItem: (k: string) => void delete mem[k] } as unknown as Storage;

const { api } = vi.hoisted(() => ({ api: vi.fn() }));
vi.mock('../lib/api', () => ({ api }));
vi.mock('../lib/neon', () => ({ cloudConfigured: true }));

const { useApp } = await import('./useApp');
const { fromRow, setCloudUser, toRow } = await import('./cloud');
const { clearOutbox, openOutbox } = await import('./outbox');

const soon = monthKey(1);
const later = monthKey(3);
const past = monthKey(-1);
const base: Profile = { ...SEED_PROFILES[0], id: 'me', gender: undefined, moveIn: undefined, languages: [] };

/** What the database returns: a row with the two columns, or (before the migration) without them. */
const dbProfile = (gender: string | null | undefined, moveIn: string | null | undefined) => {
  const row: Record<string, unknown> = { ...toRow(base), gender, move_in: moveIn };
  if (gender === undefined) delete row.gender;
  if (moveIn === undefined) delete row.move_in;
  return fromRow(row);
};
const hydrate = (me: Profile) => useApp.getState().hydrate({ me, swipes: {}, matches: [], messages: {}, others: [], likedMe: [] });
const writes = () => api.mock.calls.filter((c) => c[1] === '/profile').map((c) => c[2] as { gender: unknown; move_in: unknown });
const mine = () => {
  const { gender, moveIn } = useApp.getState().me!;
  return { gender, moveIn };
};

beforeEach(() => {
  openOutbox('u1');
  clearOutbox();
  setCloudUser('u1');
  api.mockReset();
  api.mockResolvedValue({});
  useApp.getState().reset();
});

describe('gender and move-in month in the database row', () => {
  it('maps both ways, and sends an explicit null when empty', () => {
    const row = toRow({ ...base, gender: 'f', moveIn: soon });
    expect(row).toMatchObject({ gender: 'f', move_in: soon });
    expect(fromRow(row)).toMatchObject({ gender: 'f', moveIn: soon });
    expect(toRow(base)).toMatchObject({ gender: null, move_in: null });
  });

  it('only sends values the backend accepts', () => {
    const bad = { ...base, gender: 'x' as Profile['gender'], moveIn: '2027-13' };
    expect(toRow(bad)).toMatchObject({ gender: null, move_in: null });
    expect(toRow({ ...base, moveIn: past }).move_in).toBeNull();
  });

  it('turns null into undefined, and leaves the key out when the column is missing', () => {
    const empty = dbProfile(null, null);
    expect('gender' in empty && 'moveIn' in empty).toBe(true);
    expect([empty.gender, empty.moveIn]).toEqual([undefined, undefined]);
    const missing = dbProfile(undefined, undefined);
    expect('gender' in missing || 'moveIn' in missing).toBe(false);
  });
});

describe('a past move-in month is flexible', () => {
  it('in the helper', () => {
    const now = new Date(2027, 0, 15);
    expect(currentMoveIn('2027-01', now)).toBe('2027-01');
    expect(currentMoveIn('2027-05', now)).toBe('2027-05');
    for (const v of ['2026-12', 'soon', '', null, undefined]) expect(currentMoveIn(v, now)).toBeUndefined();
  });

  it('when loaded from the database', () => {
    expect(fromRow({ ...toRow(base), move_in: past }, 'u2').moveIn).toBeUndefined();
  });

  it('when saved', () => {
    useApp.getState().saveProfile({ ...base, moveIn: past });
    expect(useApp.getState().me!.moveIn).toBeUndefined();
  });

  it('when loaded from the device', async () => {
    mem['shutafit-v1'] = JSON.stringify({ version: 1, state: { me: { ...base, moveIn: past }, others: [{ ...base, id: 'u2', moveIn: past }, { ...base, id: 'u3', moveIn: soon }] } });
    await useApp.persist.rehydrate();
    const { me, others } = useApp.getState();
    expect(me!.moveIn).toBeUndefined();
    expect(others.map((p) => p.moveIn)).toEqual([undefined, soon]);
  });
});

describe('login sync', () => {
  it('keeps the local values while the columns are missing', () => {
    useApp.setState({ me: { ...base, gender: 'f', moveIn: soon } });
    hydrate(dbProfile(undefined, undefined));
    expect(mine()).toEqual({ gender: 'f', moveIn: soon });
    expect(useApp.getState().detailsAware).toBe(false);
    expect(writes()).toHaveLength(0);
  });

  it('the first time, uploads values that only existed on the device', async () => {
    useApp.setState({ me: { ...base, gender: 'f', moveIn: soon } });
    hydrate(dbProfile(null, null));
    expect(mine()).toEqual({ gender: 'f', moveIn: soon });
    expect(useApp.getState().detailsAware).toBe(true);
    await vi.waitFor(() => expect(writes()).toHaveLength(1));
    expect(writes()[0]).toMatchObject({ gender: 'f', move_in: soon });
  });

  it('the first time, prefers the database value field by field', async () => {
    useApp.setState({ me: { ...base, gender: 'f', moveIn: soon } });
    hydrate(dbProfile('m', null));
    expect(mine()).toEqual({ gender: 'm', moveIn: soon });
    await vi.waitFor(() => expect(writes()).toHaveLength(1));
    expect(writes()[0]).toMatchObject({ gender: 'm', move_in: soon });
  });

  it('afterwards the database wins, including empty, and nothing is uploaded', () => {
    useApp.setState({ me: { ...base, gender: 'f', moveIn: soon }, detailsAware: true });
    hydrate(dbProfile(null, later));
    expect(mine()).toEqual({ gender: undefined, moveIn: later });
    hydrate(dbProfile('m', null));
    expect(mine()).toEqual({ gender: 'm', moveIn: undefined });
    expect(writes()).toHaveLength(0);
  });

  it('a new device takes the database values without writing', () => {
    hydrate(dbProfile('f', soon));
    expect(mine()).toEqual({ gender: 'f', moveIn: soon });
    expect(writes()).toHaveLength(0);
  });

  it('never uploads the previous account\'s values', () => {
    useApp.setState({ owner: 'other', me: { ...base, gender: 'f', moveIn: soon }, detailsAware: true });
    useApp.getState().claim('u1', false);
    expect(useApp.getState().detailsAware).toBe(false);
    hydrate(dbProfile(null, null));
    expect(mine()).toEqual({ gender: undefined, moveIn: undefined });
    expect(writes()).toHaveLength(0);
  });
});

describe('search filters and flexible people', () => {
  const soonFilter = setMoveInMode(EMPTY_FILTERS, 'soon');
  const monthFilter = setMoveInMonth(EMPTY_FILTERS, 3);

  it('shows flexible people under a specific month and under "soon"', () => {
    expect(matchesSearch(base, soonFilter)).toBe(true);
    expect(matchesSearch(base, monthFilter)).toBe(true);
  });

  it('still narrows people who named a month', () => {
    expect(matchesSearch({ ...base, moveIn: later }, monthFilter)).toBe(true);
    expect(matchesSearch({ ...base, moveIn: later }, soonFilter)).toBe(false);
    expect(matchesSearch({ ...base, moveIn: soon }, monthFilter)).toBe(false);
  });

  it('the gender filter still hides people who did not say', () => {
    expect(matchesSearch(base, { ...monthFilter, gender: 'f' })).toBe(false);
  });
});

describe('after this device saved them', () => {
  it('does not upload a value that was cleared on another device', async () => {
    api.mockResolvedValue({ ok: true, details: true });
    useApp.getState().saveProfile({ ...base, gender: 'f', moveIn: soon });
    await vi.waitFor(() => expect(useApp.getState().detailsAware).toBe(true));
    api.mockClear();
    hydrate(dbProfile(null, null));
    expect(mine()).toEqual({ gender: undefined, moveIn: undefined });
    expect(writes()).toEqual([]);
  });

  it('keeps the values for upload when an older backend dropped them', async () => {
    api.mockResolvedValue({ ok: true });
    useApp.getState().saveProfile({ ...base, gender: 'f', moveIn: soon });
    await vi.waitFor(() => expect(writes()).toHaveLength(1));
    hydrate(dbProfile(null, null));
    expect(mine()).toEqual({ gender: 'f', moveIn: soon });
  });
});
