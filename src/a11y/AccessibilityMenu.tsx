import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { FONT_SCALES, useA11y, type A11yFlag } from './useA11y';

const FLAGS: { key: A11yFlag; label: string }[] = [
  { key: 'highContrast', label: 'ניגודיות גבוהה' },
  { key: 'highlightLinks', label: 'הדגשת קישורים' },
  { key: 'readableFont', label: 'גופן קריא' },
  { key: 'stopMotion', label: 'עצירת אנימציות' },
];

/** Skip link plus the accessibility button and panel, shown on every screen. */
export default function AccessibilityMenu() {
  const [open, setOpen] = useState(false);
  const settings = useA11y();
  const { pathname } = useLocation();
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const index = Math.max(0, FONT_SCALES.indexOf(settings.fontScale));

  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key !== 'Escape') return;
      setOpen(false);
      buttonRef.current?.focus();
    }
    function onPointer(e: PointerEvent) {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerup', onPointer);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerup', onPointer);
    };
  }, [open]);

  const step = 'flex-1 rounded-xl border border-slate-500 bg-white py-2 font-bold text-slate-800 aria-disabled:opacity-40';

  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-40 mx-auto max-w-[430px]">
      {/* A button rather than href="#main": the hash is owned by HashRouter. */}
      <button
        type="button"
        onClick={() => document.getElementById('main')?.focus()}
        className="sr-only focus:not-sr-only focus:pointer-events-auto focus:!absolute focus:top-2 focus:right-2 focus:z-10 focus:rounded-xl focus:bg-brand-700 focus:!px-4 focus:!py-2 focus:font-bold focus:text-white"
      >
        דילוג לתוכן הראשי
      </button>
      <div
        ref={rootRef}
        onBlur={(e) => {
          if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget as Node)) setOpen(false);
        }}
      >
        <button
          ref={buttonRef}
          type="button"
          aria-label="תפריט נגישות"
          aria-expanded={open}
          aria-controls="a11y-panel"
          onClick={() => setOpen(!open)}
          className="pointer-events-auto absolute top-3 left-3 flex h-11 w-11 items-center justify-center rounded-full bg-brand-700 text-white shadow-lg ring-2 ring-white"
        >
          <svg aria-hidden="true" viewBox="0 0 24 24" className="h-7 w-7" fill="currentColor">
            <circle cx="12" cy="4" r="2" />
            <path d="M21 8.5c-2.8.8-5.9 1.2-9 1.2S5.8 9.3 3 8.5l-.5 1.9c2 .6 4.2 1 6.5 1.200V22h2v-5.500h2V22h2V11.600c2.3-.2 4.5-.6 6.500-1.200z" />
          </svg>
        </button>
        {open && (
          <section
            id="a11y-panel"
            aria-labelledby="a11y-title"
            className="pointer-events-auto absolute top-16 left-3 max-h-[calc(100dvh-5rem)] w-72 max-w-[calc(100%-1.5rem)] space-y-3 overflow-y-auto rounded-2xl border border-slate-500 bg-white p-4 text-sm text-slate-800 shadow-2xl"
          >
            <h2 id="a11y-title" className="text-base font-extrabold">הגדרות נגישות</h2>
            <div role="group" aria-label="גודל טקסט" className="flex items-center gap-2">
              <button type="button" className={step} aria-label="א− הקטנת טקסט" aria-disabled={index === 0} onClick={() => settings.setFontScale(FONT_SCALES[Math.max(0, index - 1)])}>
                א−
              </button>
              <span role="status" className="min-w-14 text-center font-bold">
                <span className="sr-only">גודל טקסט </span>
                {settings.fontScale}%
              </span>
              <button type="button" className={step} aria-label="א+ הגדלת טקסט" aria-disabled={index === FONT_SCALES.length - 1} onClick={() => settings.setFontScale(FONT_SCALES[Math.min(FONT_SCALES.length - 1, index + 1)])}>
                א+
              </button>
            </div>
            {FLAGS.map(({ key, label }) => (
              <button
                key={key}
                type="button"
                aria-pressed={settings[key]}
                onClick={() => settings.toggle(key)}
                className={`flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-start font-medium ${settings[key] ? 'border-brand-700 bg-brand-700 text-white' : 'border-slate-500 bg-white text-slate-800'}`}
              >
                {label}
                <span aria-hidden="true">{settings[key] ? '✓' : ''}</span>
              </button>
            ))}
            <button type="button" onClick={settings.reset} className="w-full rounded-xl border border-slate-500 py-2 font-medium">
              איפוס הגדרות
            </button>
            <Link to="/accessibility" onClick={() => setOpen(false)} className="block text-center font-bold text-brand-700 underline">
              הצהרת נגישות
            </Link>
          </section>
        )}
      </div>
    </div>
  );
}
