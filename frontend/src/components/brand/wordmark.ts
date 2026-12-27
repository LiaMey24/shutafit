import { useEffect, useState } from 'react';
import { HEART_BOX, HEART_TIP } from './geometry';

/** Wordmark text: the i is a dotless ı, because the small heart takes the place of its dot. */
export const WORD = 'Shutafıt';
export const I_INDEX = 6;
export const FONT_FAMILY = "Rubik, Heebo, system-ui, sans-serif";
export const FONT_WEIGHT = 800;

export interface Docking {
  /** Heart transform that puts its tip on the i stem: translate(tx ty) scale(s). */
  tx: number;
  ty: number;
  s: number;
  /** i stem ink box, for debugging and tests. */
  stem: { left: number; right: number; top: number };
}

/**
 * Heart width relative to the i stem width. Measured on the rendered Rubik 800 wordmark with a pixel test:
 * at 1.6 the heart keeps about 2.5 units (3 % of the font size) of clear space to the f and the t.
 */
export const HEART_TO_STEM = 1.6;

/** Pure maths: where the docked heart goes for a given stem. */
export function dockingFor(stem: { left: number; right: number; top: number }): Docking {
  const stemW = stem.right - stem.left;
  const s = (stemW * HEART_TO_STEM) / HEART_BOX.width;
  const cx = (stem.left + stem.right) / 2;
  // heart tip → stem top centre
  return { tx: cx - HEART_TIP.x * s, ty: stem.top - HEART_TIP.y * s, s, stem };
}

/**
 * Measures the ı of the rendered wordmark (user units of the SVG). `text` is the <text> element, `fontSize` its size.
 * Ink bounds come from canvas text metrics of the same font, the pen position from the SVG text layout.
 */
export function measureStem(text: SVGTextElement, fontSize: number): { left: number; right: number; top: number } {
  const start = text.getStartPositionOfChar(I_INDEX);
  const ctx = document.createElement('canvas').getContext('2d')!;
  ctx.font = `${FONT_WEIGHT} ${fontSize}px ${FONT_FAMILY}`;
  const m = ctx.measureText('ı');
  return {
    left: start.x - m.actualBoundingBoxLeft,
    right: start.x + m.actualBoundingBoxRight,
    top: start.y - m.actualBoundingBoxAscent,
  };
}

/** Waits for the brand font (capped) so measurements and the rendered text agree. */
export function useBrandFont(): boolean {
  const [ready, setReady] = useState(() => typeof document === 'undefined' || !document.fonts);
  useEffect(() => {
    if (ready) return;
    let alive = true;
    const done = () => alive && setReady(true);
    const cap = window.setTimeout(done, 1500);
    void document.fonts.load(`${FONT_WEIGHT} 48px Rubik`, WORD).then(done, done);
    return () => {
      alive = false;
      window.clearTimeout(cap);
    };
  }, [ready]);
  return ready;
}

/** Shared layout of the wordmark / loading stage (SVG user units). */
export const STAGE = { width: 360, height: 220, fontSize: 76, baseline: 150, centerX: 180, centerY: 110 } as const;
