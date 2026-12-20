import { useEffect } from 'react';
import { useReducedMotion } from 'framer-motion';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

/** Text size steps (percent of the browser's base font size). */
export const TEXT_SCALES = [100, 125, 150, 175, 200] as const;

export type A11yToggle = 'highContrast' | 'highlightLinks' | 'readableFont' | 'stopAnimations';

interface A11yState {
  textScale: number;
  highContrast: boolean;
  highlightLinks: boolean;
  readableFont: boolean;
  stopAnimations: boolean;
  /** Moves the text size one step up (+1) or down (-1). */
  stepText: (delta: 1 | -1) => void;
  toggle: (key: A11yToggle) => void;
  reset: () => void;
}

const DEFAULTS = { textScale: 100, highContrast: false, highlightLinks: false, readableFont: false, stopAnimations: false };

/** Accessibility settings, kept apart from the app data (`shutafit-v1`). */
export const useA11y = create<A11yState>()(
  persist(
    (set, get) => ({
      ...DEFAULTS,
      stepText: (delta) => {
        const i = TEXT_SCALES.indexOf(get().textScale as (typeof TEXT_SCALES)[number]);
        const next = Math.min(TEXT_SCALES.length - 1, Math.max(0, (i < 0 ? 0 : i) + delta));
        set({ textScale: TEXT_SCALES[next] });
      },
      toggle: (key) => set({ [key]: !get()[key] }),
      reset: () => set(DEFAULTS),
    }),
    { name: 'shutafit-a11y' },
  ),
);

/** Applies the settings to <html> as a font size and classes (CSS lives in index.css). */
export function useApplyA11y() {
  const textScale = useA11y((s) => s.textScale);
  const highContrast = useA11y((s) => s.highContrast);
  const highlightLinks = useA11y((s) => s.highlightLinks);
  const readableFont = useA11y((s) => s.readableFont);
  const stopAnimations = useA11y((s) => s.stopAnimations);

  useEffect(() => {
    const html = document.documentElement;
    html.style.fontSize = textScale === 100 ? '' : `${textScale}%`;
    html.classList.toggle('a11y-contrast', highContrast);
    html.classList.toggle('a11y-links', highlightLinks);
    html.classList.toggle('a11y-font', readableFont);
    html.classList.toggle('a11y-no-motion', stopAnimations);
  }, [textScale, highContrast, highlightLinks, readableFont, stopAnimations]);
}

/** True when the OS asks for reduced motion or the user turned animations off in the menu. */
export function useMotionOff(): boolean {
  const osReduced = useReducedMotion();
  const stopAnimations = useA11y((s) => s.stopAnimations);
  return !!osReduced || stopAnimations;
}
