import type { ReactNode } from 'react';
import { AREAS, HABIT_QUESTIONS } from '../data/questions';
import { monthKey, monthLabel } from '../data/moveIn';
import { useT, type MessageKey } from '../i18n';
import { optionLabel } from '../i18n/labels';
import type { Profile } from '../types';
import { HabitScaleInput } from './HabitScale';
import { ChipSelect, Section } from './ui';
import { formatShekel } from '../data/format';

/**
 * The questionnaire fields that both onboarding and My Profile edit. They are shared so there is one set of controls
 * and one set of rules (budget range, at least one area, 1–5 habit scales). `card` wraps each group in the onboarding
 * card; without it the groups are plain headed blocks (used inside a My Profile section that is already a card).
 * `update` receives a function so quick taps never overwrite each other with a stale copy.
 */
type Update = (fn: (cur: Profile) => Profile) => void;

const input = 'w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 placeholder:text-slate-500 focus:border-brand-400';

function Group({ card, title, children }: { card: boolean; title: string; children: ReactNode }) {
  if (card) return <Section title={title}>{children}</Section>;
  return (
    <div>
      <h3 className="mb-1.5 text-sm font-medium text-slate-700">{title}</h3>
      {children}
    </div>
  );
}

export function HousingFields({ value, update, card = false }: { value: Profile; update: Update; card?: boolean }) {
  const { t, lang, locale } = useT();
  const f = value.filters;
  const setF = (patch: Partial<Profile['filters']>) => update((cur) => ({ ...cur, filters: { ...cur.filters, ...patch } }));
  const areaOptions = AREAS.map((o) => ({ id: o.id, label: optionLabel(lang, AREAS, o.id) }));
  return (
    <div className={card ? 'space-y-4' : 'space-y-5'}>
      <Group card={card} title={t('onboarding.step2.moveInSection')}>
        <label className="block space-y-1">
          <span className="text-sm font-medium">{t('onboarding.fields.moveIn')}</span>
          <select className={input} value={value.moveIn ?? ''} onChange={(e) => update((cur) => ({ ...cur, moveIn: e.target.value || undefined }))}>
            <option value="">{t('onboarding.fields.moveInAny')}</option>
            {Array.from({ length: 12 }, (_, i) => monthKey(i)).map((k) => (
              <option key={k} value={k}>{monthLabel(k, locale)}</option>
            ))}
          </select>
        </label>
      </Group>
      <Group card={card} title={t('onboarding.step2.budgetAndAreas')}>
        <label className="block">
          <div className="flex justify-between text-sm">
            <span className="font-medium">{t('onboarding.step2.maxRent')}</span>
            <b className="text-brand-600">{formatShekel(f.maxBudget, locale)}</b>
          </div>
          <input type="range" min={1500} max={6000} step={100} value={f.maxBudget} aria-valuetext={formatShekel(f.maxBudget, locale)} onChange={(e) => setF({ maxBudget: Number(e.target.value) })} className="mt-2 w-full accent-brand-500" />
        </label>
        <div className="mt-3 mb-2 text-sm font-medium">{t('onboarding.step2.areas')}</div>
        <ChipSelect label={t('onboarding.step2.areas')} options={areaOptions} value={f.areas} onChange={(areas) => setF({ areas })} />
      </Group>
    </div>
  );
}

/**
 * The five living-habit questions as interactive five-position scales (the same visual as the read-only scales in My Profile).
 * Same questions, answers and 1–5 values as before; an unanswered habit stays unanswered until the person picks a position.
 */
export function HabitFields({ value, update, card = false }: { value: Profile; update: Update; card?: boolean }) {
  const { t } = useT();
  return (
    <div className={card ? 'space-y-4' : 'space-y-5'}>
      {HABIT_QUESTIONS.map((q) => (
        <Group key={q.key} card={card} title={t(`habitScale.${q.key}` as MessageKey)}>
          <HabitScaleInput habit={q.key} showTitle={false} value={value.habits[q.key]} onChange={(v) => update((cur) => ({ ...cur, habits: { ...cur.habits, [q.key]: v } }))} />
        </Group>
      ))}
    </div>
  );
}
