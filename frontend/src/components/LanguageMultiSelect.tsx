import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { LANGUAGE_IDS, MAX_LANGUAGES, PINNED_LANGUAGE_IDS, normalizeLanguages } from '../data/languages';
import { useT } from '../i18n';
import { languageLabel } from '../i18n/labels';
import { CheckIcon, ChevronDownIcon, CloseIcon } from './icons';

/** Lowercase and strip accents so "espanol" finds "Español". */
const fold = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase();

/**
 * Searchable multi-select for spoken languages (onboarding, My Profile and the Discover filter use this one component).
 * A combobox + listbox with a search field; the selected languages are removable chips below it. Values are the stable
 * language ids (ISO 639 codes), never the labels. The search matches the name in the interface language, the English name
 * and the code. At most `max` languages can be chosen (the same limit the backend enforces).
 */
export default function LanguageMultiSelect({ value, onChange, label, max = MAX_LANGUAGES }: { value: string[] | undefined; onChange: (next: string[]) => void; label: string; max?: number }) {
  const { t, lang } = useT();
  const selected = useMemo(() => normalizeLanguages(value), [value]);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const uid = useId();

  const options = useMemo(() => {
    const collator = new Intl.Collator(lang === 'he' ? 'he-IL' : 'en');
    const rest = LANGUAGE_IDS.filter((id) => !(PINNED_LANGUAGE_IDS as readonly string[]).includes(id));
    // Pinned languages first (in their set order), then everything else alphabetically in the interface language.
    const ids = [...PINNED_LANGUAGE_IDS, ...rest.sort((a, b) => collator.compare(languageLabel(a, lang), languageLabel(b, lang)))];
    return ids.map((id) => ({ id, name: languageLabel(id, lang), search: fold(`${languageLabel(id, lang)} ${languageLabel(id, 'en')} ${id}`) }));
  }, [lang]);

  const shown = useMemo(() => {
    const q = fold(query.trim());
    return q ? options.filter((o) => o.search.includes(q)) : options;
  }, [options, query]);

  useEffect(() => setActive(0), [query, open]);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
  }, [open]);
  useEffect(() => {
    if (open) listRef.current?.children[active]?.scrollIntoView?.({ block: 'nearest' });
  }, [active, open]);

  const atMax = selected.length >= max;
  const toggle = (id: string) => {
    if (selected.includes(id)) onChange(selected.filter((x) => x !== id));
    else if (!atMax) onChange(normalizeLanguages([...selected, id]));
  };

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!open) setOpen(true);
      else setActive((i) => Math.min(shown.length - 1, i + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((i) => Math.max(0, i - 1));
    } else if (e.key === 'Enter') {
      if (open && shown[active]) {
        e.preventDefault(); // choosing a language must not submit a surrounding form
        toggle(shown[active].id);
      }
    } else if (e.key === 'Escape') {
      if (open) {
        e.preventDefault();
        e.stopPropagation(); // closes the list, not a surrounding dialog
        setOpen(false);
      }
    } else if (e.key === 'Home' && open) {
      e.preventDefault();
      setActive(0);
    } else if (e.key === 'End' && open) {
      e.preventDefault();
      setActive(shown.length - 1);
    }
  }

  const listId = `${uid}-list`;
  return (
    <div ref={root}>
      <div className="relative">
        <input
          type="text"
          role="combobox"
          aria-label={label}
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={open && shown[active] ? `${uid}-opt-${shown[active].id}` : undefined}
          autoComplete="off"
          value={query}
          placeholder={t('languages.searchPlaceholder')}
          onFocus={() => setOpen(true)}
          onClick={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onKeyDown={onKeyDown}
          className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white ps-3.5 pe-10 text-sm placeholder:text-slate-500 focus:border-brand-400"
        />
        <ChevronDownIcon size={18} className={`pointer-events-none absolute end-3 top-1/2 -translate-y-1/2 text-slate-500 transition-transform ${open ? 'rotate-180' : ''}`} />
        {open && (
          <ul id={listId} ref={listRef} role="listbox" aria-multiselectable="true" aria-label={label} className="absolute inset-x-0 top-full z-30 mt-1 max-h-64 overflow-y-auto rounded-xl border border-slate-200 bg-white py-1 shadow-lg">
            {shown.length === 0 && (
              <li role="presentation" className="px-4 py-3 text-sm text-slate-600">{t('languages.noResults')}</li>
            )}
            {shown.map((o, i) => {
              const on = selected.includes(o.id);
              const blocked = !on && atMax;
              return (
                <li
                  key={o.id}
                  id={`${uid}-opt-${o.id}`}
                  role="option"
                  aria-selected={on}
                  aria-disabled={blocked || undefined}
                  onMouseDown={(e) => e.preventDefault()} // keep focus in the search field
                  onClick={() => toggle(o.id)}
                  className={`flex min-h-[44px] cursor-pointer items-center justify-between gap-3 px-4 text-sm ${i === active ? 'bg-brand-50' : ''} ${on ? 'font-bold text-brand-700' : blocked ? 'text-slate-400' : 'text-slate-800'}`}
                >
                  <span>{o.name}</span>
                  {on && <CheckIcon size={18} className="shrink-0 text-brand-600" />}
                </li>
              );
            })}
          </ul>
        )}
      </div>
      {selected.length > 0 && (
        <ul aria-label={t('languages.selected')} className="mt-3 flex flex-wrap gap-2">
          {selected.map((id) => {
            const name = languageLabel(id, lang);
            return (
              <li key={id}>
                <button
                  type="button"
                  onClick={() => toggle(id)}
                  aria-label={t('languages.remove', { name })}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-brand-200 bg-brand-50 ps-3.5 pe-2.5 text-sm font-medium text-brand-700"
                >
                  {name}
                  <CloseIcon size={14} />
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {atMax && <p role="status" className="mt-2 text-xs text-slate-600">{t('languages.maxReached', { n: max })}</p>}
    </div>
  );
}
