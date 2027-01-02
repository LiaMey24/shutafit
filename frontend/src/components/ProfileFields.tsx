import type { ReactNode } from 'react';
import { HABIT_QUESTIONS, PET_TYPES, scaleValue, withScale } from '../data/questions';
import { monthKey, monthLabel } from '../data/moveIn';
import { HOUSING_TYPES, ROOMMATE_COUNTS, roommateCountText, toHousingType, toRoommateCount } from '../data/housing';
import { useT, type MessageKey } from '../i18n';
import { localized } from '../i18n/labels';
import { lifestyleOf, toggleLifestyleOf, withPractice } from '../matching/conditions';
import type { Profile } from '../types';
import AreaPicker from './AreaPicker';
import { HabitScaleInput } from './HabitScale';
import { ChipSelect, Section, YesNo } from './ui';
import { formatShekel } from '../data/format';

/**
 * The questionnaire fields that both onboarding and My Profile edit. They are shared so there is one set of controls
 * and one set of rules (budget range, at least one area, 1–5 habit scales). `card` wraps each group in the onboarding
 * card; without it the groups are plain headed blocks (used inside a My Profile section that is already a card).
 * `update` receives a function so quick taps never overwrite each other with a stale copy.
 */
type Update = (fn: (cur: Profile) => Profile) => void;

const input = 'w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 placeholder:text-slate-500 focus:border-brand-400';

function Group({ card, title, children }: { card: boolean; title?: string; children: ReactNode }) {
  if (card) return <Section title={title ?? ''}>{children}</Section>;
  return (
    <div>
      {title && <h3 className="mb-1.5 text-sm font-medium text-slate-700">{title}</h3>}
      {children}
    </div>
  );
}

export function HousingFields({ value, update, card = false }: { value: Profile; update: Update; card?: boolean }) {
  const { t, locale } = useT();
  const f = value.filters;
  const setF = (patch: Partial<Profile['filters']>) => update((cur) => ({ ...cur, filters: { ...cur.filters, ...patch } }));
  const months = Array.from({ length: 12 }, (_, i) => monthKey(i));
  // A saved month that has passed stays visible as the choice it is.
  if (value.moveIn && !months.includes(value.moveIn)) months.unshift(value.moveIn);
  return (
    <div className={card ? 'space-y-4' : 'space-y-5'}>
      <Group card={card} title={t('onboarding.step2.moveInSection')}>
        <label className="block space-y-1">
          <span className="text-sm font-medium">{t('onboarding.fields.moveIn')}</span>
          <select className={input} value={value.moveIn ?? ''} onChange={(e) => update((cur) => ({ ...cur, moveIn: e.target.value || undefined }))}>
            <option value="">{t('onboarding.fields.moveInAny')}</option>
            {months.map((k) => (
              <option key={k} value={k}>{monthLabel(k, locale)}</option>
            ))}
          </select>
        </label>
      </Group>
      <Group card={card} title={t('homePrefs.section')}>
        <div className="space-y-3">
          <label className="block space-y-1">
            <span className="text-sm font-medium">{t('homePrefs.countQuestion')}</span>
            <select className={input} value={value.roommateCount ?? ''} onChange={(e) => update((cur) => ({ ...cur, roommateCount: toRoommateCount(e.target.value) }))}>
              <option value="">{t('homePrefs.noAnswer')}</option>
              {ROOMMATE_COUNTS.map((id) => (
                <option key={id} value={id}>{roommateCountText(id, t('homePrefs.any'))}</option>
              ))}
            </select>
          </label>
          <label className="block space-y-1">
            <span className="text-sm font-medium">{t('homePrefs.typeQuestion')}</span>
            <select className={input} value={value.housingType ?? ''} onChange={(e) => update((cur) => ({ ...cur, housingType: toHousingType(e.target.value) }))}>
              <option value="">{t('homePrefs.noAnswer')}</option>
              {HOUSING_TYPES.map((id) => (
                <option key={id} value={id}>{t(`homePrefs.${id}`)}</option>
              ))}
            </select>
          </label>
        </div>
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
        <AreaPicker label={t('onboarding.step2.areas')} value={f.areas} onChange={(areas) => setF({ areas })} />
      </Group>
    </div>
  );
}

/**
 * What the person does (smoking, pets, kosher, Shabbat) and how they feel about living with a pet. The hard filters
 * check these answers against other people's deal-breakers, so they must be asked.
 */
export function PracticeFields({ value, update, card = false }: { value: Profile; update: Update; card?: boolean }) {
  const { t, lang } = useT();
  const f = value.filters;
  const setF = (patch: Partial<Profile['filters']>) => update((cur) => ({ ...cur, filters: { ...cur.filters, ...patch } }));
  return (
    // Outside sign-up the surrounding profile section already carries this title.
    <Group card={card} title={card ? t('practice.title') : undefined}>
      <p className="mb-1 text-xs text-slate-600">{t('practice.hint')}</p>
      <div className="divide-y divide-slate-100">
        <YesNo label={t('practice.smokes')} value={f.smokes} onChange={(v) => update((cur) => withPractice(cur, 'smokes', v))} />
        <YesNo label={t('practice.keepsKosher')} value={f.keepsKosher} onChange={(v) => update((cur) => withPractice(cur, 'keepsKosher', v))} />
        <YesNo label={t('practice.keepsShabbat')} value={f.keepsShabbat} onChange={(v) => update((cur) => withPractice(cur, 'keepsShabbat', v))} />
        {(['vegetarian', 'vegan'] as const).map((id) => (
          <YesNo key={id} label={t(`practice.${id}`)} value={lifestyleOf(value).includes(id)} onChange={(v) => update((cur) => (lifestyleOf(cur).includes(id) === v ? cur : toggleLifestyleOf(cur, id)))} />
        ))}
        <div>
          <YesNo label={t('practice.hasPet')} value={f.hasPet} onChange={(v) => update((cur) => withPractice(cur, 'hasPet', v))} />
          {f.hasPet && (
            <div className="pb-2.5">
              <div className="mb-2 text-sm font-medium">{t('practice.petTypes')}</div>
              <ChipSelect label={t('practice.petTypes')} options={localized(lang, PET_TYPES)} value={f.petTypes ?? []} onChange={(petTypes) => setF({ petTypes })} />
              <label className="mt-3 block space-y-1">
                <span className="text-sm font-medium">{t('practice.petDetails')}</span>
                <input className={input} maxLength={100} placeholder={t('practice.petDetailsPlaceholder')} value={f.petDetails ?? ''} onChange={(e) => setF({ petDetails: e.target.value })} />
              </label>
            </div>
          )}
        </div>
      </div>
    </Group>
  );
}

/**
 * The living-habit questions as interactive five-position scales (the same visual as the read-only scales in My Profile).
 * Same questions, answers and 1–5 values as before; an unanswered habit stays unanswered until the person picks a position.
 */
export function HabitFields({ value, update, card = false }: { value: Profile; update: Update; card?: boolean }) {
  const { t } = useT();
  return (
    <div className={card ? 'space-y-4' : 'space-y-5'}>
      {HABIT_QUESTIONS.map((q) => (
        <Group key={q.key} card={card} title={t(`habitScale.${q.key}` as MessageKey)}>
          <HabitScaleInput habit={q.key} showTitle={false} value={scaleValue(value, q.key)} onChange={(v) => update((cur) => withScale(cur, q.key, v))} />
        </Group>
      ))}
    </div>
  );
}
