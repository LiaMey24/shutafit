import { describe, expect, it } from 'vitest';
import { CIRCUIT_MS, DOCK_MS, HEART_BOX, HEART_PATH, HEART_TIP, HOUSE_PATH, RECEDE_MS, REVEAL_MS, TAIL_STOP_MS, TRACK_PATH } from './geometry';
import { completion, completionTotal, fillDuration, headDistance, liquidEdges, maxFillDuration, streamSpan } from './motion';
import { HEART_TO_STEM, dockingFor } from './wordmark';

/** Flattens the M / C / Z track path (the only commands it uses) into points. */
function flatten(d: string, steps = 40): { x: number; y: number }[] {
  const nums = d.match(/-?\d+(\.\d+)?/g)!.map(Number);
  const pts: { x: number; y: number }[] = [];
  let cur = { x: nums[0], y: nums[1] };
  pts.push(cur);
  for (let i = 2; i + 5 < nums.length + 1; i += 6) {
    const [x1, y1, x2, y2, x3, y3] = nums.slice(i, i + 6);
    for (let s = 1; s <= steps; s++) {
      const t = s / steps;
      const u = 1 - t;
      pts.push({
        x: u ** 3 * cur.x + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t ** 3 * x3,
        y: u ** 3 * cur.y + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t ** 3 * y3,
      });
    }
    cur = { x: x3, y: y3 };
  }
  return pts;
}

describe('brand geometry', () => {
  it('uses the approved paths exactly', () => {
    expect(HEART_PATH).toBe('M70 120 C50 104 12 76 12 44 C12 15 47 6 70 33 C93 6 128 15 128 44 C128 76 90 104 70 120Z');
    expect(HOUSE_PATH).toBe('M44 66 Q41 63 45 59 L66 40 Q70 36 74 40 L95 59 Q99 63 96 66 L96 89 Q96 94 91 94 H49 Q44 94 44 89Z');
    expect(TRACK_PATH).toBe('M70 35 C94 12 116 24 114 48 C112 72 91 94 70 107 C49 94 28 72 26 48 C24 24 46 12 70 35Z');
  });

  it('the track runs clockwise on screen (y points down)', () => {
    const p = flatten(TRACK_PATH);
    let area = 0;
    for (let i = 0; i < p.length - 1; i++) area += p[i].x * p[i + 1].y - p[i + 1].x * p[i].y;
    expect(area).toBeGreaterThan(0); // shoelace > 0 with y down = clockwise
    // first leg goes right from the top centre
    expect(p[20].x).toBeGreaterThan(70);
  });

  it('the heart tip and box match the path', () => {
    expect(HEART_TIP).toEqual({ x: 70, y: 120 });
    expect(HEART_BOX.x + HEART_BOX.width).toBe(128);
    expect(HEART_BOX.y + HEART_BOX.height).toBe(120);
  });
});

describe('loading motion', () => {
  it('the stream length stays between 20 % and 46 % of the track', () => {
    const L = 1000;
    let min = Infinity;
    let max = -Infinity;
    for (let ms = 0; ms <= CIRCUIT_MS; ms += 5) {
      const s = streamSpan(L, ms / CIRCUIT_MS);
      min = Math.min(min, s);
      max = Math.max(max, s);
    }
    expect(min / L).toBeCloseTo(0.2, 2);
    expect(max / L).toBeCloseTo(0.46, 2);
    expect(streamSpan(L, 0)).toBeCloseTo(330, 5); // formula: L * (0.33 + 0.13 sin(2πt))
  });

  it('makes one circuit every 1550 ms', () => {
    expect(CIRCUIT_MS).toBe(1550);
    expect(headDistance(100, 0)).toBe(0);
    expect(headDistance(100, CIRCUIT_MS / 2)).toBeCloseTo(50, 5);
    expect(headDistance(100, CIRCUIT_MS)).toBeCloseTo(0, 5);
    expect(headDistance(100, CIRCUIT_MS * 3.25)).toBeCloseTo(25, 5);
  });
});

