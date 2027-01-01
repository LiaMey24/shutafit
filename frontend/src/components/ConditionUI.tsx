import { useT, type MessageKey } from '../i18n';
import { petSummary } from '../i18n/labels';
import { lifestyleOf, type ConditionId, type LifestyleId } from '../matching/conditions';
import type { ConditionKey } from '../matching/cardData';
import type { Profile } from '../types';
import { Tag } from './design';
import { KosherIcon, PetsIcon, ShabbatIcon, SmokingIcon } from './icons';

const CONDITION_ICON = { smoking: SmokingIcon, pets: PetsIcon, shabbat: ShabbatIcon, kosher: KosherIcon } as const;

function CondLabel({ id, label, icon }: { id: ConditionKey; label: string; icon: boolean }) {
  const Icon = id in CONDITION_ICON ? CONDITION_ICON[id as ConditionId] : null;
  return icon && Icon ? <span className="inline-flex items-center gap-1"><Icon size={14} />{label}</span> : <>{label}</>;
}

export const CONDITION_LABEL: Record<ConditionId, MessageKey> = {
  smoking: 'conditionNames.smoking',
  pets: 'conditionNames.pets',
  shabbat: 'conditionNames.shabbat',
  kosher: 'conditionNames.kosher',
};

const TAG_LABEL: Record<ConditionKey, MessageKey> = { ...CONDITION_LABEL, vegetarianKitchen: 'preferences.vegetarianKitchen', veganKitchen: 'preferences.veganKitchen' };

export const LIFESTYLE_LABEL: Record<LifestyleId, MessageKey> = {
  workFromHome: 'lifestyleNames.workFromHome',
  vegetarian: 'lifestyleNames.vegetarian',
  vegan: 'lifestyleNames.vegan',
  lgbtq: 'lifestyleNames.lgbtq',
};

/** Read-only presentation of a profile's conditions (cards, My Profile, card preview). */
export function ConditionTags({ required, excluded, withIcons = false }: { required: ConditionKey[]; excluded: ConditionKey[]; withIcons?: boolean }) {
  const { t } = useT();
  return (
    <ul className="flex flex-wrap gap-2">
      {required.map((k) => (
        <li key={`r-${k}`}><Tag variant="required" srLabel={t('card.required')}><CondLabel id={k} label={t(TAG_LABEL[k])} icon={withIcons} /></Tag></li>
      ))}
      {excluded.map((k) => (
        <li key={`x-${k}`}><Tag variant="excluded" srLabel={t('card.excluded')}><CondLabel id={k} label={t(TAG_LABEL[k])} icon={withIcons} /></Tag></li>
      ))}
    </ul>
  );
}

/**
 * Read-only conditions as two distinct subsections: a green "Required" and a red "Not suitable".
 * An empty side is not rendered at all, and nothing is rendered when both are empty (the caller hides
 * its own heading with `hasConditions`). Only explicitly selected conditions are ever listed.
 */
export const hasConditions = (c: { required: readonly unknown[]; excluded: readonly unknown[] }): boolean => c.required.length + c.excluded.length > 0;

export function ConditionSubsections({ required, excluded, withIcons = false }: { required: ConditionKey[]; excluded: ConditionKey[]; withIcons?: boolean }) {
  const { t } = useT();
  if (!hasConditions({ required, excluded })) return null;
  return (
    <div className="space-y-3">
      {required.length > 0 && (
        <section data-subsection="required">
          <h4 className="mb-1.5 text-xs font-bold text-ok-800 dark:text-ok-200"><span aria-hidden="true">✓ </span>{t('card.required')}</h4>
          <ConditionTags required={required} excluded={[]} withIcons={withIcons} />
        </section>
      )}
      {excluded.length > 0 && (
        <section data-subsection="excluded">
          <h4 className="mb-1.5 text-xs font-bold text-no-800 dark:text-no-200"><span aria-hidden="true">✕ </span>{t('card.excluded')}</h4>
          <ConditionTags required={[]} excluded={excluded} withIcons={withIcons} />
        </section>
      )}
    </div>
  );
}

/**
 * What the person does (smoking, pets, kosher, Shabbat, vegetarian, vegan). By default neutral tags of what applies;
 * `full` (someone else's profile) lists all six: green ✓ when they do it, red ✕ when they don't.
 */
export function PracticeTags({ profile, full = false }: { profile: Profile; full?: boolean }) {
  const { t, lang } = useT();
  const f = profile.filters;
  const diets = lifestyleOf(profile);
  if (full) {
    // A vegan is also vegetarian, as in the match percentage.
    const all: [boolean, string][] = [
      [f.smokes, t('practice.smokesYes')],
      [f.hasPet, petSummary(lang, f) ?? t('practice.petYes')],
      [f.keepsShabbat, t('practice.shabbatYes')],
      [f.keepsKosher, t('practice.kosherYes')],
      [diets.includes('vegetarian') || diets.includes('vegan'), t(LIFESTYLE_LABEL.vegetarian)],
      [diets.includes('vegan'), t(LIFESTYLE_LABEL.vegan)],
    ];
    return (
      <ul className="flex flex-wrap gap-2">
        {all.map(([yes, label]) => (
          <li key={label}>
            <Tag variant={yes ? 'required' : 'excluded'} srLabel={t(yes ? 'common.yes' : 'common.no')} className="break-words">
              <bdi>{label}</bdi>
            </Tag>
          </li>
        ))}
        {f.okWithPet && f.petAttitude === 'preferNot' && <li className="rounded-2xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm">{t('practice.petPreferNot')}</li>}
      </ul>
    );
  }
  const items = [
    t(f.smokes ? 'practice.smokesYes' : 'practice.smokesNo'),
    f.keepsKosher ? t('practice.kosherYes') : null,
    f.keepsShabbat ? t('practice.shabbatYes') : null,
    ...lifestyleOf(profile).filter((id) => id === 'vegetarian' || id === 'vegan').map((id) => t(LIFESTYLE_LABEL[id])),
    petSummary(lang, f),
    f.okWithPet && f.petAttitude === 'preferNot' ? t('practice.petPreferNot') : null,
  ].filter((x): x is string => !!x);
  return (
    <ul className="flex flex-wrap gap-2">
      {items.map((x) => (
        <li key={x} className="break-words rounded-2xl border border-slate-200 bg-slate-50 px-3 py-1 text-sm"><bdi>{x}</bdi></li>
      ))}
    </ul>
  );
}
