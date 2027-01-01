import { ALL_HOBBIES, HOBBIES, LEGACY_HOBBIES, MAX_HOBBIES, type Option } from '../data/questions';
import { useT } from '../i18n';
import { optionLabel } from '../i18n/labels';
import type { Profile } from '../types';
import { ChipSelect } from './ui';

type Update = (fn: (cur: Profile) => Profile) => void;

/** The optional hobbies editor: up to five of the 18 choices (an earlier choice that is no longer offered stays until removed). */
export function HobbyFields({ value, update }: { value: Profile; update: Update }) {
  const { t, lang } = useT();
  const hobbies = value.personality.hobbies;
  const options = [...HOBBIES, ...LEGACY_HOBBIES.filter((o) => hobbies.includes(o.id))].map((o) => ({ id: o.id, label: optionLabel(lang, ALL_HOBBIES, o.id) }));
  return (
    <>
      <p className="mb-2 text-xs text-slate-600">{t('onboarding.step4.hobbiesHint')}</p>
      <ChipSelect
        label={`${t('vibe.hobbies')} ${t('onboarding.step4.hobbiesHint')}`}
        options={options}
        value={hobbies}
        max={MAX_HOBBIES}
        onChange={(v) => update((cur) => ({ ...cur, personality: { ...cur.personality, hobbies: v } }))}
      />
    </>
  );
}

/** Hobbies as plain tags (under the bio on the full profile and in My Profile); nothing when there are none. */
export function HobbyTags({ profile }: { profile: Profile }) {
  const { t } = useT();
  if (!profile.personality.hobbies.length) return null;
  return <Tags title={t('vibe.hobbies')} ids={profile.personality.hobbies} list={ALL_HOBBIES} />;
}

function Tags({ title, ids, list }: { title: string; ids: string[]; list: Option[] }) {
  const { lang } = useT();
  if (!ids.length) return null;
  return (
    <div>
      <h3 className="mb-1.5 text-xs font-medium text-slate-600">{title}</h3>
      <ul className="flex flex-wrap gap-1.5">
        {ids.map((id) => (
          <li key={id} className="rounded-full border border-brand-200 bg-brand-50 px-3 py-1 text-xs">{optionLabel(lang, list, id)}</li>
        ))}
      </ul>
    </div>
  );
}
