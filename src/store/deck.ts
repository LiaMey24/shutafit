import { passesHardFilters } from '../matching/hardFilters';
import { matchScore } from '../matching/score';
import type { Match, Message, Profile, SwipeDir } from '../types';

/** Pure helpers for the swipe deck, real-user matching and chat merging (no I/O). */

export interface Candidate {
  profile: Profile;
  score: number;
}

/** Demo + real profiles in one list: de-duplicated by id, never containing me (by auth id). */
export function mergePool(demo: Profile[], real: Profile[], myUid: string | null): Profile[] {
  const seen = new Set<string>();
  const out: Profile[] = [];
  for (const p of [...demo, ...real]) {
    if (p.id === 'me' || p.id === myUid || seen.has(p.id)) continue;
    seen.add(p.id);
    out.push(p);
  }
  return out;
}

/** Hard filter -> remove already swiped -> best score first. */
export function buildDeckFrom(pool: Profile[], me: Profile, swipes: Record<string, SwipeDir>): Candidate[] {
  return pool
    .filter((p) => !swipes[p.id] && passesHardFilters(me.filters, p.filters).ok)
    .map((profile) => ({ profile, score: matchScore(me, profile).total }))
    .sort((a, b) => b.score - a.score);
}

/** A like on a real user is mutual when they already liked me. */
export function isMutualLike(likedMe: string[], profileId: string): boolean {
  return likedMe.includes(profileId);
}

/** People I liked who liked me back, but with no match row yet. */
export function missingMatches(swipes: Record<string, SwipeDir>, likedMe: string[], matches: Match[]): string[] {
  const have = new Set(matches.map((m) => m.profileId));
  return likedMe.filter((id) => swipes[id] === 'like' && !have.has(id));
}

/** Union of local and database matches (newest first) plus the ids that are new to this device. */
export function mergeMatches(local: Match[], remote: Match[]): { matches: Match[]; added: string[] } {
  const have = new Set(local.map((m) => m.profileId));
  const added = remote.filter((m) => !have.has(m.profileId)).map((m) => m.profileId);
  const byId = new Map<string, Match>();
  for (const m of [...local, ...remote]) if (!byId.has(m.profileId)) byId.set(m.profileId, m);
  return { matches: [...byId.values()].sort((a, b) => b.createdAt - a.createdAt), added };
}

/** Union of two message lists by id, in time order. */
export function mergeMessages(local: Message[], remote: Message[]): Message[] {
  const byId = new Map<string, Message>();
  for (const m of [...local, ...remote]) if (!byId.has(m.id)) byId.set(m.id, m);
  return [...byId.values()].sort((a, b) => a.ts - b.ts);
}
