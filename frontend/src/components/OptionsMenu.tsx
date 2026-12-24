import { useEffect, useRef, useState } from 'react';
import { MoreIcon } from './icons';

export interface MenuItem {
  label: string;
  onSelect: () => void;
  danger?: boolean;
}

/**
 * Small "⋮" options menu (WAI-ARIA menu button): Enter/Space/ArrowDown open it, arrow keys move,
 * Escape and outside clicks close it, and focus returns to the button.
 */
export default function OptionsMenu({ label, items }: { label: string; items: MenuItem[] }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  useEffect(() => {
    if (!open) return;
    refs.current[0]?.focus();
    function onDown(e: PointerEvent) {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
  }, [open]);

  function close(focusButton = true) {
    setOpen(false);
    if (focusButton) button.current?.focus();
  }

  function onMenuKey(e: React.KeyboardEvent, i: number) {
    const n = items.length;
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
    <div ref={root} className="relative">
      <button
        ref={button}
        type="button"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full text-slate-600 hover:bg-slate-100"
      >
        <MoreIcon />
      </button>
      {open && (
        <div role="menu" aria-label={label} className="absolute end-0 top-full z-30 mt-1 min-w-[11rem] overflow-hidden rounded-xl border border-slate-200 bg-white py-1 shadow-lg">
          {items.map((it, i) => (
            <button
              key={it.label}
              ref={(el) => {
                refs.current[i] = el;
              }}
              type="button"
              role="menuitem"
              onKeyDown={(e) => onMenuKey(e, i)}
              onClick={() => {
                close(false);
                it.onSelect();
              }}
              className={`block min-h-[44px] w-full px-4 text-start text-sm ${it.danger ? 'font-semibold text-coral-700' : 'text-slate-800'} hover:bg-slate-50`}
            >
              {it.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
