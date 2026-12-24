import { useRef, useState, type ReactNode } from 'react';
import { useDialog } from '../a11y/useDialog';
import { AREAS } from '../data/questions';
import { monthKey, monthLabel } from '../data/moveIn';
import { useT, type MessageKey } from '../i18n';
import { optionLabel } from '../i18n/labels';
import {
  AGE_RANGE,
  BUDGET_RANGE,
  EMPTY_FILTERS,
  MOVE_IN_RANGE,
  activeFilterCount,
  isSectionActive,
  moveInMode,
  resetSection,
  setMoveInMode,
  setMoveInMonth,
  toggleArea,
  toggleLifestyle,
  toggleTrait,
  type MoveInMode,
  type Section,
  type SearchFilters,
  type TraitKey,
} from '../matching/searchFilters';
import type { TraitKey as LifestyleKey } from '../matching/cardData';
import { Chip, SegmentedControl, type SegmentOption } from './design';
import RangeSlider from './RangeSlider';

/** Short condition names from the approved design (the four conditions the profile data supports). */
const COND_LABEL: Record<TraitKey, MessageKey> = {
  smokes: 'filters.condSmoking',
  hasPet: 'filters.condPets',
  keepsShabbat: 'filters.condShabbat',
  keepsKosher: 'filters.condKosher',
};
const COND_ORDER: TraitKey[] = ['smokes', 'hasPet', 'keepsShabbat', 'keepsKosher'];
const LIFESTYLE: { key: LifestyleKey; label: MessageKey }[] = [
  { key: 'workFromHome', label: 'card.traitWorkFromHome' },
  { key: 'quiet', label: 'card.traitQuiet' },
  { key: 'earlyBird', label: 'card.traitEarlyBird' },
  { key: 'nightOwl', label: 'card.traitNightOwl' },
  { key: 'hostsFriends', label: 'card.traitHostsFriends' },
];

interface Props {
  filters: SearchFilters;
  onChange: (f: SearchFilters) => void;
  /** Number of people the current filters leave. */
  count: number;
  onClose: () => void;
}

function Card({ title, subtitle, section, filters, onChange, isActive, onReset, children }: {
  title: string;
  subtitle?: string;
  section: Section;
  /** Overrides for a card that covers more than one section (conditions: include + exclude). */
  isActive?: boolean;
  onReset?: () => void;
  filters: SearchFilters;
  onChange: (f: SearchFilters) => void;
  children: ReactNode;
}) {
  const { t } = useT();
  return (
    <section className="rounded-2xl border border-brand-200 bg-brand-50 p-4">
      <div className="mb-3 flex items-start justify-between gap-2">
        <div>
          <h3 className="text-lg font-bold">{title}</h3>
          {subtitle && <p className="text-xs text-slate-600">{subtitle}</p>}
        </div>
        <button
          type="button"
          disabled={!(isActive ?? isSectionActive(filters, section))}
          onClick={() => (onReset ? onReset() : onChange(resetSection(filters, section)))}
          className="min-h-[44px] shrink-0 px-1 text-xs font-semibold text-brand-600 disabled:text-slate-400"
        >
          {t('filters.resetSection')}
          <span className="sr-only"> {title}</span>
        </button>
      </div>
      {children}
    </section>
  );
}

