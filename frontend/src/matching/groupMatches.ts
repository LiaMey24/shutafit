import { MAX_GROUP_SIZE } from './group';

/** Two of my matches who also qualify with each other (from the server, which already checked each of them with me). */
export interface MatchPair {
  a: string;
  b: string;
  score: number;
}

export const MAX_GROUP_MATCHES = 10;

/**
 * Group matches: the largest sets of my matches in which every two qualify, so together with me every pair does.
 * At least two besides me (a group of three), at most MAX_GROUP_SIZE - 1. Ids in `exclude` (people I unmatched) are left out.
 */
export function groupMatches(pairs: MatchPair[], mine: string[]): string[][] {
  const allowed = new Set(mine);
  const next = new Map<string, Set<string>>();
  for (const { a, b } of pairs) {
    if (!allowed.has(a) || !allowed.has(b)) continue;
    (next.get(a) ?? next.set(a, new Set()).get(a)!).add(b);
    (next.get(b) ?? next.set(b, new Set()).get(b)!).add(a);
  }

  const size = MAX_GROUP_SIZE - 1;
  const found = new Map<string, string[]>();
  let steps = 0;
  // Bron–Kerbosch, stopping at a full group. The step limit keeps a very dense set of matches from freezing the screen.
  function grow(group: string[], candidates: string[], done: string[]) {
    if (++steps > 5000) return;
    if (group.length === size || (!candidates.length && !done.length)) {
      if (group.length >= 2) {
        const ids = [...group].sort();
        found.set(ids.join(), ids);
      }
      return;
    }
    let open = candidates;
    const closed = [...done];
    for (const id of candidates) {
      const near = next.get(id)!;
      grow([...group, id], open.filter((x) => near.has(x)), closed.filter((x) => near.has(x)));
      open = open.filter((x) => x !== id);
      closed.push(id);
    }
  }
  grow([], [...next.keys()].sort(), []);
  return [...found.values()];
}
