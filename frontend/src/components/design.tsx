import { useState, type ReactNode } from 'react';
import { CHIP_MARK, CHIP_NEUTRAL, CHIP_SELECTED, TAP_TARGET, type ChipVariant } from '../design/tokens';
import { LANGS, useLang, useT, type Lang } from '../i18n';
import { radioKeys } from './ui';

/**
 * Toggle chip. Unselected = neutral gray; selected = the variant's colour (see design/tokens.ts).
 * A toggle button (aria-pressed). `disabled` is used e.g. when the same condition is already
 * chosen on the opposite side (required vs. excluded).
 */
export function Chip({
  variant = 'brand',
  selected,
  disabled = false,
  onClick,
  children,
  className = '',
}: {
  variant?: ChipVariant;
  selected: boolean;
  disabled?: boolean;
  onClick?: () => void;
  children: ReactNode;
  className?: string;
}) {
  const mark = CHIP_MARK[variant][selected ? 0 : 1];
  return (
    <button
      type="button"
      aria-pressed={selected}
      disabled={disabled}
      onClick={onClick}
      className={`${TAP_TARGET} inline-flex items-center justify-center gap-1.5 rounded-full border px-4 py-2 text-sm transition disabled:cursor-not-allowed disabled:opacity-45 ${selected ? CHIP_SELECTED[variant] : CHIP_NEUTRAL} ${className}`}
    >
      {mark && <span aria-hidden="true">{mark}</span>}
      {children}
    </button>
  );
}

/**
 * Read-only tag in a semantic colour (e.g. on a profile card). Same look as a selected Chip.
 * `srLabel` is spoken before the text so the meaning never depends on colour or glyph alone.
 */
export function Tag({ variant, srLabel, children, className = '' }: { variant: ChipVariant; srLabel?: string; children: ReactNode; className?: string }) {
  const mark = CHIP_MARK[variant][0];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm ${CHIP_SELECTED[variant]} ${className}`}>
      {srLabel && <span className="sr-only">{srLabel}: </span>}
      {/* The mark comes first, so it sits at the start edge: physical left in English, physical right in Hebrew. */}
      {mark && <span aria-hidden="true">{mark === '●' ? '○' : mark}</span>}
      {children}
    </span>
  );
}

export interface SegmentOption<V extends string> {
  value: V;
  label: ReactNode;
  /** Plain-text name for screen readers when the visible label contains symbols. */
  ariaLabel?: string;
  /** Language of the label text, when it differs from the interface (e.g. "English" in Hebrew mode). */
  lang?: string;
  variant?: ChipVariant;
}

/**
 * Segmented single-choice control (radiogroup with roving tabindex and arrow keys, direction-aware).
 * Selected segment: brand purple, or the option's own variant colour (e.g. gender).
 */
export function SegmentedControl<V extends string>({
  label,
  options,
  value,
  onChange,
  className = '',
}: {
  label: string;
  options: SegmentOption<V>[];
  value: V | undefined;
  onChange: (v: V) => void;
  className?: string;
}) {
  const current = options.findIndex((o) => o.value === value);
  return (
    <div role="radiogroup" aria-label={label} className={`flex gap-2 ${className}`}>
      {options.map((o, i) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={on}
            aria-label={o.ariaLabel}
            lang={o.lang}
            tabIndex={on || (current < 0 && i === 0) ? 0 : -1}
            onClick={() => onChange(o.value)}
            onKeyDown={(e) => radioKeys(e, i, options.length, (n) => onChange(options[n].value))}
            className={`${TAP_TARGET} flex-1 rounded-xl border px-3 py-2 text-sm transition ${on ? CHIP_SELECTED[o.variant ?? 'brand'] : CHIP_NEUTRAL}`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/** Hebrew / English switch. Changing it persists the choice and flips <html lang dir> immediately. */
export function LanguageSwitch({ className = '' }: { className?: string }) {
  const lang = useLang((s) => s.lang);
  const setLang = useLang((s) => s.setLang);
  const { t } = useT();
  const [announce, setAnnounce] = useState('');
  const options: SegmentOption<Lang>[] = LANGS.map((l) => ({ value: l, label: l === 'he' ? 'עברית' : 'English', lang: l }));
  return (
    <div className={className}>
      <SegmentedControl
        label={t('lang.interfaceLanguage')}
        options={options}
        value={lang}
        onChange={(l) => {
          if (l === lang) return;
          setLang(l);
          setAnnounce(l === 'he' ? 'השפה שונתה לעברית' : 'Language changed to English');
        }}
      />
      <p role="status" className="sr-only">{announce}</p>
    </div>
  );
}
