import { useCallback, useEffect, useId, useRef } from 'react';
import { BRAND_PURPLE, CONTAINER_DARK, CONTAINER_LIGHT, HEART_PATH, HOUSE_CENTER, HOUSE_PATH, LIQUID_WIDTH, TRACK_PATH } from './geometry';
import { WordText, useDocking } from './Logo';
import { clamp01, completion, completionTotal, easeInOutCubic, fillDuration, lerp, liquidEdges, streamPath, trackTable, type Completion } from './motion';
import { STAGE, dockingFor, type Docking } from './wordmark';

/** Longest step of the animation clock per frame (about two frames at 60 fps). */
const MAX_FRAME_MS = 34;

/** Heart size while loading, and its centre, in stage units. */
const START_SCALE = 1.1;
const START = { s: START_SCALE, tx: STAGE.centerX - 70 * START_SCALE, ty: STAGE.centerY - 70 * START_SCALE };

export interface BrandAnimationProps {
  /** Set to true when the app is really ready: starts the completion sequence. */
  ready: boolean;
  /** Called once the sequence finished (after the final recession). */
  onDone?: () => void;
  /** Called every frame of the completion sequence (e.g. to fade the backdrop). */
  onProgress?: (c: Completion) => void;
  /** No motion: a static wordmark that simply fades out when ready. */
  reducedMotion?: boolean;
  /** Draw the track and the house outline over the animation (development preview). */
  debug?: boolean;
  /** Development preview: freeze on one frame, in ms after ready (-1 = loading). */
  freezeAt?: number | null;
  /** Development preview: where in the loading cycle (ms) the app becomes ready, for the frozen frame. */
  freezeLoadMs?: number;
  className?: string;
}

/**
 * Loading animation and completion sequence of the Shutafit brand.
 * The heart is a stationary container; solid purple liquid circulates clockwise along the curved track,
 * masked to the heart minus the house. When `ready` turns true the heart fills, the house closes, the heart
 * shrinks onto the i of the wordmark, and the wordmark recedes and fades. One requestAnimationFrame loop
 * writes straight to SVG attributes (no React state per frame) and is cancelled on unmount.
 */
