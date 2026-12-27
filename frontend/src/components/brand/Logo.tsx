import { useLayoutEffect, useRef, useState } from 'react';
import { BRAND_PURPLE, HEART_PATH, HOUSE_PATH } from './geometry';
import { FONT_FAMILY, FONT_WEIGHT, STAGE, WORD, dockingFor, measureStem, useBrandFont, type Docking } from './wordmark';

/**
 * Shutafit mark: a heart with a rounded house-shaped negative-space cutout. Solid brand purple, no
 * gradients or extra symbols. Decorative by default; pass `title` to expose it to screen readers.
 */
export function HeartMark({ className, title, color = BRAND_PURPLE }: { className?: string; title?: string; color?: string }) {
  return (
    <svg viewBox="0 0 140 140" className={className} role={title ? 'img' : undefined} aria-label={title} aria-hidden={title ? undefined : true} focusable="false">
      <path d={`${HEART_PATH} ${HOUSE_PATH}`} fill={color} fillRule="evenodd" />
    </svg>
  );
}

/** Small solid heart (no cutout) drawn in the 140-unit heart system, positioned by `docking`. */
export function DockedHeart({ docking, color = BRAND_PURPLE }: { docking: Docking; color?: string }) {
  return <path d={HEART_PATH} fill={color} transform={`translate(${docking.tx} ${docking.ty}) scale(${docking.s})`} />;
}

/**
 * Measures the docking point of the heart on the i of the rendered wordmark text. Re-measures when the
 * brand font finishes loading (the text and the measurement must use the same glyphs).
 */
export function useDocking(textRef: React.RefObject<SVGTextElement>): Docking | null {
  const fontReady = useBrandFont();
  const [docking, setDocking] = useState<Docking | null>(null);
  useLayoutEffect(() => {
    if (!fontReady || !textRef.current) return;
    setDocking(dockingFor(measureStem(textRef.current, STAGE.fontSize)));
  }, [fontReady, textRef]);
  return docking;
}

/** The wordmark text, in the brand purple. The i is dotless: the heart replaces its dot. */
export function WordText({ textRef, opacity = 1, color = BRAND_PURPLE }: { textRef?: React.Ref<SVGTextElement>; opacity?: number; color?: string }) {
  return (
    <text
      ref={textRef}
      x={STAGE.centerX}
      y={STAGE.baseline}
      textAnchor="middle"
      fontFamily={FONT_FAMILY}
      fontWeight={FONT_WEIGHT}
      fontSize={STAGE.fontSize}
      fill={color}
      opacity={opacity}
      style={{ direction: 'ltr', unicodeBidi: 'isolate', letterSpacing: 0 }}
    >
      {WORD}
    </text>
  );
}

/** Final wordmark: "Shutafit" with the small solid heart standing on the i stem (static, reusable). */
export function Wordmark({ className, color = BRAND_PURPLE }: { className?: string; color?: string }) {
  const ref = useRef<SVGTextElement>(null);
  const docking = useDocking(ref);
  return (
    <svg viewBox={`0 60 ${STAGE.width} 120`} className={className} role="img" aria-label="Shutafit" style={{ direction: 'ltr' }}>
      <WordText textRef={ref} color={color} />
      {docking && <DockedHeart docking={docking} color={color} />}
    </svg>
  );
}
