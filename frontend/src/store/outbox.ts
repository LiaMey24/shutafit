import { create } from 'zustand';
import type { Message, SwipeDir } from '../types';
import { lastWriteOk } from './safeStorage';

/**
 * Writes that are not in the database yet. They are sent strictly in order (a swipe needs its profile row,
 * a match needs its swipe row), one at a time, and removed only after success.
 * The list is kept in localStorage (shared by all tabs) and in memory (in case the storage is full or blocked).
 */
export type Write =
  | { kind: 'login'; name: string }
  /** A marker only: the current profile is read when it is sent (photos are big). */
  | { kind: 'profile' }
  | { kind: 'swipe'; profileId: string; dir: SwipeDir; matched: boolean; checkMutual: boolean; since?: number | null }
  | { kind: 'match'; profileId: string; since?: number | null }
  | { kind: 'message'; profileId: string; msg: Message; since?: number | null }
  /** `since: null` only for an unmatch that an earlier version kept on this device alone. */
  | { kind: 'unmatch'; profileId: string; since?: null };
/** `at` is the place in line; the login row goes first. */
type Entry = Write & { id: string; at: number };

export type SaveStatus = 'idle' | 'retrying' | 'profile-refused' | 'login-needed';
export const useOutbox = create<{ status: SaveStatus; refused: boolean }>()(() => ({ status: 'idle', refused: false }));
export const dismissRefused = () => useOutbox.setState({ refused: false });

export const OUTBOX_KEY = 'shutafit-outbox';
const FIRST_DELAY = 3000;
const MAX_DELAY = 60_000;
/** The server understood the request and will never accept it. */
const PERMANENT = [400, 403, 413];

// Injected, because cloud.ts and useApp.ts import this file.
let currentUser: () => string | null = () => null;
let send: (w: Write, owner: string) => Promise<unknown> = async () => {};
let reloadProfile = () => {};
let onDrained = () => {};
export function configureOutbox(c: { user?: typeof currentUser; send?: typeof send; reloadProfile?: () => void; onDrained?: () => void }) {
  currentUser = c.user ?? currentUser;
  send = c.send ?? send;
  reloadProfile = c.reloadProfile ?? reloadProfile;
  onDrained = c.onDrained ?? onDrained;
}

let owner: string | null = null;
let entries: Entry[] = [];
/** Ids that reached localStorage: when one is missing there later, another tab has sent or cleared it. */
const stored = new Set<string>();
/** Ids this tab is done with, in case removing them from localStorage failed. */
const gone = new Set<string>();
const waiting = new Map<string, (result: unknown) => void>();

let blocked: SaveStatus = 'idle';
let refusedProfile: string | null = null;
let hadUnsaved = false;
let writes = 0;
let lastError: unknown;
let lastAt = 0;
let fails = 0;
let timer: ReturnType<typeof setTimeout> | undefined;
/** Changes on every login/logout, so a request from before it cannot touch the new state. */
let epoch = 0;
let active = false;
let current: Promise<void> = Promise.resolve();

function load(): { owner: string; entries: Entry[] } | null {
  try {
    const saved = JSON.parse(localStorage.getItem(OUTBOX_KEY) ?? 'null');
    return saved && typeof saved.owner === 'string' && Array.isArray(saved.entries) ? saved : null;
  } catch {
    return null;
  }
}

/** Brings in what other tabs added or removed. */
function sync() {
  const saved = load();
  const shared = saved && saved.owner === owner ? saved.entries.filter((e) => !gone.has(e.id)) : [];
  const ids = new Set(shared.map((e) => e.id));
  entries = [...shared, ...entries.filter((e) => !ids.has(e.id) && !stored.has(e.id))].sort((a, b) => a.at - b.at);
  ids.forEach((id) => stored.add(id));
}

