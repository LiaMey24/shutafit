import { useEffect } from 'react';
import { useAuth } from '../auth/useAuth';
import { cloudUser, loadIncoming, loadSocial } from './cloud';
import { isRealUser, useApp } from './useApp';

/** Refresh interval for other users / likes / matches, and for an open real-user chat. */
export const SOCIAL_POLL_MS = 15000;
export const CHAT_POLL_MS = 3000;

let inFlight = false;

/** Reloads other real users, who liked me and my matches from the database. Safe to call often. */
export async function refreshSocial() {
  const uid = cloudUser();
  if (!uid || inFlight) return;
  inFlight = true;
  try {
    const { unmatched, unmatchedAt } = useApp.getState();
    const social = await loadSocial(uid);
    if (cloudUser() !== uid) return; // logged out, or another account, while loading
    // An unmatch made meanwhile: this answer may still hold that match. The next refresh is up to date.
    if (useApp.getState().unmatched !== unmatched || useApp.getState().unmatchedAt !== unmatchedAt) return;
    useApp.getState().applySocial(social);
    // Pick up messages from matched real users (open chats poll faster on their own).
    await Promise.all(useApp.getState().matches.map((m) => refreshChat(m.profileId)));
  } catch (e) {
    console.warn('[cloud] refresh failed', e);
  } finally {
    inFlight = false;
  }
}

/** Fetches new messages from one real user and merges them into the thread. */
export async function refreshChat(profileId: string) {
  const uid = cloudUser();
  if (!uid || !isRealUser(profileId)) return;
  try {
    const incoming = await loadIncoming(profileId);
    if (cloudUser() !== uid) return;
    useApp.getState().receiveMessages(profileId, incoming);
  } catch (e) {
    console.warn('[cloud] chat refresh failed', e);
  }
}

const RETRY_MS = 3000;
const MAX_RETRY_MS = 60_000;

/** While a profile change is unsaved: sends it again with growing pauses, and when the connection or tab comes back. */
export function useProfileRetry() {
  const status = useAuth((s) => s.status);
  // A refused change is not sent again by itself: the server would refuse it again.
  const waiting = useApp((s) => s.profileDirty && s.saveProblem !== null && s.saveProblem !== 'refused');
  useEffect(() => {
    if (status !== 'in' || !waiting) return;
    const retry = () => useApp.getState().retryProfile();
    let delay = RETRY_MS;
    let timer = 0;
    const schedule = () => {
      timer = window.setTimeout(() => {
        retry();
        delay = Math.min(delay * 2, MAX_RETRY_MS);
        schedule();
      }, delay);
    };
    schedule();
    window.addEventListener('online', retry);
    window.addEventListener('focus', retry);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('online', retry);
      window.removeEventListener('focus', retry);
    };
  }, [status, waiting]);
}

/** While logged in: refresh now, every SOCIAL_POLL_MS, and when the tab becomes visible again. */
export function useSocialSync() {
  const status = useAuth((s) => s.status);
  const hasUser = useAuth((s) => !!s.user);
  useEffect(() => {
    if (status !== 'in' || !hasUser) return;
    void refreshSocial();
    const tick = () => {
      if (document.visibilityState === 'visible') void refreshSocial();
    };
    const timer = window.setInterval(tick, SOCIAL_POLL_MS);
    document.addEventListener('visibilitychange', tick);
    window.addEventListener('focus', tick);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', tick);
      window.removeEventListener('focus', tick);
    };
  }, [status, hasUser]);
}
