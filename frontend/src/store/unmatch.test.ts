// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SEED_PROFILES } from '../data/seedProfiles';
import type { Message, Profile } from '../types';

let mem: Record<string, string> = {};
globalThis.localStorage = { getItem: (k: string) => mem[k] ?? null, setItem: (k: string, v: string) => void (mem[k] = v), removeItem: (k: string) => void delete mem[k] } as unknown as Storage;

const { api } = vi.hoisted(() => ({ api: vi.fn() }));
vi.mock('../lib/api', () => ({ api }));
vi.mock('../lib/neon', () => ({ cloudConfigured: false, auth: {} }));

type Body = Record<string, unknown> | undefined;
let sent: [string, Body][] = [];
let answer: (path: string) => unknown = () => ({});
const tick = () => vi.advanceTimersByTimeAsync(0);

const me: Profile = { ...SEED_PROFILES[0], id: 'me' };
const other: Profile = { ...SEED_PROFILES[1], id: 'u-b' };
const chat: Message[] = [{ id: 'm1', from: 'me', text: 'old', ts: 1 }];
const matched = { me, others: [other], swipes: { 'u-b': 'like' as const }, likedMe: ['u-b'], matches: [{ profileId: 'u-b', createdAt: 1 }], messages: { 'u-b': chat }, seenMatches: ['u-b'] };
/** What /social says while the two are matched. */
const still = { others: [other], likedMe: ['u-b'], matches: [{ profileId: 'u-b', createdAt: 1 }], swipes: { 'u-b': 'like' as const }, unmatches: {} };
const ended = { others: [other], likedMe: [], matches: [], swipes: {}, unmatches: { 'u-b': 1000 } };
const unmatchedAt = () => ({ at: new Date(1000).toISOString() });
const fail = (status: number) => {
  throw Object.assign(new Error('test'), { status });
};

/** A page load: fresh modules, same localStorage. `online`: logged in. */
async function load(online = true) {
  vi.resetModules();
  const outbox = await import('./outbox');
  const cloud = await import('./cloud');
  const { useApp } = await import('./useApp');
  if (online) {
    outbox.openOutbox('u-a');
    cloud.setCloudUser('u-a');
  }
  return { ...outbox, ...cloud, useApp, state: () => useApp.getState() };
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.clearAllTimers();
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  mem = {};
  sent = [];
  answer = () => ({});
  api.mockReset();
  api.mockImplementation(async (_method: string, path: string, body: Body) => {
    const result = await answer(path);
    sent.push([path, body]);
    return result;
  });
});

const gone = (s: { matches: unknown[]; messages: Record<string, unknown>; swipes: Record<string, unknown>; likedMe: string[]; pendingMatchId: string | null }) => {
  expect(s.matches).toEqual([]);
  expect(s.messages['u-b']).toBeUndefined();
  expect(s.swipes['u-b']).toBeUndefined();
  expect(s.likedMe).toEqual([]);
  expect(s.pendingMatchId).toBeNull();
};