export default function FilterSheet({ filters, onChange, count, onClose }: Props) {
  const { t, lang, locale } = useT();
  const ref = useRef<HTMLDivElement>(null);
  useDialog(ref, onClose);
  const [query, setQuery] = useState('');

  const shekel = (n: number) => `₪${n.toLocaleString(locale)}`;
  const [aMin, aMax] = filters.age;
  const [bMin, bMax] = filters.budget;
  const [mMin] = filters.moveIn;
  const active = activeFilterCount(filters);
  const ageValue = t('filters.ageValue', { min: aMin, max: aMax >= AGE_RANGE.max ? `${AGE_RANGE.max}+` : aMax });
  const budgetValue = `${shekel(bMin)} – ${shekel(bMax)}${bMax >= BUDGET_RANGE.max ? '+' : ''}`;
  const mode = moveInMode(filters);

  const genderOptions: SegmentOption<'f' | 'm' | 'all'>[] = [
    { value: 'f', variant: 'female', ariaLabel: t('filters.genderFemale'), label: <>♀ {t('filters.genderFemale')}</> },
    { value: 'm', variant: 'male', ariaLabel: t('filters.genderMale'), label: <>♂ {t('filters.genderMale')}</> },
    {
      value: 'all',
      variant: 'any',
      ariaLabel: t('filters.genderAny'),
      label: (
        <>
          <span className="text-fem-600">♀</span>
          <span className="text-masc-600">♂</span> {t('filters.genderAny')}
        </>
      ),
    },
  ];
  const moveInOptions: SegmentOption<MoveInMode>[] = [
    { value: 'soon', label: t('filters.moveInSoon') },
    { value: 'month', label: t('filters.moveInMonth') },
    { value: 'flexible', label: t('filters.moveInFlexible') },
  ];

  const q = query.trim().toLowerCase();
  const visibleAreas = AREAS.filter((a) => !q || optionLabel(lang, AREAS, a.id).toLowerCase().includes(q) || a.label.includes(q));
  const monthOffsets = Array.from({ length: MOVE_IN_RANGE.max + 1 }, (_, i) => i);
  const monthName = (offset: number) => `${offset === 0 ? t('filters.moveInNow') + ' · ' : ''}${monthLabel(monthKey(offset), locale)}${offset >= MOVE_IN_RANGE.max ? '+' : ''}`;

  return (
    <div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-label={t('filters.dialogLabel')} className="fixed inset-0 z-50 flex justify-center bg-black/40">
      <div className="mx-auto flex h-full w-full max-w-[430px] flex-col bg-white">
        <header className="flex items-center justify-between border-b border-slate-200 bg-white py-3 ps-14 pe-14">
          <div>
            <h2 className="text-xl font-extrabold">{t('filters.title')}</h2>
            <p className="text-xs text-slate-600">{active > 0 ? t('filters.activeCount', { n: active }) : t('filters.noneActive')}</p>
          </div>
          <button type="button" onClick={onClose} aria-label={t('filters.close')} className="flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-lg">
            <span aria-hidden="true">✕</span>
          </button>
        </header>

        <div className="flex-1 space-y-3 overflow-y-auto p-4">
          <Card title={t('filters.budget')} subtitle={t('filters.budgetHint')} section="budget" filters={filters} onChange={onChange}>
            <div className="mb-2 inline-block rounded-full border border-brand-200 bg-white px-3 py-1 text-sm font-bold text-brand-600" dir="ltr">{budgetValue}</div>
            <RangeSlider {...BUDGET_RANGE} value={filters.budget} onChange={(budget) => onChange({ ...filters, budget })} label={t('filters.budget')} ticks={[t('filters.minValue', { v: shekel(BUDGET_RANGE.min) }), t('filters.maxValue', { v: `${shekel(BUDGET_RANGE.max)}+` })]} />
          </Card>

          <Card title={t('filters.age')} subtitle={t('filters.ageHint')} section="age" filters={filters} onChange={onChange}>
            <div className="mb-2 inline-block rounded-full border border-brand-200 bg-white px-3 py-1 text-sm font-bold text-brand-600">{ageValue}</div>
            <RangeSlider {...AGE_RANGE} value={filters.age} onChange={(age) => onChange({ ...filters, age })} label={t('filters.age')} ticks={[t('filters.minValue', { v: AGE_RANGE.min }), t('filters.maxValue', { v: `${AGE_RANGE.max}+` })]} />
          </Card>

          <Card title={t('filters.gender')} subtitle={t('filters.genderHint')} section="gender" filters={filters} onChange={onChange}>
            <SegmentedControl label={t('filters.gender')} options={genderOptions} value={filters.gender} onChange={(gender) => onChange({ ...filters, gender })} />
          </Card>

          <Card title={t('filters.location')} section="areas" filters={filters} onChange={onChange}>
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label={t('filters.locationSearch')}
              placeholder={t('filters.locationSearch')}
              className="mb-3 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm placeholder:text-slate-500"
            />
            {filters.includeAreas.length > 0 && (
              <ul className="mb-3 flex flex-wrap gap-2">
                {filters.includeAreas.map((id) => {
                  const name = optionLabel(lang, AREAS, id);
                  return (
                    <li key={id}>
                      <button
                        type="button"
                        aria-label={t('filters.locationRemove', { name })}
                        onClick={() => onChange(toggleArea(filters, id, 'include'))}
                        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-brand-500 bg-white px-3.5 text-sm font-medium text-brand-600"
                      >
                        {name} <span aria-hidden="true">×</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
            <ul aria-label={t('filters.locationList')} className="divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-200 bg-white">
              {visibleAreas.map((a) => {
                const inc = filters.includeAreas.includes(a.id);
                const exc = filters.excludeAreas.includes(a.id);
                const name = optionLabel(lang, AREAS, a.id);
                return (
                  <li key={a.id} className="flex items-center gap-1 ps-3">
                    <label className="flex min-h-[48px] flex-1 cursor-pointer items-center gap-3">
                      <input type="checkbox" checked={inc} onChange={() => onChange(toggleArea(filters, a.id, 'include'))} className="h-5 w-5 accent-brand-500" />
                      <span className="text-sm">{name}</span>
                      {exc && <span className="text-xs font-bold text-no-800"><span aria-hidden="true">✕ </span>{t('filters.locationExcluded')}</span>}
                    </label>
                    <button
                      type="button"
                      aria-pressed={exc}
                      aria-label={t('filters.locationExclude', { name })}
                      onClick={() => onChange(toggleArea(filters, a.id, 'exclude'))}
                      className={`flex min-h-[48px] min-w-[48px] items-center justify-center text-sm ${exc ? 'bg-no-50 font-bold text-no-800' : 'text-slate-500'}`}
                    >
                      <span aria-hidden="true">✕</span>
                    </button>
                  </li>
                );
              })}
              {visibleAreas.length === 0 && <li className="p-3 text-sm text-slate-600">{t('filters.locationNone')}</li>}
            </ul>
            <p className="mt-2 text-xs text-slate-600">{t('filters.locationNote', { n: AREAS.length })}</p>
          </Card>

          <Card title={t('filters.moveIn')} section="moveIn" filters={filters} onChange={onChange}>
            <SegmentedControl label={t('filters.moveIn')} options={moveInOptions} value={mode} onChange={(m) => onChange(setMoveInMode(filters, m))} />
            {mode === 'month' && (
              <label className="mt-3 block">
                <span className="mb-1 block text-xs font-medium text-slate-600">{t('filters.moveInPick')}</span>
                <select
                  value={mMin}
                  onChange={(e) => onChange(setMoveInMonth(filters, Number(e.target.value)))}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm"
                >
                  {monthOffsets.map((o) => (
                    <option key={o} value={o}>{monthName(o)}</option>
                  ))}
                </select>
              </label>
            )}
          </Card>

          <Card
            title={t('filters.conditions')}
            section="include"
            filters={filters}
            onChange={onChange}
            isActive={isSectionActive(filters, 'include') || isSectionActive(filters, 'exclude')}
            onReset={() => onChange(resetSection(resetSection(filters, 'include'), 'exclude'))}
          >
            <p className="mb-3 text-xs text-slate-600">{t('filters.conditionsHint')}</p>
            <h4 className="mb-2 text-sm font-bold text-ok-800"><span aria-hidden="true">✓ </span>{t('filters.required')}</h4>
            <div role="group" aria-label={t('filters.required')} className="flex flex-wrap gap-2">
              {COND_ORDER.map((k) => (
                <Chip key={k} variant="required" selected={filters.include.includes(k)} disabled={filters.exclude.includes(k)} onClick={() => onChange(toggleTrait(filters, k, 'include'))}>
                  {t(COND_LABEL[k])}
                </Chip>
              ))}
            </div>
            <hr className="my-3 border-slate-200" />
            <h4 className="mb-2 text-sm font-bold text-no-800"><span aria-hidden="true">✕ </span>{t('filters.excluded')}</h4>
            <div role="group" aria-label={t('filters.excluded')} className="flex flex-wrap gap-2">
              {COND_ORDER.map((k) => (
                <Chip key={k} variant="excluded" selected={filters.exclude.includes(k)} disabled={filters.include.includes(k)} onClick={() => onChange(toggleTrait(filters, k, 'exclude'))}>
                  {t(COND_LABEL[k])}
                </Chip>
              ))}
            </div>
          </Card>

          <Card title={t('filters.lifestyle')} subtitle={t('filters.lifestyleHint')} section="lifestyle" filters={filters} onChange={onChange}>
            <div className="flex flex-wrap gap-2">
              {LIFESTYLE.map((l) => (
                <Chip key={l.key} variant="lifestyle" selected={filters.lifestyle.includes(l.key)} onClick={() => onChange(toggleLifestyle(filters, l.key))}>
                  {t(l.label)}
                </Chip>
              ))}
            </div>
          </Card>
        </div>

        <footer className="flex gap-3 border-t border-slate-200 bg-white p-4">
          <button
            type="button"
            disabled={active === 0}
            onClick={() => onChange({ ...EMPTY_FILTERS, text: filters.text })}
            className="min-h-[48px] rounded-xl border border-slate-300 bg-brand-50 px-5 font-semibold text-brand-600 disabled:text-slate-400"
          >
            {t('filters.resetAll')}
          </button>
          <button type="button" onClick={onClose} className="min-h-[48px] flex-1 rounded-xl bg-brand-500 font-bold text-white">
            {t('filters.show', { n: count })}
          </button>
        </footer>
      </div>
    </div>
  );
}
