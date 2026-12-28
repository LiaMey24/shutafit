/** Two of my matches who also qualify with each other (from the server, which already checked each of them with me). */
export interface MatchPair {
  a: string;
  b: string;
  score: number;
}

/**
 * The group match: me and the two of my matches that make the strongest group of three (highest average over its three
 * pairs). `mine` maps each current match to my score with them; someone I unmatched is not in it. null when no two qualify.
 */
export function strongestTrio(pairs: MatchPair[], mine: Map<string, number>): [string, string] | null {
  let best: [string, string] | null = null;
  let top = -1;
  // A stable order, so that equal groups do not take turns on screen.
  for (const { a, b, score } of [...pairs].sort((x, y) => `${x.a} ${x.b}`.localeCompare(`${y.a} ${y.b}`))) {
    const withA = mine.get(a);
    const withB = mine.get(b);
    if (withA === undefined || withB === undefined) continue;
    const total = score + withA + withB;
    if (total > top) {
      top = total;
      best = [a, b];
    }
  }
  return best;
}
