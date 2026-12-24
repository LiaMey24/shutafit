import { useT, type MessageKey } from '../i18n';
import { CONDITION_IDS, LIFESTYLE_IDS, type ConditionId, type ConditionState, type LifestyleId } from '../matching/conditions';
import { Chip, Tag } from './design';

export const CONDITION_LABEL: Record<ConditionId, MessageKey> = {
  smoking: 'conditionNames.smoking',
  pets: 'conditionNames.pets',
  shabbat: 'conditionNames.shabbat',
  kosher: 'conditionNames.kosher',
  hosting: 'conditionNames.hosting',
};

export const LIFESTYLE_LABEL: Record<LifestyleId, MessageKey> = {
  workFromHome: 'lifestyleNames.workFromHome',
  quiet: 'lifestyleNames.quiet',
  earlyBird: 'lifestyleNames.earlyBird',
  nightOwl: 'lifestyleNames.nightOwl',
  hostsFriends: 'lifestyleNames.hostsFriends',
  lgbtq: 'lifestyleNames.lgbtq',
  vegetarian: 'lifestyleNames.vegetarian',
  vegan: 'lifestyleNames.vegan',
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
export function ConditionTags({ required, excluded }: { required: ConditionId[]; excluded: ConditionId[] }) {
  const { t } = useT();
  return (
    <ul className="flex flex-wrap gap-2">
      {required.map((k) => (
        <li key={`r-${k}`}><Tag variant="required" srLabel={t('card.required')}>{t(CONDITION_LABEL[k])}</Tag></li>
      ))}
      {excluded.map((k) => (
        <li key={`x-${k}`}><Tag variant="excluded" srLabel={t('card.excluded')}>{t(CONDITION_LABEL[k])}</Tag></li>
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
