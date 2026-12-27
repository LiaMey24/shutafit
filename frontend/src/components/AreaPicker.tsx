import { useId, useRef, useState, type KeyboardEvent } from 'react';
import { CloseIcon } from './icons';
import { MAX_AREA_LENGTH, searchAreas, toAreaId } from '../data/areas';
import { areaText } from '../data/areaText';
import { useT } from '../i18n';

/** Free typing with suggestions of cities and neighborhoods; the picked areas show as removable chips. */
export default function AreaPicker({ label, value, onChange }: { label: string; value: string[]; onChange: (v: string[]) => void }) {
  const { t, lang } = useT();
  const areaLabel = (id: string) => areaText(lang, id);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(-1);
  const [status, setStatus] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const listId = useId();

  const typed = toAreaId(query);
  const matches = searchAreas(query, value);
  const options = [...matches];
  if (typed && !value.includes(typed) && !matches.some((m) => m.id === typed)) options.push({ id: typed, label: t('areaPicker.addTyped', { text: typed }) });

  function add(id: string) {
    if (!value.includes(id)) onChange([...value, id]);
    setStatus(t('areaPicker.added', { name: areaLabel(id) }));
    setQuery('');
    setActive(-1);
  }

  function remove(id: string) {
    onChange(value.filter((x) => x !== id));
    setStatus(t('areaPicker.removed', { name: areaLabel(id) }));
    // The chip that had the focus is gone.
    inputRef.current?.focus();
  }

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && options.length) {
      e.preventDefault();
      const step = e.key === 'ArrowDown' ? 1 : -1;
      setActive((i) => (i < 0 && step < 0 ? options.length - 1 : (i + step + options.length) % options.length));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const pick = options[active] ?? options[0];
      if (pick) add(pick.id);
    } else if (e.key === 'Escape') {
      setQuery('');
      setActive(-1);
    }
  }

  return (
    <div className="space-y-3">
      <span role="status" className="sr-only">{status}</span>
      {value.length > 0 && (
        <div role="group" aria-label={label} className="flex flex-wrap gap-2">
          {value.map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => remove(id)}
              aria-label={t('areaPicker.remove', { name: areaLabel(id) })}
              className="rounded-full border border-brand-500 bg-brand-500 px-3.5 py-1.5 text-sm text-white transition"
            >
              <span className="inline-flex items-center gap-1.5">{areaLabel(id)}<CloseIcon size={14} /></span>
            </button>
          ))}
        </div>
      )}

      <div className="space-y-1">
        <input
          ref={inputRef}
          role="combobox"
          aria-label={t('areaPicker.search')}
          aria-expanded={options.length > 0}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={active >= 0 && options[active] ? `${listId}-${active}` : undefined}
          maxLength={MAX_AREA_LENGTH}
          placeholder={t('areaPicker.placeholder')}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(-1);
          }}
          onKeyDown={onKeyDown}
          className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 placeholder:text-slate-500 focus:border-brand-400"
        />
        <ul id={listId} role="listbox" aria-label={t('areaPicker.suggestions')} className={options.length ? 'overflow-hidden rounded-xl border border-slate-200 bg-white' : 'hidden'}>
          {options.map((o, i) => (
            <li
              key={o.id}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => add(o.id)}
              className={`cursor-pointer px-3.5 py-2 text-sm ${i === active ? 'bg-brand-50 text-brand-700' : 'text-slate-700 hover:bg-slate-100'}`}
            >
              {o.label}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
