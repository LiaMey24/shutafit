// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SEED_PROFILES } from '../data/seedProfiles';
import type { Profile } from '../types';

let mem: Record<string, string> = {};
let full = false;
globalThis.localStorage = {
  getItem: (k: string) => mem[k] ?? null,
  setItem: (k: string, v: string) => {
    if (full) throw new DOMException('full', 'QuotaExceededError');
    mem[k] = v;
  },
  removeItem: (k: string) => void delete mem[k],
} as unknown as Storage;

/** The fake backend: records the requests that were accepted, and fails when `answer` throws. */
const { api, session } = vi.hoisted(() => ({ api: vi.fn(), session: { user: null as { id: string; email: string; name: string } | null } }));
vi.mock('../lib/api', () => ({ api }));
vi.mock('../lib/neon', () => ({
  cloudConfigured: true,
  auth: { getSession: async () => ({ data: session.user && { session: {}, user: session.user } }), signOut: async () => void (session.user = null), signIn: { email: async () => {} } },
}));

type Body = Record<string, unknown> | undefined;
let sent: string[] = [];
let answer: (path: string, body: Body) => unknown = () => ({});
const fail = (status?: number) => {
  throw Object.assign(new Error('test'), { status });
};
const tick = () => vi.advanceTimersByTimeAsync(0);
const me: Profile = { ...SEED_PROFILES[0], id: 'me' };
const emptyState = { profile: null, swipes: [], matches: [], messages: [] };

/** A page load: fresh modules, same localStorage. */
async function load() {
  vi.resetModules();
  const outbox = await import('./outbox');
  const cloud = await import('./cloud');
  const { useApp } = await import('./useApp');
  const { useAuth } = await import('../auth/useAuth');
  const start = (user: string) => {
    outbox.openOutbox(user);
    cloud.setCloudUser(user);
  };
  return { ...outbox, ...cloud, useApp, useAuth, start, status: () => outbox.useOutbox.getState().status, refused: () => outbox.useOutbox.getState().refused };
}
const stored = () => JSON.parse(mem['shutafit-outbox'] ?? 'null') as { owner: string; entries: { kind: string }[] } | null;

beforeEach(() => {
  vi.useFakeTimers();
  vi.clearAllTimers(); // Retries left over from the previous test.
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  mem = {};
  full = false;
  sent = [];
  answer = () => ({});
  session.user = null;
  api.mockReset();
  api.mockImplementation(async (method: string, path: string, body: Body) => {
    const result = await answer(path, body);
    if (method !== 'GET') sent.push(path);
    return result;
  });
});

