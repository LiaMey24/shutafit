import { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from '../../auth/useAuth';
import { useMotionOff } from '../../a11y/useA11y';
import { usePendingScreens } from '../ScreenLoading';
import BrandAnimation from './BrandAnimation';
import { useBrandFont } from './wordmark';
import type { Completion } from './motion';

/** The splash never traps the user: after this long it completes even if something is still pending. */
const MAX_WAIT_MS = 8000;

/**
 * True when the app is actually ready: the page has loaded, the brand font is available (capped), the
 * session check / first data sync has finished (status is 'in', 'out' or 'failed') and the
 * first screen's code has arrived.
 */
export function useAppReady(): boolean {
  const auth = useAuth((s) => s.status);
  const fontReady = useBrandFont();
  const screenLoading = usePendingScreens((s) => s.count > 0);
  const [loaded, setLoaded] = useState(() => document.readyState === 'complete');
  const [timedOut, setTimedOut] = useState(false);
  useEffect(() => {
    const onLoad = () => setLoaded(true);
    window.addEventListener('load', onLoad);
    const cap = window.setTimeout(() => setTimedOut(true), MAX_WAIT_MS);
    return () => {
      window.removeEventListener('load', onLoad);
      window.clearTimeout(cap);
    };
  }, []);
  return timedOut || (loaded && fontReady && (auth === 'in' || auth === 'out' || auth === 'failed') && !screenLoading);
}

/**
 * Full-screen brand splash, shown once per page load (it is mounted at the app root, so ordinary navigation
 * never replays it). Purely decorative for assistive technology: the app behind it keeps its own loading
 * status text, and the overlay stops blocking input as soon as the final recession starts.
 */
export default function BrandSplash() {
  const ready = useAppReady();
  const reduced = useMotionOff();
  const [gone, setGone] = useState(false);
  const overlay = useRef<HTMLDivElement>(null);

  const onProgress = useCallback((c: Completion) => {
    const el = overlay.current;
    if (!el) return;
    el.style.opacity = String(1 - c.recede);
    if (c.recede > 0) el.style.pointerEvents = 'none';
  }, []);
  const onDone = useCallback(() => setGone(true), []);

  if (gone) return null;
  return (
    <div ref={overlay} aria-hidden="true" className="fixed inset-0 z-[90] flex items-center justify-center bg-[#fdfcff] dark:bg-[#12141f]">
      <BrandAnimation ready={ready} reducedMotion={reduced} onProgress={onProgress} onDone={onDone} className="w-[min(86vw,380px)]" />
    </div>
  );
}