function save(next: Entry[]) {
  entries = next.sort((a, b) => a.at - b.at);
  const saved = load();
  // Another account signed in from another tab: its list is not ours to change.
  if (!owner || (saved && saved.owner !== owner)) return;
  // A profile marker is useless after a reload if the profile itself did not fit in the storage.
  const keep = entries.filter((e) => e.kind !== 'profile' || stored.has(e.id) || lastWriteOk());
  try {
    localStorage.setItem(OUTBOX_KEY, JSON.stringify({ owner, entries: keep }));
    keep.forEach((e) => stored.add(e.id));
  } catch {
    // Full or blocked: the list stays in memory.
  }
}

function drop(ids: string[]) {
  ids.forEach((id) => gone.add(id));
  save(entries.filter((e) => !gone.has(e.id)));
}

/** The login row alone is not a change the user made. */
const isChange = (e: Entry) => e.kind !== 'login';

function publish() {
  const has = entries.some(isChange);
  if (!entries.length) blocked = 'idle';
  useOutbox.setState({ status: has ? blocked : 'idle' });
  const drained = hadUnsaved && !has;
  hadUnsaved = has;
  if (drained) onDrained();
}

/** True while some of the user's changes are not in the database. */
export function hasUnsaved(): boolean {
  sync();
  return entries.some(isChange);
}

/** Grows with every change, to notice one that was made while data was loading. */
export const writeCount = () => writes;

/** True when the local data was left by another account. */
export function outboxOfOther(user: string): boolean {
  return [owner, load()?.owner].some((o) => !!o && o !== user);
}

/** True when `user` has changes that are not in the database, also before the outbox is opened for them. */
export function hasUnsavedOf(user: string): boolean {
  const saved = load();
  return (saved?.owner === user && saved.entries.some(isChange)) || (owner === user && entries.some(isChange));
}

/** Stops the current run: its request may still finish, but can no longer change anything here. */
function resetRun() {
  epoch++;
  active = false;
  clearTimeout(timer);
  blocked = 'idle';
  refusedProfile = null;
  fails = 0;
}

function removeStored() {
  try {
    localStorage.removeItem(OUTBOX_KEY);
  } catch {
    // Blocked storage: nothing to delete.
  }
}

/** Starts working for `user`, continuing with what they left unsaved. Another account's list is deleted. */
export function openOutbox(user: string) {
  resetRun();
  if (owner !== user) {
    entries = [];
    dismissRefused();
  }
  owner = user;
  if (load()?.owner !== user) removeStored();
  sync();
  save(entries); // Also records whose local data this is.
  publish();
}

/** Deletes all unsaved writes (demo reset). */
export function clearOutbox() {
  sync();
  waiting.clear();
  hadUnsaved = false;
  drop(entries.map((e) => e.id));
  dismissRefused();
  publish();
}

/** Sign out: deletes everything, including whose local data this was. */
export function closeOutbox() {
  resetRun();
  clearOutbox();
  if (load()?.owner === owner) removeStored();
  owner = null;
}

/** Queues a write and starts sending. Resolves with the server's answer once sent, or undefined if it was refused. */
export function addWrite(w: Write): Promise<unknown> {
  sync();
  const id = crypto.randomUUID();
  lastAt = Math.max(Date.now(), lastAt + 1, ...entries.map((e) => e.at + 1));
  // At most one login and one profile. The new one takes the old one's place in line under a new id,
  // so a request that is already on its way does not mark the newer data as saved.
  const old = w.kind === 'login' || w.kind === 'profile' ? entries.find((e) => e.kind === w.kind) : undefined;
  if (old) gone.add(old.id);
  if (w.kind !== 'login') writes++;
  if (w.kind === 'profile' && blocked === 'profile-refused') blocked = 'idle';
  save([...entries.filter((e) => e !== old), { ...w, id, at: w.kind === 'login' ? 0 : old?.at ?? lastAt }]);
  const result = new Promise<unknown>((resolve) => waiting.set(id, resolve));
  publish();
  void flush();
  return result;
}

/**
 * Queues a write and waits for the first attempt: rejects when the database has not accepted it (refused, failed, or
 * held back behind an earlier failure). The write stays in the list, so the banner reports it and it is retried.
 */