describe('unmatch', () => {
  it('stays unmatched while the database has not heard of it, also with a backend that lacks the route', async () => {
    const t = await load();
    t.useApp.setState(matched);
    answer = () => fail(404);
    t.state().unmatch('u-b');
    await tick();
    gone(t.state());
    expect([...t.queuedUnmatches()]).toEqual(['u-b']);

    t.state().applySocial(still);
    gone(t.state());

    answer = unmatchedAt;
    await vi.advanceTimersByTimeAsync(3000);
    expect(sent.map(([path]) => path)).toEqual(['/unmatch/u-b']);
    expect(t.state().unmatchApplied).toEqual({ 'u-b': 1000 });

    // An answer to a request made before the unmatch arrives late: it changes nothing.
    t.state().applySocial(still);
    gone(t.state());
  });

  it('a like made after my own unmatch stays, and both matching again gives an empty chat', async () => {
    const t = await load();
    t.useApp.setState(matched);
    answer = unmatchedAt;
    t.state().unmatch('u-b');
    await tick();
    expect(t.state().swipe('u-b', 'like')).toBe(false); // their like was cleared
    t.state().applySocial({ ...ended, swipes: { 'u-b': 'like' } });
    expect(t.state().swipes).toEqual({ 'u-b': 'like' });
    await tick();
    expect(sent[1][1]).toMatchObject({ since: new Date(1000).toISOString() });

    t.state().applySocial({ ...ended, swipes: { 'u-b': 'like' }, likedMe: ['u-b'], matches: [{ profileId: 'u-b', createdAt: 2000 }] });
    expect(t.state().matches).toEqual([{ profileId: 'u-b', createdAt: 2000 }]);
    expect(t.state().messages['u-b']).toBeUndefined();
  });

  it("applies the other side's unmatch once, and drops what was still waiting for that chat", async () => {
    const t = await load();
    t.useApp.setState({ ...matched, pendingMatchId: 'u-b' });
    answer = () => fail(500);
    t.state().sendMessage('u-b', 'unsent');
    void t.pushSwipe('u-c', 'pass', false);
    await tick();

    t.state().applySocial(ended);
    gone(t.state());
    expect(t.state().seenMatches).toEqual([]);
    answer = () => ({});
    await t.flush();
    expect(sent.map(([path]) => path)).toEqual(['/swipes/u-c']);
    expect(t.useOutbox.getState().refused).toBe(false);

    // I swipe them again; the same record, seen again, must not take that back.
    t.state().swipe('u-b', 'like');
    t.state().applySocial({ ...ended, swipes: { 'u-b': 'like' } });
    expect(t.state().swipes['u-b']).toBe('like');
  });

  it('a match made again before this device learned of the unmatch starts empty', async () => {
    const t = await load();
    t.useApp.setState(matched);
    t.state().applySocial({ ...still, matches: [{ profileId: 'u-b', createdAt: 5000 }], unmatches: { 'u-b': 1000 } });
    expect(t.state().matches).toEqual([{ profileId: 'u-b', createdAt: 5000 }]);
    expect(t.state().messages['u-b']).toBeUndefined();
    expect(t.state().pendingMatchId).toBe('u-b');
    expect(t.state().swipes['u-b']).toBe('like');
  });

  it('keeps what a fresh device was just given by the database', async () => {
    const t = await load();
    const given = { matches: [{ profileId: 'u-b', createdAt: 5000 }], messages: { 'u-b': chat }, swipes: { 'u-b': 'like' as const }, likedMe: ['u-b'], others: [other] };
    t.state().hydrate({ ...given, me: null, unmatches: { 'u-b': 1000 } });
    t.state().applySocial({ ...still, matches: given.matches, unmatches: { 'u-b': 1000 } });
    expect(t.state()).toMatchObject(given);
  });

  it('does not show a match that a late swipe answer reports after the unmatch', async () => {
    const t = await load();
    t.useApp.setState({ ...matched, swipes: {}, matches: [], likedMe: [] });
    let release = () => {};
    answer = (path) => (path.startsWith('/swipes') ? new Promise((r) => (release = () => r({ late: true }))) : unmatchedAt());
    t.state().swipe('u-b', 'like');
    t.useApp.setState({ matches: [{ profileId: 'u-b', createdAt: 1 }] }); // the refresh found it first
    t.state().unmatch('u-b');
    release();
    await tick();
    expect(t.state().matches).toEqual([]);
  });

  it('sends the unmatches an earlier version kept on the device, once', async () => {
    const t = await load();
    t.useApp.setState({ unmatched: ['u-b', 'd21', 'd3'], swipes: { 'u-b': 'like', d3: 'like', d4: 'pass' } });
    t.state().sendOldUnmatches();
    t.state().sendOldUnmatches();
    expect(t.state().unmatched).toEqual([]);
    expect(t.state().swipes).toEqual({ d4: 'pass' });
    await tick();
    expect(sent).toEqual([
      ['/unmatch/u-b', { since: null }],
      ['/unmatch/d3', { since: null }],
    ]);
  });

  it('works the same offline, and restoring the sample profile does not bring the chat back', async () => {
    const t = await load(false);
    t.state().loadDemoProfile();
    t.useApp.setState({ swipes: { d1: 'like' }, likedMe: ['d1'] });
    expect(t.state().messages.d1).toBeDefined();
    t.state().unmatch('d1');
    expect(t.state().swipes.d1).toBeUndefined(); // back in Discover
    expect(t.state().likedMe).toEqual([]);
    t.state().loadDemoProfile();
    expect(t.state().matches.some((m) => m.profileId === 'd1')).toBe(false);
    expect(t.state().messages.d1).toBeUndefined();
    expect(sent).toEqual([]);
  });
});