describe('liquid-fill completion', () => {
  const L = 1000;
  const v = L / CIRCUIT_MS;
  const readyTimes = [0, 200, 450, 775, 1000, 1300, 1549];

  it('is identical to the loading stream until ready', () => {
    for (let ms = 0; ms <= 3000; ms += 25) {
      const e = liquidEdges(L, ms, ms < 1000 ? null : 1000);
      if (ms <= 1000) {
        expect(e.head).toBeCloseTo(v * ms, 6);
        expect(e.head - e.tail).toBeCloseTo(streamSpan(L, ms / CIRCUIT_MS), 6);
      }
    }
  });

  it('is continuous in position and in speed at the moment of ready', () => {
    for (const r of readyTimes) {
      const before = liquidEdges(L, r, null);
      const after = liquidEdges(L, r, r);
      expect(after.head).toBeCloseTo(before.head, 9);
      expect(after.tail).toBeCloseTo(before.tail, 9);
      const dt = 0.01;
      const loading = liquidEdges(L, r + dt, null);
      const completing = liquidEdges(L, r + dt, r);
      expect((completing.head - after.head) / dt).toBeCloseTo((loading.head - before.head) / dt, 3); // head speed unchanged
      expect((completing.tail - after.tail) / dt).toBeCloseTo((loading.tail - before.tail) / dt, 1); // tail leaves at its own speed
    }
  });

  it('keeps the head moving at constant speed and never moves the tail backwards or after it stopped', () => {
    for (const r of readyTimes) {
      let prev = liquidEdges(L, r, r);
      for (let c = 5; c <= 2500; c += 5) {
        const cur = liquidEdges(L, r + c, r);
        expect(cur.head - prev.head).toBeCloseTo(v * 5, 6);
        expect(cur.tail).toBeGreaterThanOrEqual(prev.tail - 1e-9);
        if (c > TAIL_STOP_MS + 5) expect(cur.tail).toBeCloseTo(prev.tail, 9);
        prev = cur;
      }
    }
  });

  it('fills the whole track exactly when the fill ends, and the stream only grows', () => {
    for (const r of readyTimes) {
      const f = fillDuration(L, r);
      const e = liquidEdges(L, r + f, r);
      expect(e.head - e.tail).toBeCloseTo(L, 6);
      // The tail leaves at the speed it had, so if "ready" lands while the stream is shrinking it can still
      // shrink for a few tens of ms while the tail comes to rest; that dip must stay tiny, then it only grows.
      let prev = liquidEdges(L, r, r);
      let low = prev.head - prev.tail;
      const start = low;
      for (let c = 5; c <= f; c += 5) {
        const e2 = liquidEdges(L, r + c, r);
        const span = e2.head - e2.tail;
        if (c > TAIL_STOP_MS) expect(span).toBeGreaterThanOrEqual(low - 1e-9);
        low = Math.min(low, span);
        prev = e2;
      }
      expect(start - low).toBeLessThan(0.02 * L);
    }
    expect(maxFillDuration(L)).toBeLessThan(CIRCUIT_MS);
  });

  it('has the dock and recede timings', () => {
    expect([DOCK_MS, RECEDE_MS, REVEAL_MS]).toEqual([1000, 550, 0]);
  });

  it('fills first, then closes the house while docking, then recedes', () => {
    const F = 900;
    const start = completion(0, F);
    expect([start.fill, start.house, start.dock]).toEqual([0, 1, 0]);
    const filled = completion(F, F);
    expect(filled.fill).toBe(1);
    expect(filled.house).toBe(1);
    expect(filled.dock).toBe(0);
    expect(completion(F + 40, F).dock).toBeGreaterThan(0); // no hold between the fill and the docking
    const docked = completion(F + DOCK_MS, F);
    expect([docked.dock, docked.house, docked.word, docked.recede]).toEqual([1, 0, 1, 0]);
    expect(completion(completionTotal(F) - 1, F).done).toBe(false);
    expect(completion(completionTotal(F), F).done).toBe(true);
  });

  it('progresses monotonically', () => {
    const F = 1100;
    let prev = completion(0, F);
    for (let c = 10; c <= completionTotal(F); c += 10) {
      const cur = completion(c, F);
      expect(cur.fill).toBeGreaterThanOrEqual(prev.fill);
      expect(cur.dock).toBeGreaterThanOrEqual(prev.dock);
      expect(cur.word).toBeGreaterThanOrEqual(prev.word);
      expect(cur.recede).toBeGreaterThanOrEqual(prev.recede);
      expect(cur.house).toBeLessThanOrEqual(prev.house);
      prev = cur;
    }
  });
});

describe('docking on the i', () => {
  it('puts the heart tip on the stem top centre', () => {
    const stem = { left: 100, right: 116, top: 50 };
    const d = dockingFor(stem);
    expect(d.tx + HEART_TIP.x * d.s).toBeCloseTo(108, 6); // stem centre
    expect(d.ty + HEART_TIP.y * d.s).toBeCloseTo(50, 6); // stem top
    expect(d.s * HEART_BOX.width).toBeCloseTo(16 * HEART_TO_STEM, 6);
  });
});