describe('outbox', () => {
  it('sends in order and stops at the first failure, then retries by itself', async () => {
    const t = await load();
    t.start('u1');
    t.useApp.setState({ me });
    answer = (path) => (path === '/swipes/a' ? fail(500) : {});
    void t.pushProfile();
    void t.pushSwipe('a', 'like', true);
    void t.pushMatch('a');
    await tick();
    expect(sent).toEqual(['/profile']);
    expect(t.status()).toBe('retrying');

    answer = () => ({});
    await vi.advanceTimersByTimeAsync(3000);
    expect(sent).toEqual(['/profile', '/swipes/a', '/matches/a']);
    expect(t.status()).toBe('idle');
    expect(stored()?.entries).toEqual([]);
  });

  it('shows nothing for saves that succeed, and grows the delay between retries', async () => {
    const t = await load();
    t.start('u1');
    const seen: string[] = [];
    t.useOutbox.subscribe((s) => seen.push(s.status));
    void t.pushMatch('a');
    await tick();
    expect(new Set(seen)).toEqual(new Set(['idle']));

    api.mockClear();
    answer = () => fail();
    void t.pushMatch('b');
    await tick();
    await vi.advanceTimersByTimeAsync(3000);
    expect(api).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(5000);
    expect(api).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(1000);
    expect(api).toHaveBeenCalledTimes(3);
  });

  it('resolves a swipe with `late` even when it was sent only on a retry', async () => {
    const t = await load();
    t.start('u1');
    answer = () => fail(503);
    const late = t.pushSwipe('a', 'like', false, true);
    await tick();
    answer = () => ({ late: true });
    await t.flush();
    expect(await late).toBe(true);
  });

  it('drops a refused action, tells the user and goes on', async () => {
    const t = await load();
    t.start('u1');
    answer = (path) => (path === '/swipes/a' ? fail(403) : {});
    void t.pushSwipe('a', 'like', false);
    void t.pushSwipe('b', 'like', false);
    await tick();
    expect(sent).toEqual(['/swipes/b']);
    expect(t.refused()).toBe(true);
    expect(t.hasUnsaved()).toBe(false);
    t.dismissRefused();
    expect(t.refused()).toBe(false);
  });

  it('keeps a refused profile, blocks the rest, and goes on after a new save', async () => {
    const t = await load();
    t.start('u1');
    answer = (path) => (path === '/profile' ? fail(400) : {});
    t.useApp.getState().saveProfile(me);
    void t.pushSwipe('a', 'like', false);
    await tick();
    expect(t.status()).toBe('profile-refused');
    api.mockClear();
    await vi.advanceTimersByTimeAsync(300_000);
    await t.flush();
    expect(api).not.toHaveBeenCalled();

    answer = () => ({});
    t.useApp.getState().saveProfile({ ...me, name: 'חדש' });
    await tick();
    expect(sent).toEqual(['/profile', '/swipes/a']);
    expect(t.status()).toBe('idle');
  });

  it('sends the profile again when it was saved while on its way', async () => {
    const t = await load();
    t.start('u1');
    const names: unknown[] = [];
    let release = () => {};
    answer = (path, body) => {
      if (path !== '/profile') return {};
      names.push(body?.name);
      return names.length === 1 ? new Promise((r) => (release = () => r({}))) : {};
    };
    t.useApp.getState().saveProfile({ ...me, name: 'one' });
    void t.pushSwipe('a', 'like', false);
    t.useApp.getState().saveProfile({ ...me, name: 'two' });
    t.useApp.getState().saveProfile({ ...me, name: 'three' });
    release();
    await tick();
    expect(names).toEqual(['one', 'three']);
    expect(sent).toEqual(['/profile', '/profile', '/swipes/a']);
  });

  it('keeps everything on 401 without a timer, until asked', async () => {
    const t = await load();
    t.start('u1');
    answer = () => fail(401);
    void t.pushMatch('a');
    await tick();
    expect(t.status()).toBe('login-needed');
    await vi.advanceTimersByTimeAsync(300_000);
    expect(api).toHaveBeenCalledTimes(1);
    answer = () => ({});
    await t.flush();
    expect(sent).toEqual(['/matches/a']);
  });

  it('survives a reload, with a failed login row first', async () => {
    let t = await load();
    t.start('u1');
    answer = () => fail(500);
    void t.pushMessage('a', { id: 'm1', from: 'me', text: 'hi', ts: 1 });
    void t.registerLogin('x');
    await tick();
    t = await load();
    answer = () => ({});
    t.start('u1');
    await t.flush();
    expect(sent).toEqual(['/me', '/messages']);
  });

  it('works from memory when the storage is full', async () => {
    const t = await load();
    t.start('u1');
    answer = () => fail(500);
    full = true;
    void t.pushMatch('a');
    void t.pushMatch('b');
    await tick();
    answer = () => ({});
    await t.flush();
    await t.flush();
    expect(sent).toEqual(['/matches/a', '/matches/b']);
  });

  it('two tabs share the list without erasing each other', async () => {
    const a = await load();
    a.start('u1');
    const b = await load();
    b.start('u1');
    answer = () => fail(500);
    void a.pushMatch('a');
    void b.pushMatch('b');
    await tick();
    expect(stored()?.entries).toHaveLength(2);
    answer = () => ({});
    await a.flush();
    await b.flush();
    expect(sent).toEqual(['/matches/a', '/matches/b']);
  });

  it('never sends one account\'s changes as another, also when the account changes mid-request', async () => {
    const t = await load();
    t.start('u1');
    let release = () => {};
    answer = () => new Promise((r) => (release = () => r({})));
    void t.pushMatch('a');
    void t.pushMatch('b');
    t.setCloudUser('u2');
    release();
    await tick();
    expect(sent).toEqual(['/matches/a']); // The one that had already left.
    await t.flush();
    expect(api).toHaveBeenCalledTimes(1);

    answer = () => ({});
    t.openOutbox('u2');
    await t.flush();
    expect(t.hasUnsaved()).toBe(false);
    expect(api).toHaveBeenCalledTimes(1);
  });
});

