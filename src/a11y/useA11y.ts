import { create } from 'zustand';
import { persist } from 'zustand/middleware';

/** Text size steps, in percent of the browser's base font size. */
export const FONT_SCALES = [100, 125, 150, 175, 200];

export interface A11ySettings {
  fontScale: number;
  highContrast: boolean;
  highlightLinks: boolean;
  readableFont: boolean;
  stopMotion: boolean;
}

export type A11yFlag = Exclude<keyof A11ySettings, 'fontScale'>;

const DEFAULTS: A11ySettings = {
  fontScale: 100,
  highContrast: false,
  highlightLinks: false,
  readableFont: false,
  stopMotion: false,
};

interface A11yState extends A11ySettings {
  setFontScale: (v: number) => void;
  toggle: (key: A11yFlag) => void;
  reset: () => void;
}

export const useA11y = create<A11yState>()(
  persist(
    (set) => ({
      ...DEFAULTS,
      setFontScale: (fontScale) => set({ fontScale }),
      toggle: (key) => set((s) => ({ [key]: !s[key] })),
      reset: () => set(DEFAULTS),
    }),
    { name: 'shutafit-a11y' },
  ),
);

/** Reflects the settings on <html>, where index.css picks them up. */
function apply(s: A11ySettings) {
  const root = document.documentElement;
  root.style.fontSize = s.fontScale === 100 ? '' : `${s.fontScale}%`;
  root.classList.toggle('a11y-large', s.fontScale > 100);
  root.classList.toggle('a11y-contrast', s.highContrast);
  root.classList.toggle('a11y-links', s.highlightLinks);
  root.classList.toggle('a11y-font', s.readableFont);
  root.classList.toggle('a11y-still', s.stopMotion);
}

apply(useA11y.getState());
useA11y.subscribe(apply);
