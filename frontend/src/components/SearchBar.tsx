import { activeFilterCount, type FilterScope, type SearchFilters } from '../matching/searchFilters';
import { useFilters } from '../store/useFilters';
import { useT } from '../i18n';
import { FiltersIcon } from './icons';

/**
 * Text search plus the button that opens the filter sheet. Discover uses the shared filter store; Matches passes its own
 * `filters` / `onChange`, so the two screens never filter each other.
 */
export default function SearchBar({ onOpenFilters, scope = 'discover', filters: own, onChange }: { onOpenFilters: () => void; scope?: FilterScope; filters?: SearchFilters; onChange?: (f: SearchFilters) => void }) {
  const { t, tp } = useT();
  const shared = useFilters((s) => s.filters);
  const setShared = useFilters((s) => s.set);
  const filters = own ?? shared;
  const setFilters = onChange ?? setShared;
  const count = activeFilterCount(filters, scope);
  return (
    <div className="flex gap-2">
      <input
        type="search"
        aria-label={t('search.label')}
        value={filters.text}
        onChange={(e) => setFilters({ ...filters, text: e.target.value })}
        placeholder={t('search.placeholder')}
        className="min-w-0 flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
      />
      <button
        type="button"
        onClick={onOpenFilters}
        className={`relative min-h-[44px] rounded-xl px-3 py-2 text-sm font-semibold shadow-sm ${count ? 'bg-brand-600 text-white' : 'bg-white text-slate-700'}`}
      >
        <span className="inline-flex items-center gap-1.5"><FiltersIcon size={18} />{t('search.filters')}</span>
        {count > 0 && <span className="sr-only">{tp('search.activeFilters', count)}</span>}
        {count > 0 && (
          <span aria-hidden="true" className="absolute -top-1.5 -start-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-coral-700 px-1 text-[11px] font-bold text-white">
            {count}
          </span>
        )}
      </button>
    </div>
  );
}