describe('a save that waits for the database (onboarding)', () => {
  it('resolves once the database accepted the profile', async () => {
    const t = await load();
    t.start('u1');
    await expect(t.useApp.getState().saveProfileChecked(me)).resolves.toBeUndefined();
    expect(sent).toEqual(['/profile']);
  });

  it.each([500, 400, 401])('rejects on %i and keeps the write', async (status) => {
    const t = await load();
    t.start('u1');
    answer = () => fail(status);
    await expect(t.useApp.getState().saveProfileChecked(me)).rejects.toThrow('test');
    expect(t.useApp.getState().me).toEqual(me);
    expect(stored()?.entries.map((e) => e.kind)).toEqual(['profile']);
  });

  it('rejects when an earlier write is stuck, and sends both later', async () => {
    const t = await load();
    t.start('u1');
    answer = () => fail(500);
    void t.pushMatch('a');
    await tick();
    await expect(t.useApp.getState().saveProfileChecked(me)).rejects.toThrow();
    answer = () => ({});
    await t.flush();
    expect(sent).toEqual(['/matches/a', '/profile']);
  });

  it('a languages change stays marked until the queued profile arrives, also after a reload', async () => {
    let t = await load();
    t.start('u1');
    answer = () => fail(500);
    await expect(t.useApp.getState().saveProfileChecked({ ...me, languages: ['ru'] })).rejects.toThrow();
    expect(t.useApp.getState().languagesDirty).toBe(true);

    t = await load();
    expect(t.useApp.getState().languagesDirty).toBe(true);
    const bodies: Body[] = [];
    answer = (_path, body) => (bodies.push(body), {});
    t.start('u1');
    await t.flush();
    expect(bodies.map((b) => b?.languages)).toEqual([['ru']]);
    expect(t.useApp.getState().languagesDirty).toBe(false);
  });
});

