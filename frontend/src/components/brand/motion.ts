import { CIRCUIT_MS, DOCK_MS, RECEDE_MS, REVEAL_MS, TAIL_STOP_MS, TRACK_PATH } from './geometry';

export const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
export const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);
export const smoothstep = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/**
 * Length of the moving stream: between 20 % and 46 % of the track (reference formula from the brand spec).
 * `t` is elapsed time divided by one circuit (1550 ms).
 */
export function streamSpan(length: number, t: number): number {
  return length * (0.33 + 0.13 * Math.sin(t * Math.PI * 2));
}

/** Position of the head along the track for elapsed ms: one clockwise circuit every CIRCUIT_MS. */
export function headDistance(length: number, elapsedMs: number): number {
  const t = elapsedMs / CIRCUIT_MS;
  return (t - Math.floor(t)) * length;
}

export interface Pt {
  x: number;
  y: number;
}

/** The track sampled at equal arc-length steps (closed loop: the last point equals the first). */
export interface TrackTable {
  length: number;
  points: Pt[];
}

const TABLE_STEPS = 720;
let cached: TrackTable | null = null;

/** Samples the real curved track once (works on a detached SVG path element, no layout needed). */
export function trackTable(): TrackTable {
  if (cached) return cached;
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('d', TRACK_PATH);
  const length = path.getTotalLength();
  const points: Pt[] = [];
  for (let i = 0; i <= TABLE_STEPS; i++) {
    const p = path.getPointAtLength((i / TABLE_STEPS) * length);
    points.push({ x: p.x, y: p.y });
  }
  cached = { length, points };
  return cached;
}

/** Point at a distance along the (looping) track, interpolated from the table. */
export function pointAt(table: TrackTable, distance: number): Pt {
  const n = table.points.length - 1;
  const d = ((distance % table.length) + table.length) % table.length;
  const f = (d / table.length) * n;
  const i = Math.floor(f);
  const k = f - i;
  const a = table.points[i];
  const b = table.points[Math.min(i + 1, n)];
  return { x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k) };
}

/** SVG path data of the stream: `samples` points from tail to head (round caps/joins are set on the stroke). */
export function streamPath(table: TrackTable, head: number, span: number, samples = 65): string {
  const tail = head - span;
  let d = '';
  for (let i = 0; i < samples; i++) {
    const p = pointAt(table, tail + (span * i) / (samples - 1));
    d += `${i === 0 ? 'M' : 'L'}${p.x.toFixed(2)} ${p.y.toFixed(2)}`;
  }
  return d;
}

/** Stream length at the moment the app becomes ready (fraction of the track: 0.20 .. 0.46). */
const spanAt = (length: number, elapsedMs: number) => streamSpan(length, elapsedMs / CIRCUIT_MS);

/**
 * Leading and trailing edge of the liquid as unwrapped distances along the (looping) track.
 * While loading the stream is exactly the reference stream. After `readyMs` the head keeps its constant speed;
 * the tail keeps the speed it had at that instant and eases to a stop over TAIL_STOP_MS (velocity falls
 * smoothly (quadratically) to zero, so there is no jump in position or speed). The stream is full once head - tail reaches
 * the whole track.
 */
export function liquidEdges(length: number, elapsedMs: number, readyMs: number | null): { head: number; tail: number } {
  const v = length / CIRCUIT_MS; // head speed, units per ms
  const head = v * elapsedMs;
  if (readyMs === null || elapsedMs <= readyMs) return { head, tail: head - spanAt(length, elapsedMs) };
  const tail0 = v * readyMs - spanAt(length, readyMs);
  const vt = tailSpeed(length, readyMs);
  const s = Math.min(elapsedMs - readyMs, TAIL_STOP_MS);
  return { head, tail: tail0 + ((vt * TAIL_STOP_MS) / 3) * (1 - Math.pow(1 - s / TAIL_STOP_MS, 3)) };
}

/** Speed of the tail (units per ms) in the loading stream at a given time. */
function tailSpeed(length: number, elapsedMs: number): number {
  const v = length / CIRCUIT_MS;
  const spanRate = ((length * 0.13 * 2 * Math.PI) / CIRCUIT_MS) * Math.cos((elapsedMs / CIRCUIT_MS) * Math.PI * 2);
  return v - spanRate;
}

/** Milliseconds after ready until the stream has grown to the whole track (the heart is full). */
export function fillDuration(length: number, readyMs: number): number {
  const v = length / CIRCUIT_MS;
  const gap = length - spanAt(length, readyMs); // still to be gained by the head
  return (gap + (tailSpeed(length, readyMs) * TAIL_STOP_MS) / 3) / v;
}

/** Worst case of fillDuration over the whole loading cycle (used for the preview scrubber range). */
export function maxFillDuration(length: number): number {
  let max = 0;
  for (let ms = 0; ms < CIRCUIT_MS; ms += 5) max = Math.max(max, fillDuration(length, ms));
  return max;
}

/**
 * Values of the completion sequence, `c` = ms since the app became ready, `fillMs` = fillDuration() for the
 * moment it became ready.   liquid fills (fillMs) → dock (1000) → recede (550)
 */
export interface Completion {
  /** 0..1 how far the stream has grown towards the full heart. */
  fill: number;
  /** 1 = house cutout open, 0 = closed. */
  house: number;
  /** 0..1 progress of the heart shrinking and moving onto the i. */
  dock: number;
  /** 0..1 how visible the wordmark is. */
  word: number;
  /** 0..1 progress of the final recession (scale down + fade). */
  recede: number;
  done: boolean;
}

export const completionTotal = (fillMs: number) => fillMs + REVEAL_MS + DOCK_MS + RECEDE_MS;

export function completion(c: number, fillMs: number): Completion {
  const fill = clamp01(c / fillMs);
  const dockRaw = clamp01((c - fillMs - REVEAL_MS) / DOCK_MS);
  const dock = easeInOutCubic(dockRaw);
  const recede = clamp01((c - fillMs - REVEAL_MS - DOCK_MS) / RECEDE_MS);
  return {
    fill,
    house: 1 - smoothstep(0, 0.65, dockRaw),
    dock,
    word: smoothstep(0.35, 1, dockRaw),
    recede,
    done: c >= completionTotal(fillMs),
  };
}
