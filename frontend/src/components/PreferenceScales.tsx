import { useId } from 'react';
import { useT, type MessageKey } from '../i18n';
import { isMandatory, PREFERENCE_IDS, PREFERENCE_LEVELS, preferenceLevel, withMandatory, withPreference } from '../matching/preferences';
import type { PreferenceId, PreferenceLevel, Profile } from '../types';
import { radioKeys } from './ui';

export const PREFERENCE_LABEL: Record<PreferenceId, MessageKey> = {
  smoking: 'conditionNames.smoking',
  pets: 'conditionNames.pets',
  shabbat: 'conditionNames.shabbat',
  kosher: 'preferences.kosherKitchen',
  hosting: 'conditionNames.hosting',
  vegetarianKitchen: 'preferences.vegetarianKitchen',
  veganKitchen: 'preferences.veganKitchen',
};

export const LEVEL_LABEL: Record<PreferenceLevel, MessageKey> = {
  1: 'preferences.level1',
  2: 'preferences.level2',
  3: 'preferences.level3',
  4: 'preferences.level4',
};

type Update = (fn: (cur: Profile) => Profile) => void;

function Scale({ id, value, update }: { id: PreferenceId; value: Profile; update: Update }) {
  const { t } = useT();
  const labelId = useId();
  const level = preferenceLevel(value, id);
  const choose = (next: PreferenceLevel) => update((cur) => withPreference(cur, id, next));
  return (
    <div className="py-3">
      <div id={labelId} className="text-sm font-medium text-slate-800">{t(PREFERENCE_LABEL[id])}</div>
      <div role="radiogroup" aria-labelledby={labelId} className="mt-2 grid grid-cols-4 gap-1">
        {PREFERENCE_LEVELS.map((n, i) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={level === n}
            tabIndex={level === n ? 0 : -1}
            onKeyDown={(e) => radioKeys(e, i, PREFERENCE_LEVELS.length, (j) => choose(PREFERENCE_LEVELS[j]))}
            onClick={() => choose(n)}
            className={`min-h-[44px] rounded-xl border px-1 py-1.5 text-xs leading-tight ${level === n ? 'border-brand-500 bg-brand-500 font-bold text-white' : 'border-slate-200 bg-white text-slate-600'}`}
          >
            {t(LEVEL_LABEL[n])}
          </button>
        ))}
      </div>
      {(id === 'kosher' || id === 'shabbat') && level === 4 && (
        <label className="mt-2 flex min-h-[44px] items-center gap-2 text-sm text-slate-700">
          <input type="checkbox" className="h-5 w-5 accent-brand-500" checked={isMandatory(value, id)} onChange={(e) => update((cur) => withMandatory(cur, id, e.target.checked))} />
          {t('preferences.mandatory')}
        </label>
      )}
    </div>
  );
}

/** One four-level scale per preference (onboarding step 3 and My Profile). */
export function PreferenceScales({ value, update }: { value: Profile; update: Update }) {
  return (
    <div className="divide-y divide-slate-100">
      {PREFERENCE_IDS.map((id) => (
        <Scale key={id} id={id} value={value} update={update} />
      ))}
    </div>
  );
}

/** Read-only list of the answers that are not neutral. */
export function PreferenceSummary({ profile }: { profile: Profile }) {
  const { t } = useT();
  const items = PREFERENCE_IDS.map((id) => ({ id, level: preferenceLevel(profile, id) })).filter((x) => x.level !== 3);
  if (!items.length) return <p className="text-sm text-slate-600">{t('profile.noConditionsSelected')}</p>;
  return (
    <dl className="divide-y divide-slate-100 text-sm">
      {items.map(({ id, level }) => (
        <div key={id} className="flex justify-between gap-3 py-2">
          <dt className="text-slate-600">{t(PREFERENCE_LABEL[id])}</dt>
          <dd className="font-medium">
            {t(LEVEL_LABEL[level])}
            {isMandatory(profile, id) ? ` · ${t('card.required')}` : ''}
          </dd>
        </div>
      ))}
    </dl>
  );
}
