// @vitest-environment node
import { beforeEach, expect, it } from 'vitest';
import { SEED_PROFILES } from '../data/seedProfiles';

const mem: Record<string, string> = {};
globalThis.localStorage = { getItem: (k: string) => mem[k] ?? null, setItem: (k: string, v: string) => void (mem[k] = v), removeItem: (k: string) => void delete mem[k] } as unknown as Storage;

const { useApp } = await import('./useApp');
const data = {
  me: { ...SEED_PROFILES[0], id: 'me' },
  messages: { 'u-x': [{ id: '1', from: 'u-x', text: 'private', ts: 1 }] },
  matches: [{ profileId: 'u-x', createdAt: 1 }],
  unmatched: ['u-y'],
};
const claim = (userId: string, resumed: boolean) => useApp.getState().claim(userId, resumed);

beforeEach(() => {
  useApp.getState().reset();
  useApp.setState(data);
});

it('keeps my own data, with or without a new login', () => {
  useApp.setState({ owner: 'a' });
  claim('a', true);
  claim('a', false);
  expect(useApp.getState()).toMatchObject({ ...data, owner: 'a' });
});

it("clears another account's data, however the session started", () => {
  for (const resumed of [true, false]) {
    useApp.setState({ ...data, owner: 'a' });
    claim('b', resumed);
    expect(useApp.getState()).toMatchObject({ owner: 'b', me: null, messages: {}, matches: [], unmatched: [] });
  }
});

it('data saved before owners were recorded: kept in an open session, cleared after a password login', () => {
  claim('a', true);
  expect(useApp.getState()).toMatchObject({ ...data, owner: 'a' });
  useApp.setState({ ...data, owner: null });
  claim('a', false);
  expect(useApp.getState()).toMatchObject({ owner: 'a', me: null, messages: {} });
});

it('a logout forgets the owner', () => {
  useApp.setState({ owner: 'a' });
  useApp.getState().reset();
  expect(useApp.getState().owner).toBeNull();
});
