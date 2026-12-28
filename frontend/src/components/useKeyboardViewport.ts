import { useEffect, useState, type RefObject } from 'react';

/**
 * While the message box has focus (the on-screen keyboard is open) a conversation follows the visual viewport, so the composer
 * stays visible. The height is only applied while focused and is dropped on blur: a stale value from an earlier resize
 * (rotation, window resize, browser toolbar) can never leave the composer floating above an empty gap.
 */
export function useKeyboardViewport(endRef: RefObject<HTMLElement>) {
  const [composing, setComposing] = useState(false);
  const [viewportH, setViewportH] = useState<number | null>(null);
  useEffect(() => {
    const vv = window.visualViewport;
    if (!composing || !vv) {
      setViewportH(null);
      return;
    }
    const update = () => {
      setViewportH(Math.round(vv.height));
      endRef.current?.scrollIntoView({ behavior: 'auto' });
    };
    update();
    vv.addEventListener('resize', update);
    return () => vv.removeEventListener('resize', update);
  }, [composing, endRef]);
  return { viewportH, setComposing };
}