describe('login and logout', () => {
  const user = (id: string) => ({ id, email: `${id}@example.test`, name: id });
  const serverDown = (path: string) => (path === '/state' ? emptyState : path === '/social' ? { others: [], likedMe: [], matches: [] } : fail(500));
  const serverUp = (path: string) => (path === '/state' ? { ...emptyState, swipes: [{ to_profile_id: 'fromDb', direction: 'like' }] } : serverSocial(path));
  const serverSocial = (path: string) => (path === '/social' ? { others: [], likedMe: [], matches: [] } : {});

  async function withUnsavedSwipe() {
    const t = await load();
    session.user = user('u1');
    answer = (path) => (path === '/state' ? emptyState : serverSocial(path));
    await t.useAuth.getState().init();
    answer = serverDown;
    t.useApp.setState({ swipes: { mine: 'like' } });
    void t.pushSwipe('mine', 'like', false);
    await tick();
    expect(t.status()).toBe('retrying');
    sent = [];
  }

  it('keeps local data while writes are pending, and loads the database copy once they are saved', async () => {
    await withUnsavedSwipe();
    const t = await load();
    await t.useAuth.getState().init();
    expect(t.useAuth.getState().status).toBe('in');
    expect(t.useApp.getState().swipes).toEqual({ mine: 'like' });
    expect(t.status()).toBe('retrying');

    answer = serverUp;
    await vi.advanceTimersByTimeAsync(3000);
    expect(sent).toEqual(['/me', '/swipes/mine']);
    expect(t.useApp.getState().swipes).toEqual({ fromDb: 'like' });
  });

  it('does not apply a copy that was loaded while something changed', async () => {
    const t = await load();
    session.user = user('u1');
    let loads = 0;
    answer = (path) => {
      if (path === '/state' && ++loads === 1) void t.pushSwipe('new', 'like', false);
      return serverUp(path);
    };
    await t.useAuth.getState().init();
    expect(loads).toBe(2);
  });

  it('another account starts clean: nothing is uploaded or shown', async () => {
    await withUnsavedSwipe();
    const t = await load();
    t.useApp.setState({ me });
    session.user = user('u2');
    answer = (path) => (path === '/state' ? emptyState : serverSocial(path));
    await t.useAuth.getState().init();
    expect(sent).toEqual(['/me']);
    expect(t.useApp.getState().me).toBeNull();
    expect(t.useApp.getState().swipes).toEqual({});
    expect(stored()).toEqual({ owner: 'u2', entries: [] });
  });

  it('uploads a profile that was created before the login', async () => {
    const t = await load();
    t.useApp.setState({ me });
    session.user = user('u1');
    answer = (path) => (path === '/state' ? emptyState : serverSocial(path));
    await t.useAuth.getState().init();
    expect(sent).toEqual(['/me', '/profile']);
    expect(t.useApp.getState().me?.name).toBe(me.name);
  });

  it('a slow network does not hold the login for long', async () => {
    const t = await load();
    t.useApp.setState({ me });
    session.user = user('u1');
    answer = () => new Promise(() => {});
    void t.useAuth.getState().init();
    await vi.advanceTimersByTimeAsync(8000);
    expect(t.useAuth.getState().status).toBe('in');
  });

  it('asks before signing out with unsaved changes', async () => {
    await withUnsavedSwipe();
    const t = await load();
    await t.useAuth.getState().init();
    expect(await t.useAuth.getState().signOut()).toBe(false); // the screen asks, in a dialog
    expect(t.useAuth.getState().status).toBe('in');
    expect(t.hasUnsaved()).toBe(true);
    expect(await t.useAuth.getState().signOut(true)).toBe(true);
    expect(stored()).toBeNull();
    expect(t.useApp.getState().swipes).toEqual({});
  });

  it('logging in again as the same user sends what was kept', async () => {
    await withUnsavedSwipe();
    const t = await load();
    await t.useAuth.getState().init();
    t.useAuth.getState().loginAgain();
    expect(t.useAuth.getState().status).toBe('out');
    answer = serverUp;
    await t.useAuth.getState().init();
    expect(sent).toEqual(['/me', '/swipes/mine']);
  });

  /** The session ended without a logout; the person then types their password on the login screen. */
  async function passwordLogin(id: string) {
    const t = await load();
    session.user = user(id);
    answer = (path) => (path === '/state' ? emptyState : serverSocial(path));
    await t.useAuth.getState().signIn('x@example.test', 'x');
    return t;
  }

  // `owner` null: the data was saved before owners were recorded.
  it.each(['u1', null])('an expired session with unsaved changes, data owner %s: a password login keeps and sends them', async (owner) => {
    await withUnsavedSwipe();
    const before = await load();
    before.useApp.setState({ owner, me });
    sent = [];
    const t = await passwordLogin('u1');
    expect(sent).toEqual(['/me', '/swipes/mine', '/profile']);
    expect(t.useApp.getState()).toMatchObject({ owner: 'u1', me: { name: me.name } });
  });

  it("clearing another account's data never deletes this account's unsaved writes", async () => {
    await withUnsavedSwipe();
    const before = await load();
    before.useApp.setState({ owner: 'u0', me }); // e.g. written back by a tab that was still open
    sent = [];
    const t = await passwordLogin('u1');
    expect(sent).toEqual(['/me', '/swipes/mine']);
    expect(t.useApp.getState()).toMatchObject({ owner: 'u1', me: null });
  });

  it('a different user after an expired session with unsaved changes gets and sends none of it', async () => {
    await withUnsavedSwipe();
    const before = await load();
    before.useApp.setState({ me });
    sent = [];
    const t = await passwordLogin('u2');
    expect(sent).toEqual(['/me']);
    expect(t.useApp.getState()).toMatchObject({ owner: 'u2', me: null, swipes: {} });
    expect(stored()).toEqual({ owner: 'u2', entries: [] });
  });
});

describe('unmatching with writes still waiting', () => {
  it('sends the waiting swipe before the unmatch, so there is a match to end, and drops the unsent message', async () => {
    const t = await load();
    t.start('u1');
    answer = () => fail(500);
    t.useApp.setState({ me, matches: [{ profileId: 'a', createdAt: 1 }] });
    void t.pushSwipe('a', 'like', true);
    t.useApp.getState().sendMessage('a', 'hi');
    await tick();
    t.useApp.getState().unmatch('a');
    await tick();
    answer = () => ({});
    await t.flush();
    expect(sent).toEqual(['/swipes/a', '/unmatch/a']);
    expect(t.hasUnsaved()).toBe(false);
  });
});