export async function saveNow(w: Write): Promise<void> {
  lastError = undefined;
  void addWrite(w);
  await flush();
  sync();
  if (entries.some((e) => e.kind === w.kind)) throw lastError ?? new Error('not saved yet');
}

/** People I unmatched whom the database has not heard about yet. */
export function queuedUnmatches(): Set<string> {
  sync();
  return new Set(entries.flatMap((e) => (e.kind === 'unmatch' ? [e.profileId] : [])));
}

/**
 * Forgets what is still waiting for a chat or a match with `profileId` that has ended. With my own unmatch still
 * waiting, only what was made before it: a later like belongs to the time after.
 */
export function dropWritesFor(profileId: string, kinds: ('swipe' | 'match' | 'message')[] = ['swipe', 'match', 'message']) {
  sync();
  const cut = entries.find((e) => e.kind === 'unmatch' && e.profileId === profileId)?.at ?? Infinity;
  const ids = entries
    .filter((e) => (e.kind === 'swipe' || e.kind === 'match' || e.kind === 'message') && kinds.includes(e.kind) && e.profileId === profileId && e.at < cut)
    .map((e) => e.id);
  if (!ids.length) return;
  for (const id of ids) {
    waiting.get(id)?.(undefined);
    waiting.delete(id);
  }
  drop(ids);
  publish();
}

function finish(e: Entry, result?: unknown) {
  waiting.get(e.id)?.(result);
  waiting.delete(e.id);
  sync();
  drop([e.id]);
}

/** Handles a failed send; returns true when sending can go on with the next entry. */
function failed(e: Entry, error: unknown): boolean {
  const status = (error as { status?: number } | null)?.status ?? 0;
  console.warn(`[cloud] saving ${e.kind} failed`, error);
  lastError = error;
  if (gone.has(e.id)) return true; // Dropped while it was on its way (see dropWritesFor).
  if (PERMANENT.includes(status)) {
    if (e.kind === 'profile') {
      sync();
      if (!entries.some((x) => x.id === e.id)) return true; // Saved again meanwhile: send the newer one.
      refusedProfile = e.id;
      blocked = 'profile-refused';
      return false;
    }
    if (isChange(e)) useOutbox.setState({ refused: true });
    finish(e);
    return true;
  }
  if (status === 401) {
    blocked = 'login-needed';
    return false;
  }
  blocked = 'retrying';
  timer = setTimeout(() => void flush(), Math.min(FIRST_DELAY * 2 ** fails++, MAX_DELAY));
  return false;
}

async function drain() {
  const mine = epoch;
  active = true;
  clearTimeout(timer);
  try {
    for (;;) {
      sync();
      const user = owner;
      const head = entries[0];
      if (!head || !user || user !== currentUser() || head.id === refusedProfile) return;
      const changedUser = () => mine !== epoch || user !== currentUser();
      try {
        const result = await send(head, user);
        if (changedUser()) return;
        fails = 0;
        finish(head, result);
      } catch (error) {
        if (changedUser() || !failed(head, error)) return;
      }
    }
  } finally {
    if (mine === epoch) {
      active = false;
      publish();
    }
  }
}

/** Sends everything that is waiting. Resolves when done or at the first failure (never rejects). */
export function flush(): Promise<void> {
  if (!active) current = drain();
  return current;
}

if (typeof window !== 'undefined') {
  const retry = () => {
    if (document.visibilityState === 'visible') void flush();
  };
  window.addEventListener('online', () => void flush());
  window.addEventListener('focus', retry);
  document.addEventListener('visibilitychange', retry);
  // Another tab changed the list. If it saved the profile, take that profile, so this tab never sends an older one.
  window.addEventListener('storage', (e) => {
    if (e.key !== OUTBOX_KEY || !owner) return;
    // Signed out or another account in another tab: what this tab holds is no longer the current user's, and must
    // not be written back over theirs. Start again from the current login.
    if (load()?.owner !== owner) return window.location.reload();
    const known = new Set(entries.map((x) => x.id));
    sync();
    if (entries.some((x) => x.kind === 'profile' && !known.has(x.id))) reloadProfile();
    publish();
  });
}
