import { useEffect, useRef, useState } from 'react';
import { useT } from '../i18n';
import { CheckIcon, ChevronDownIcon, SortIcon } from './icons';

export interface SortOption<T extends string> {
  id: T;
  label: string;
  /** Language of the label text when it differs from the interface (e.g. native language names). */
  lang?: string;
}

/**
 * Compact "Sort by" dropdown (WAI-ARIA menu button with radio items). The button shows the current choice,
 * the open menu marks it with a check, and choosing an option closes the menu and returns focus to the button.
 * Arrow keys, Home/End, Escape and outside clicks work; the menu opens toward the end edge of the screen.
 */
export default function SortMenu<T extends string>({
  label,
  options,
  value,
  onChange,
  compact = false,
  small = false,
}: {
  label: string;
  options: SortOption<T>[];
  value: T;
  onChange: (v: T) => void;
  /** Settings-row style: only the current value and a chevron (the row supplies the label); the menu opens toward the start edge of the button. */
  compact?: boolean;
  /** A smaller button that sits in a screen's top bar, the height of the round theme button. */
  small?: boolean;
}) {
  const { t } = useT();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const current = options.find((o) => o.id === value) ?? options[0];

  useEffect(() => {
    if (!open) return;
    refs.current[Math.max(0, options.findIndex((o) => o.id === value))]?.focus();
    function onDown(e: PointerEvent) {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  function close(focusButton = true) {
    setOpen(false);
    if (focusButton) button.current?.focus();
  }

  function onKey(e: React.KeyboardEvent, i: number) {
    const n = options.length;
    if (e.key === 'Escape') close();
    else if (e.key === 'ArrowDown') refs.current[(i + 1) % n]?.focus();
    else if (e.key === 'ArrowUp') refs.current[(i - 1 + n) % n]?.focus();
    else if (e.key === 'Home') refs.current[0]?.focus();
    else if (e.key === 'End') refs.current[n - 1]?.focus();
    else if (e.key === 'Tab') setOpen(false);
    else return;
    if (e.key !== 'Tab') e.preventDefault();
  }

  return (
    <div ref={root} className="relative inline-block">
      <button
        ref={button}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`${label}: ${current.label}`}
        onClick={() => setOpen((o) => !o)}
        className={`flex items-center border text-slate-800 ${small ? 'min-h-[40px] gap-1 rounded-full px-2.5 text-xs' : 'min-h-[44px] gap-2 rounded-xl px-3 text-sm'} ${compact ? 'border-brand-200 bg-brand-50' : 'border-slate-300 bg-white shadow-sm'}`}
      >
        {!compact && <SortIcon size={18} className="shrink-0 text-brand-600" />}
        {!compact && <span className="text-xs text-slate-600">{label}</span>}
        <span lang={current.lang} className="font-semibold">{current.label}</span>
        <ChevronDownIcon size={16} className={`shrink-0 text-slate-600 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div role="menu" aria-label={label} className={`absolute top-full z-30 mt-1 min-w-full overflow-hidden rounded-xl border border-slate-200 bg-white py-1 shadow-lg ${compact ? 'end-0' : 'start-0'}`}>
          {options.map((o, i) => {
            const on = o.id === value;
            return (
              <button
                key={o.id}
                ref={(el) => {
                  refs.current[i] = el;
                }}
                type="button"
                role="menuitemradio"
                aria-checked={on}
                lang={o.lang}
                onKeyDown={(e) => onKey(e, i)}
                onClick={() => {
                  close();
                  if (!on) onChange(o.id);
                }}
                className={`flex min-h-[44px] w-full items-center justify-between gap-4 whitespace-nowrap px-4 text-start text-sm hover:bg-slate-50 ${on ? 'font-bold text-brand-700' : 'text-slate-800'}`}
              >
                {o.label}
                {on ? <CheckIcon size={18} className="text-brand-600" /> : <span aria-hidden="true" className="w-[18px]" />}
                {on && <span className="sr-only">{t('matches.sortSelected')}</span>}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