export default function BrandAnimation({ ready, onDone, onProgress, reducedMotion = false, debug = false, freezeAt = null, freezeLoadMs = 1000, className }: BrandAnimationProps) {
  const uid = useId().replace(/:/g, '');
  const textRef = useRef<SVGTextElement>(null);
  const stageRef = useRef<SVGGElement>(null);
  const heartRef = useRef<SVGGElement>(null);
  const houseRef = useRef<SVGPathElement>(null);
  const liquidRef = useRef<SVGPathElement>(null);
  const solidRef = useRef<SVGPathElement>(null);
  const wordRef = useRef<SVGGElement>(null);
  const measured = useDocking(textRef);

  // Latest values for the animation loop (no re-subscription on every render).
  const live = useRef({ ready, onDone, onProgress, docking: measured });
  live.current = { ready, onDone, onProgress, docking: measured };
  const readyAt = useRef<number | null>(null);
  const finished = useRef(false);

  const setAttr = (el: Element | null, name: string, v: string) => el?.setAttribute(name, v);

  // Reduced motion: a static final wordmark; a short opacity fade (no movement) once the app is ready.
  useEffect(() => {
    if (!reducedMotion) return;
    setAttr(houseRef.current, 'transform', 'scale(0.0001)');
    setAttr(solidRef.current, 'opacity', '1');
    setAttr(wordRef.current, 'opacity', '1');
    if (measured) setAttr(heartRef.current, 'transform', `translate(${measured.tx} ${measured.ty}) scale(${measured.s})`);
    if (!ready) return;
    let raf = 0;
    const t0 = performance.now();
    const fade = (now: number) => {
      const p = clamp01((now - t0) / 250);
      setAttr(stageRef.current, 'opacity', String(1 - p));
      live.current.onProgress?.({ ...completion(completionTotal(0), 0), recede: p });
      if (p < 1) raf = requestAnimationFrame(fade);
      else if (!finished.current) {
        finished.current = true;
        live.current.onDone?.();
      }
    };
    raf = requestAnimationFrame(fade);
    return () => cancelAnimationFrame(raf);
  }, [reducedMotion, ready, measured]);

  /**
   * Draws one frame. `elapsed` = ms since the loading animation started; `readyElapsed` = the value of `elapsed`
   * when the app became ready (null while loading). Returns the completion state (null while loading).
   */
  const paint = useCallback((elapsed: number, readyElapsed: number | null): Completion | null => {
    const table = trackTable();
    const len = table.length;
    // Ready: the head keeps circulating at its loading speed, the tail eases to a stop, and the stream
    // grows until the heart is full (same stroked path, same mask: nothing restarts or changes colour).
    const { head, tail } = liquidEdges(len, elapsed, readyElapsed);
    const span = Math.min(head - tail, len);
    let comp: Completion | null = null;
    if (readyElapsed !== null) comp = completion(elapsed - readyElapsed, fillDuration(len, readyElapsed));
    setAttr(liquidRef.current, 'd', streamPath(table, head, span, 97));
    if (comp) {
      const dock: Docking = live.current.docking ?? dockingFor({ left: STAGE.centerX + 12, right: STAGE.centerX + 24, top: STAGE.baseline - 40 });
      // The stroked stream alone covers the whole heart once it has closed the loop. The solid heart appears only
      // at that instant, purple over purple, to seal anti-aliasing seams: no visible change.
      setAttr(solidRef.current, 'opacity', comp.fill >= 1 ? '1' : '0');
      const k = Math.max(comp.house, 0.0001);
      setAttr(houseRef.current, 'transform', `translate(${HOUSE_CENTER.x} ${HOUSE_CENTER.y}) scale(${k}) translate(${-HOUSE_CENTER.x} ${-HOUSE_CENTER.y})`);
      const tx = lerp(START.tx, dock.tx, comp.dock);
      const ty = lerp(START.ty, dock.ty, comp.dock);
      const sc0 = lerp(START.s, dock.s, comp.dock);
      setAttr(heartRef.current, 'transform', `translate(${tx} ${ty}) scale(${sc0})`);
      setAttr(wordRef.current, 'opacity', String(comp.word));
      // recession: the finished wordmark gently moves away (scales down) while fading
      const r = easeInOutCubic(comp.recede);
      const sc = lerp(1, 0.82, r);
      setAttr(stageRef.current, 'transform', `translate(${STAGE.centerX} ${STAGE.centerY}) scale(${sc}) translate(${-STAGE.centerX} ${-STAGE.centerY})`);
      setAttr(stageRef.current, 'opacity', String(1 - r));
    } else {
      setAttr(solidRef.current, 'opacity', '0');
      setAttr(houseRef.current, 'transform', 'scale(1)');
      setAttr(heartRef.current, 'transform', `translate(${START.tx} ${START.ty}) scale(${START.s})`);
      setAttr(wordRef.current, 'opacity', '0');
      setAttr(stageRef.current, 'transform', '');
      setAttr(stageRef.current, 'opacity', '1');
    }
    return comp;
  }, []);

  // Review aid (development preview): show one frame, `freezeAt` ms after the app became ready (-1 = still loading).
  useEffect(() => {
    if (freezeAt == null || reducedMotion) return;
    paint(freezeLoadMs + Math.max(freezeAt, 0), freezeAt < 0 ? null : freezeLoadMs);
  }, [freezeAt, freezeLoadMs, reducedMotion, paint, measured]);

  // Full animation. Depends only on reducedMotion: `ready` is read from `live`, so the liquid never restarts
  // when the app becomes ready (it simply carries on and then fills).
  useEffect(() => {
    if (reducedMotion || freezeAt != null) return;
    // The animation clock advances by the time between frames, capped (MAX_FRAME_MS). After a stalled frame (the
    // app rendering when it becomes ready, a background tab) the liquid carries on from the last position it
    // was drawn at, instead of teleporting ahead by the length of the stall.
    let elapsed = 0;
    let last: number | null = null;
    readyAt.current = null;
    let raf = 0;
    const frame = (now: number) => {
      elapsed += last === null ? 0 : Math.min(Math.max(now - last, 0), MAX_FRAME_MS);
      last = now;
      if (live.current.ready && readyAt.current === null) readyAt.current = elapsed;
      const comp = paint(elapsed, readyAt.current);
      if (comp) {
        live.current.onProgress?.(comp);
        if (comp.done) {
          if (!finished.current) {
            finished.current = true;
            live.current.onDone?.();
          }
          return; // stop the loop
        }
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf); // also covers StrictMode's double mount
  }, [reducedMotion, freezeAt, paint]);

  const mask = `bm-${uid}`;
  const initialHeart = reducedMotion && measured ? `translate(${measured.tx} ${measured.ty}) scale(${measured.s})` : `translate(${START.tx} ${START.ty}) scale(${START.s})`;

  return (
    <svg
      viewBox={`0 0 ${STAGE.width} ${STAGE.height}`}
      className={className}
      role="img"
      aria-label="Shutafit"
      style={{ direction: 'ltr', overflow: 'visible' }}
    >
      <defs>
        {/* Heart silhouette minus the house cutout: everything inside is clipped to this. */}
        <mask id={mask} maskUnits="userSpaceOnUse" x="0" y="0" width="140" height="140">
          <path d={HEART_PATH} fill="#fff" />
          <path ref={houseRef} d={HOUSE_PATH} fill="#000" />
        </mask>
      </defs>
      <g ref={stageRef}>
        <g ref={wordRef} opacity={reducedMotion ? 1 : 0}>
          <WordText textRef={textRef} />
        </g>
        <g ref={heartRef} transform={initialHeart}>
          <g mask={`url(#${mask})`}>
            {/* unfilled container */}
            <path d={HEART_PATH} className="fill-[#e9def4] dark:fill-[#3a2c57]" data-light={CONTAINER_LIGHT} data-dark={CONTAINER_DARK} />
            {/* the circulating liquid: one stroked polyline along the real track */}
            <path ref={liquidRef} d="" fill="none" stroke={BRAND_PURPLE} strokeWidth={LIQUID_WIDTH} strokeLinecap="round" strokeLinejoin="round" />
            {/* completion fill (guarantees no holes) */}
            <path ref={solidRef} d={HEART_PATH} fill={BRAND_PURPLE} opacity={reducedMotion ? 1 : 0} />
          </g>
          {debug && (
            <g fill="none" strokeWidth="1.2">
              <path d={TRACK_PATH} stroke="#16a34a" strokeDasharray="3 3" />
              <path d={HOUSE_PATH} stroke="#dc2626" />
              <path d={HEART_PATH} stroke="#2563eb" />
            </g>
          )}
        </g>
      </g>
    </svg>
  );
}
