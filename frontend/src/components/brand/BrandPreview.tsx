import { useCallback, useEffect, useState } from 'react';
import BrandAnimation from './BrandAnimation';
import { HeartMark, Wordmark } from './Logo';
import { completionTotal, maxFillDuration, trackTable, type Completion } from './motion';
import { BRAND_PURPLE, CIRCUIT_MS, DOCK_MS, RECEDE_MS, TAIL_STOP_MS } from './geometry';

/**
 * Development-only preview (route /dev/brand, not part of the production bundle): review the loading
 * animation on its own, with manual control of "loading" and "app ready", light and dark panels,
 * reduced motion, and the track / house / heart outlines.
 */
export default function BrandPreview() {
  const [run, setRun] = useState(0);
  const [ready, setReady] = useState(false);
  const [done, setDone] = useState(false);
  const [debug, setDebug] = useState(false);
  const [reduced, setReduced] = useState(false);
  const [dark, setDark] = useState(false);
  const [phase, setPhase] = useState('loading');
  const [freeze, setFreeze] = useState<number | null>(null);
  const [loadMs, setLoadMs] = useState(1000);
  const maxFill = maxFillDuration(trackTable().length);

  const restart = useCallback((autoReady = false) => {
    setRun((r) => r + 1);
    setReady(autoReady);
    setDone(false);
    setPhase('loading');
  }, []);

  useEffect(() => {
    if (!ready) return;
    setPhase('completing');
  }, [ready]);

  const onProgress = useCallback((c: Completion) => {
    setPhase((p) => {
      const next = c.recede > 0 ? 'receding' : c.dock > 0 ? 'docking' : 'filling';
      return p === next ? p : next;
    });
  }, []);

  const btn = 'min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm font-semibold';
  const plain = `${btn} bg-white text-slate-900`;
  const primary = `${btn} bg-brand-500 text-white disabled:opacity-50`;
  return (
    <div dir="ltr" className="space-y-4 p-4 pb-16 pt-16">
      <h1 className="text-xl font-extrabold">Brand preview <span className="text-xs font-normal text-slate-600">(development only)</span></h1>

      <div className="flex flex-wrap gap-2">
        <button type="button" className={plain} onClick={() => restart(false)}>Start loading</button>
        <button type="button" className={primary} onClick={() => setReady(true)} disabled={ready}>App is ready: complete</button>
        <button type="button" className={plain} onClick={() => restart(true)}>Replay (ready at once)</button>
      </div>
      <div className="flex flex-wrap gap-4 text-sm">
        <label className="flex min-h-[44px] items-center gap-2"><input type="checkbox" checked={debug} onChange={(e) => setDebug(e.target.checked)} /> Show track, house and heart outlines</label>
        <label className="flex min-h-[44px] items-center gap-2"><input type="checkbox" checked={reduced} onChange={(e) => { setReduced(e.target.checked); restart(false); }} /> Reduced motion</label>
        <label className="flex min-h-[44px] items-center gap-2"><input type="checkbox" checked={dark} onChange={(e) => setDark(e.target.checked)} /> Dark panel</label>
      </div>

      <div className="flex items-center gap-3 text-sm">
        <label className="flex min-h-[44px] items-center gap-2"><input type="checkbox" checked={freeze !== null} onChange={(e) => setFreeze(e.target.checked ? -1 : null)} /> Scrub a single frame</label>
        {freeze !== null && (
          <>
            <input type="range" aria-label="Milliseconds after ready" min={-1} max={Math.ceil(completionTotal(maxFill))} step={10} value={freeze} onChange={(e) => setFreeze(Number(e.target.value))} className="flex-1 accent-brand-500" />
            <output className="w-24 tabular-nums">{freeze < 0 ? 'loading' : `${freeze} ms`}</output>
          </>
        )}
      </div>
      {freeze !== null && (
        <label className="flex items-center gap-3 text-sm">
          <span className="w-44">App ready at loading position</span>
          <input type="range" aria-label="Loading position when ready" min={0} max={CIRCUIT_MS} step={10} value={loadMs} onChange={(e) => setLoadMs(Number(e.target.value))} className="flex-1 accent-brand-500" />
          <output className="w-16 tabular-nums">{loadMs} ms</output>
        </label>
      )}

      <div className={dark ? 'dark' : ''}>
        <div className="flex aspect-[360/260] items-center justify-center overflow-hidden rounded-3xl border border-slate-200 bg-[#fdfcff] dark:bg-[#12141f]">
          <BrandAnimation key={run} ready={ready} reducedMotion={reduced} debug={debug} freezeAt={freeze} freezeLoadMs={loadMs} onProgress={onProgress} onDone={() => setDone(true)} className="w-[92%]" />
        </div>
      </div>
      <p role="status" className="text-sm text-slate-700">
        State: <b>{done ? 'finished (the app would be revealed)' : ready ? phase : 'loading (waiting for ready)'}</b>
      </p>
      <p className="text-xs text-slate-600">
        One circuit {CIRCUIT_MS} ms · on ready: the head keeps moving, the tail eases to a stop over {TAIL_STOP_MS} ms, the liquid grows until the heart is full (up to {Math.round(maxFill)} ms) · dock {DOCK_MS} ms · recede {RECEDE_MS} ms · purple {BRAND_PURPLE}
      </p>

      <h2 className="text-sm font-bold text-slate-600">Static logo</h2>
      <div className="grid grid-cols-2 gap-3">
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-slate-200 bg-[#fdfcff] p-4">
          <HeartMark className="h-24 w-24" title="Shutafit" />
          <Wordmark className="w-full" />
        </div>
        <div className="dark">
          <div className="flex flex-col items-center gap-3 rounded-2xl border border-slate-700 bg-[#12141f] p-4">
            <HeartMark className="h-24 w-24" title="Shutafit" />
            <Wordmark className="w-full" />
          </div>
        </div>
      </div>
    </div>
  );
}
