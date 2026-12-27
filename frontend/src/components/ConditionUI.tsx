import { useT, type MessageKey } from '../i18n';
import { petSummary } from '../i18n/labels';
import { CONDITION_IDS, LIFESTYLE_IDS, type ConditionId, type ConditionState, type LifestyleId } from '../matching/conditions';
import type { Profile } from '../types';
import { Chip, Tag } from './design';
import { HostingIcon, KosherIcon, PetsIcon, ShabbatIcon, SmokingIcon } from './icons';

const CONDITION_ICON = { smoking: SmokingIcon, pets: PetsIcon, shabbat: ShabbatIcon, kosher: KosherIcon, hosting: HostingIcon } as const;

function CondLabel({ id, label, icon }: { id: ConditionId; label: string; icon: boolean }) {
  const Icon = CONDITION_ICON[id];
  return icon ? <span className="inline-flex items-center gap-1"><Icon size={14} />{label}</span> : <>{label}</>;
}

export const CONDITION_LABEL: Record<ConditionId, MessageKey> = {
  smoking: 'conditionNames.smoking',
  pets: 'conditionNames.pets',
  shabbat: 'conditionNames.shabbat',
  kosher: 'conditionNames.kosher',
  hosting: 'conditionNames.hosting',
};

export const LIFESTYLE_LABEL: Record<LifestyleId, MessageKey> = {
  workFromHome: 'lifestyleNames.workFromHome',
  vegetarian: 'lifestyleNames.vegetarian',
  vegan: 'lifestyleNames.vegan',
  lgbtq: 'lifestyleNames.lgbtq',
};

/** One side of the conditions: five chips, green (required) or red (not for me). Unselected chips are gray. */
export function ConditionGroup({
  side,
  label,
  stateOf,
  onToggle,
  heading = false,
}: {
  side: 'required' | 'excluded';
  label: string;
  stateOf: (id: ConditionId) => ConditionState;
  onToggle: (id: ConditionId, side: 'required' | 'excluded') => void;
  /** Show the ✓ / ✕ heading above the chips (the filter sheet does; onboarding puts it in the section title). */
  heading?: boolean;
}) {
  const { t } = useT();
  const required = side === 'required';
  return (
    <>
      {heading && (
        <h4 className={`mb-2 text-sm font-bold ${required ? 'text-ok-800 dark:text-ok-200' : 'text-no-800 dark:text-no-200'}`}>
          <span aria-hidden="true">{required ? '✓ ' : '✕ '}</span>{label}
        </h4>
      )}
      <div role="group" aria-label={label} className="flex flex-wrap gap-2">
        {CONDITION_IDS.map((id) => (
          <Chip key={id} variant={side} selected={stateOf(id) === side} onClick={() => onToggle(id, side)}>
            {t(CONDITION_LABEL[id])}
          </Chip>
        ))}
      </div>
    </>
  );
}

/**
 * Both condition sections of the approved design (the Discover filters and My Profile use this).
 * Both list the same five conditions; choosing one in a section clears it in the other (the caller
 * decides how, through onToggle), and unselected chips are gray.
 */
export function ConditionSections({
  stateOf,
  onToggle,
  requiredLabel,
  excludedLabel,
}: {
  stateOf: (id: ConditionId) => ConditionState;
  onToggle: (id: ConditionId, side: 'required' | 'excluded') => void;
  requiredLabel: string;
  excludedLabel: string;
}) {
  return (
    <>
      <ConditionGroup side="required" label={requiredLabel} stateOf={stateOf} onToggle={onToggle} heading />
      <hr className="my-3 border-slate-200" />
      <ConditionGroup side="excluded" label={excludedLabel} stateOf={stateOf} onToggle={onToggle} heading />
    </>
  );
}

/** Yellow multi-select lifestyle chips (onboarding and the Discover filters). */
export function LifestyleChips({ selected, onToggle, label }: { selected: readonly string[]; onToggle: (id: LifestyleId) => void; label: string }) {
  const { t } = useT();
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {LIFESTYLE_IDS.map((id) => (
        <Chip key={id} variant="lifestyle" selected={selected.includes(id)} onClick={() => onToggle(id)}>
          {t(LIFESTYLE_LABEL[id])}
        </Chip>
      ))}
    </div>
  );
}

/** Read-only presentation of a profile's conditions and lifestyle (cards, My Profile, card preview). */
export function ConditionTags({ required, excluded, withIcons = false }: { required: ConditionId[]; excluded: ConditionId[]; withIcons?: boolean }) {
  const { t } = useT();
  return (
    <ul className="flex flex-wrap gap-2">
      {required.map((k) => (
        <li key={`r-${k}`}><Tag variant="required" srLabel={t('card.required')}><CondLabel id={k} label={t(CONDITION_LABEL[k])} icon={withIcons} /></Tag></li>
      ))}
      {excluded.map((k) => (
        <li key={`x-${k}`}><Tag variant="excluded" srLabel={t('card.excluded')}><CondLabel id={k} label={t(CONDITION_LABEL[k])} icon={withIcons} /></Tag></li>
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

export function ConditionSubsections({ required, excluded, withIcons = false }: { required: ConditionId[]; excluded: ConditionId[]; withIcons?: boolean }) {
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

/** What the person does, as neutral tags (smoking, pets, kosher, Shabbat). */
export function PracticeTags({ profile }: { profile: Profile }) {
  const { t, lang } = useT();
  const f = profile.filters;
  const items = [
    t(f.smokes ? 'practice.smokesYes' : 'practice.smokesNo'),
    petSummary(lang, f),
    f.okWithPet && f.petAttitude === 'preferNot' ? t('practice.petPreferNot') : null,
    f.keepsKosher ? t('practice.kosherYes') : null,
    f.keepsShabbat ? t('practice.shabbatYes') : null,
  ].filter((x): x is string => !!x);
  return (
    <ul className="flex flex-wrap gap-2">
      {items.map((x) => (
        <li key={x} className="break-words rounded-2xl border border-slate-200 bg-slate-50 px-3 py-1 text-sm"><bdi>{x}</bdi></li>
      ))}
    </ul>
  );
}

export function LifestyleTags({ ids }: { ids: LifestyleId[] }) {
  const { t } = useT();
  return (
    <ul className="flex flex-wrap gap-2">
      {ids.map((k) => (
        <li key={k}><Tag variant="lifestyle" srLabel={t('card.lifestyle')}>{t(LIFESTYLE_LABEL[k])}</Tag></li>
      ))}
    </ul>
  );
}
