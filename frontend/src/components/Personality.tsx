import { HOBBIES, MUSIC, SHOWS, SOCIAL_QUESTION, WEEKENDS, pickShows, type Option } from '../data/questions';
import { useT } from '../i18n';
import { habitLevel, habitQuestion, habitTopic, localized, optionLabel, optionLabels } from '../i18n/labels';
import type { Profile, Weekend } from '../types';
import { ChipSelect, ScalePicker, Section } from './ui';
import type { ReactNode } from 'react';

type Update = (fn: (cur: Profile) => Profile) => void;

/** The personality answers that must be given before the profile can be saved. */
export const personalityComplete = (p: Profile) => p.personality.socialBattery > 0 && p.personality.weekend.length > 0 && p.personality.hobbies.length > 0;

/** The personality questions (social energy, weekend, hobbies, TV, music), used by onboarding and My Profile. */
export function PersonalityFields({ value, update, card = false }: { value: Profile; update: Update; card?: boolean }) {
  const { t, lang } = useT();
  const { socialBattery, weekend, hobbies, shows, music } = value.personality;
  const set = (patch: Partial<Profile['personality']>) => update((cur) => ({ ...cur, personality: { ...cur.personality, ...patch } }));
  const social = habitQuestion(lang, SOCIAL_QUESTION.key);
  const group = (title: string, body: ReactNode) =>
    card ? <Section title={title}>{body}</Section> : <div><h3 className="mb-1.5 text-sm font-medium text-slate-700">{title}</h3>{body}</div>;
  return (
    <div className={card ? 'space-y-4' : 'space-y-5'}>
      {group(habitTopic(lang, SOCIAL_QUESTION.key), <ScalePicker question={social.question} options={social.options} value={socialBattery} onChange={(v) => set({ socialBattery: v })} />)}
      {group(t('onboarding.step4.weekend'), <ChipSelect label={t('onboarding.step4.weekend')} options={localized(lang, WEEKENDS)} value={weekend} onChange={(v) => set({ weekend: v as Weekend[] })} />)}
      {group(t('onboarding.step4.hobbies'), (
        <>
          <p className="mb-2 text-xs text-slate-600">{t('onboarding.step4.hobbiesHint')}</p>
          <ChipSelect label={`${t('onboarding.step4.hobbies')} ${t('onboarding.step4.hobbiesHint')}`} options={localized(lang, HOBBIES)} value={hobbies} max={5} onChange={(v) => set({ hobbies: v })} />
        </>
      ))}
      {group(t('onboarding.step4.shows'), <ChipSelect label={t('onboarding.step4.shows')} options={localized(lang, SHOWS)} value={shows} onChange={(v) => set({ shows: pickShows(shows, v) })} />)}
      {group(t('onboarding.step4.music'), <ChipSelect label={t('onboarding.step4.music')} options={localized(lang, MUSIC)} value={music} onChange={(v) => set({ music: v })} />)}
    </div>
  );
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

/** Read-only personality answers (full profile and My Profile). */
export function PersonalityView({ profile }: { profile: Profile }) {
  const { t, lang } = useT();
  const { socialBattery, weekend, hobbies, shows, music } = profile.personality;
  return (
    <div className="space-y-3 text-sm">
      <p>
        <b className="font-medium">{habitTopic(lang, SOCIAL_QUESTION.key)}:</b> {socialBattery > 0 ? habitLevel(lang, SOCIAL_QUESTION.key, socialBattery) : t('vibe.none')}
      </p>
      <p>
        <b className="font-medium">{t('vibe.weekend')}:</b> {optionLabels(lang, WEEKENDS, weekend) || t('vibe.none')}
      </p>
      <Tags title={t('vibe.hobbies')} ids={hobbies} list={HOBBIES} />
      {/* "Don't care" answers our question; on a profile it would have no context. */}
      <Tags title={t('vibe.shows')} ids={shows.filter((s) => s !== 'any')} list={SHOWS} />
      <Tags title={t('vibe.music')} ids={music} list={MUSIC} />
    </div>
  );
}
