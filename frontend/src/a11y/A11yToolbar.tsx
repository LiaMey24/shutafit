import { useId, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useT, type MessageKey } from '../i18n';
import { TEXT_SCALES, useA11y, type A11yToggle } from './useA11y';
import { useDialog } from './useDialog';
import { CloseIcon } from '../components/icons';

const TOGGLES: { key: A11yToggle; label: MessageKey; hint: MessageKey }[] = [
  { key: 'highContrast', label: 'a11y.highContrast', hint: 'a11y.highContrastHint' },
  { key: 'highlightLinks', label: 'a11y.highlightLinks', hint: 'a11y.highlightLinksHint' },
  { key: 'readableFont', label: 'a11y.readableFont', hint: 'a11y.readableFontHint' },
  { key: 'stopAnimations', label: 'a11y.stopAnimations', hint: 'a11y.stopAnimationsHint' },
];

function ToggleRow({ k, label, hint }: { k: A11yToggle; label: string; hint: string }) {
  const { t } = useT();
  const on = useA11y((s) => s[k]);
  const toggle = useA11y((s) => s.toggle);
  const hintId = useId();
  return (
    <li>
      <button
        type="button"
        aria-pressed={on}
        aria-describedby={hintId}
        onClick={() => toggle(k)}
        className={`flex w-full items-center justify-between gap-3 rounded-xl border-2 px-3.5 py-2.5 text-start ${
          on ? 'border-brand-600 bg-brand-50 text-brand-700' : 'border-slate-200 bg-white text-slate-800'
        }`}
      >
        <span>
          <span className="block font-medium">{label}</span>
          <span id={hintId} className="block text-xs text-slate-600">
            {hint}
          </span>
        </span>
        <span className="shrink-0 text-sm font-bold">{on ? t('a11y.on') : t('a11y.off')}</span>
      </button>
    </li>
  );
}

function A11yDialog({ onClose }: { onClose: () => void }) {
  const { t, lang } = useT();
  const ref = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const textScale = useA11y((s) => s.textScale);
  const stepText = useA11y((s) => s.stepText);
  const reset = useA11y((s) => s.reset);
  useDialog(ref, onClose);

  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-black/50 sm:items-center" onClick={onClose}>
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        className="max-h-[90dvh] w-full max-w-[430px] overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-3xl"
      >
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 id={titleId} className="text-xl font-extrabold text-slate-900">
            {t('a11y.menu')}
          </h2>
          <button type="button" onClick={onClose} aria-label={t('a11y.close')} className="flex h-11 w-11 items-center justify-center rounded-full text-slate-600">
            <CloseIcon size={22} />
          </button>
        </div>

        <section aria-labelledby={`${titleId}-size`} className="mb-4">
          <h3 id={`${titleId}-size`} className="mb-2 text-sm font-bold text-slate-600">
            {t('a11y.textSize')}
          </h3>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => stepText(-1)}
              disabled={textScale <= TEXT_SCALES[0]}
              className="rounded-xl border-2 border-slate-200 px-4 py-2 font-bold disabled:opacity-40"
            >
              <span aria-hidden="true">{lang === 'he' ? 'א' : 'A'}-</span>
              <span className="sr-only">{t('a11y.smaller')}</span>
            </button>
            <output aria-live="polite" className="flex-1 text-center font-bold">
              {textScale}%
            </output>
            <button
              type="button"
              onClick={() => stepText(1)}
              disabled={textScale >= TEXT_SCALES[TEXT_SCALES.length - 1]}
              className="rounded-xl border-2 border-slate-200 px-4 py-2 font-bold disabled:opacity-40"
            >
              <span aria-hidden="true">{lang === 'he' ? 'א' : 'A'}+</span>
              <span className="sr-only">{t('a11y.larger')}</span>
            </button>
          </div>
        </section>

        <ul className="space-y-2">
          {TOGGLES.map((x) => (
            <ToggleRow key={x.key} k={x.key} label={t(x.label)} hint={t(x.hint)} />
          ))}
        </ul>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <button type="button" onClick={reset} className="rounded-xl border-2 border-slate-200 px-4 py-2 text-sm font-medium text-slate-700">
            {t('a11y.reset')}
          </button>
          <Link to="/accessibility" onClick={onClose} className="text-sm font-bold text-brand-700 underline">
            {t('a11y.statement')}
          </Link>
        </div>
      </div>
    </div>
  );
}

/** Floating accessibility button, shown on every screen, and its settings dialog. */
export default function A11yToolbar() {
  const { t } = useT();
  const [open, setOpen] = useState(false);
  return (
    <>
      {/* Top END corner, the mirror of the Home button (top start): content never scrolls under it from the side, so pages need no side gutter. */}
      <div className="pointer-events-none fixed inset-x-0 top-0 z-[55] mx-auto max-w-[430px]">
        <button
          type="button"
          aria-label={t('a11y.menu')}
          aria-haspopup="dialog"
          aria-expanded={open}
          onClick={() => setOpen(true)}
          className="a11y-fab pointer-events-auto absolute end-3 top-[10px] flex h-[44px] w-[44px] items-center justify-center rounded-full bg-brand-700 text-white shadow-lg ring-1 ring-white/60"
        >
          <svg aria-hidden="true" viewBox="0 0 24 24" width="24" height="24" fill="currentColor">
            <circle cx="12" cy="4" r="2" />
            <path d="M4 7.5c2.6.7 5.3 1 8 1s5.4-.3 8-1l.5 1.9c-2.1.6-4.3.9-6.5 1.1V14l2 7h-2.1L12 15.5 10.1 21H8l2-7v-3.5c-2.2-.2-4.4-.5-6.5-1.1z" />
          </svg>
        </button>
      </div>
      {open && <A11yDialog onClose={() => setOpen(false)} />}
    </>
  );
}
