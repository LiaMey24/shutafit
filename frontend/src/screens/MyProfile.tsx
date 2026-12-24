import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import ConfirmDialog from '../components/ConfirmDialog';
import { Avatar, Section } from '../components/ui';
import { LanguageSwitch } from '../components/design';
import LanguagePicker from '../components/LanguagePicker';
import { AREAS, HABIT_QUESTIONS, HOBBIES, SOCIAL_QUESTION, WEEKENDS } from '../data/questions';
import { monthLabel } from '../data/moveIn';
import { cardConditions, cardLifestyle } from '../matching/cardData';
import { ConditionSections, ConditionTags, LifestyleChips, LifestyleTags } from '../components/ConditionUI';
import { conditionState, lifestyleOf, toggleCondition, toggleLifestyleOf } from '../matching/conditions';
import { useT } from '../i18n';
import { habitLevel, habitTopic, optionLabel } from '../i18n/labels';
import { useApp } from '../store/useApp';
import { useTheme } from '../store/useTheme';
import { cloudConfigured } from '../lib/neon';
import { useAuth } from '../auth/useAuth';


function EditToggle({ on, onClick }: { on: boolean; onClick: () => void }) {
  const { t } = useT();
  return (
    <button type="button" aria-pressed={on} onClick={onClick} className="min-h-[44px] px-2 text-sm font-bold text-brand-700 underline">
      {on ? t('profile.doneSection') : t('profile.editSection')}
    </button>
  );
}

/**
 * My Profile (Stitch "Final UI"): header with edit / preview buttons, spoken languages (edited in
 * place and saved immediately), housing preferences, conditions and lifestyle in the green / red /
 * yellow system, the existing habits and personality summary, settings and account.
 * Notifications settings and the roommate-count preference from the design do not exist yet.
 */
export default function MyProfile() {
  const navigate = useNavigate();
  const { t, tp, lang, locale } = useT();
  const theme = useTheme((s) => s.theme);
  const toggleTheme = useTheme((s) => s.toggle);
  const me = useApp((s) => s.me)!;
  const swiped = useApp((s) => Object.keys(s.swipes).length);
  const matchCount = useApp((s) => s.matches.length);
  const premium = useApp((s) => s.premium);
  const setPremium = useApp((s) => s.setPremium);
  const reset = useApp((s) => s.reset);
  const saveProfile = useApp((s) => s.saveProfile);
  const loadDemoProfile = useApp((s) => s.loadDemoProfile);
  const [editing, setEditing] = useState<'conditions' | 'lifestyle' | null>(null);
  const [confirming, setConfirming] = useState<'reset' | 'restore' | null>(null);
  const email = useAuth((s) => s.user?.email);
  const signOut = useAuth((s) => s.signOut);
  const f = me.filters;
  const conditions = cardConditions(me);
  const traits = cardLifestyle(me);
  const areas = f.areas.map((a) => optionLabel(lang, AREAS, a)).join(', ');

  return (
    <div className="space-y-4 px-4 pt-16 pb-28">
      <div className="flex items-center gap-4">
        <Avatar name={me.name} photo={me.photo} id="me" className="h-20 w-20 text-3xl" />
        <div className="min-w-0">
          <h1 className="text-2xl font-extrabold">{me.name}, {me.age}</h1>
          {me.occupation && <div className="text-slate-600">{me.occupation}</div>}
          <div className="mt-1 text-xs text-slate-600">{tp('profile.swipes', swiped)} · {tp('profile.matches', matchCount)}</div>
        </div>
      </div>
      {me.bio && <p className="text-sm text-slate-700">{me.bio}</p>}

      <div className="flex gap-2">
        <button type="button" onClick={() => navigate('/onboarding')} className="min-h-[48px] flex-1 rounded-xl bg-brand-500 px-3 text-sm font-bold text-white">
          {t('profile.editProfile')}
        </button>
        <button type="button" onClick={() => navigate('/me/card')} className="min-h-[48px] flex-1 rounded-xl border border-brand-200 bg-brand-100 px-3 text-sm font-bold text-brand-700">
          {t('profile.previewCard')}
        </button>
      </div>

      <Section title={t('languages.title')}>
        <LanguagePicker value={me.languages} onChange={(languages) => saveProfile({ ...me, languages })} />
        <p className="mt-2 text-xs text-slate-600">{t('profile.languagesSaved')}</p>
      </Section>

      <Section title={t('profile.housing')}>
        <dl className="space-y-1.5 text-sm">
          <div className="flex justify-between gap-3"><dt className="text-slate-600">{t('profile.area')}</dt><dd className="font-medium">{areas || t('profile.notSet')}</dd></div>
          <div className="flex justify-between gap-3"><dt className="text-slate-600">{t('profile.budget')}</dt><dd className="font-medium">{t('profile.upTo')} ₪{f.maxBudget.toLocaleString(locale)}</dd></div>
          <div className="flex justify-between gap-3"><dt className="text-slate-600">{t('profile.moveIn')}</dt><dd className="font-medium">{me.moveIn ? monthLabel(me.moveIn, locale) : t('card.flexible')}</dd></div>
        </dl>
      </Section>

      <Section title={t('profile.conditions')} action={<EditToggle on={editing === 'conditions'} onClick={() => setEditing(editing === 'conditions' ? null : 'conditions')} />}>
        {editing === 'conditions' ? (
          <>
            <ConditionSections
              requiredLabel={t('onboarding.step3.required')}
              excludedLabel={t('onboarding.step3.excluded')}
              stateOf={(id) => conditionState(me, id)}
              onToggle={(id, side) => saveProfile(toggleCondition(me, id, side))}
            />
            <p className="mt-2 text-xs text-slate-600">{t('profile.savedRightAway')}</p>
          </>
        ) : conditions.required.length + conditions.excluded.length === 0 ? (
          <p className="text-sm text-slate-600">{t('profile.noOtherDealBreakers')}</p>
        ) : (
          <ConditionTags required={conditions.required} excluded={conditions.excluded} />
        )}
      </Section>

      <Section title={t('profile.lifestyle')} action={<EditToggle on={editing === 'lifestyle'} onClick={() => setEditing(editing === 'lifestyle' ? null : 'lifestyle')} />}>
        {editing === 'lifestyle' ? (
          <>
            <LifestyleChips label={t('profile.lifestyle')} selected={lifestyleOf(me)} onToggle={(id) => saveProfile(toggleLifestyleOf(me, id))} />
            <p className="mt-2 text-xs text-slate-600">{t('profile.savedRightAway')}</p>
          </>
        ) : traits.length === 0 ? (
          <p className="text-sm text-slate-600">{t('card.noLifestyle')}</p>
        ) : (
          <LifestyleTags ids={traits} />
        )}
      </Section>

      <Section title={t('profile.habitsPersonality')}>
        <ul className="space-y-1 text-sm">
          {HABIT_QUESTIONS.map((q) => (
            <li key={q.key}>
              <b className="font-medium">{habitTopic(lang, q.key)}:</b> {habitLevel(lang, q.key, me.habits[q.key])}
            </li>
          ))}
          <li>
            <b className="font-medium">{habitTopic(lang, SOCIAL_QUESTION.key)}:</b> {habitLevel(lang, SOCIAL_QUESTION.key, me.personality.socialBattery)}
          </li>
          <li>
            <b className="font-medium">{t('profile.weekend')}:</b> {optionLabel(lang, WEEKENDS, me.personality.weekend)}
          </li>
          <li>
            <b className="font-medium">{t('profile.hobbies')}:</b> {me.personality.hobbies.map((h) => optionLabel(lang, HOBBIES, h)).join(', ')}
          </li>
        </ul>
      </Section>

      <Section title={t('settings.title')}>
        <div className="space-y-3 text-sm">
          <div>
            <div className="mb-1.5 font-medium">{t('settings.language')}</div>
            <LanguageSwitch />
            <p className="mt-1.5 text-xs text-slate-600">{t('settings.languageHint')}</p>
          </div>
          <div className="flex items-center justify-between gap-3">
            <span id="dark-mode-label" className="font-medium">{t('settings.darkMode')}</span>
            <button type="button" role="switch" aria-checked={theme === 'dark'} aria-labelledby="dark-mode-label" onClick={toggleTheme} className="flex min-h-[48px] min-w-[48px] items-center justify-center">
              <span aria-hidden="true" className={`flex h-7 w-12 items-center rounded-full p-0.5 transition ${theme === 'dark' ? 'bg-brand-500' : 'bg-slate-300'}`}>
                <span className={`h-6 w-6 rounded-full bg-white shadow transition-transform ${theme === 'dark' ? 'ltr:translate-x-5 rtl:-translate-x-5' : ''}`} />
              </span>
            </button>
          </div>
          <Link to="/accessibility" className="flex min-h-[48px] items-center justify-between font-medium">
            {t('settings.accessibility')}
            <span aria-hidden="true" className="inline-block rtl:-scale-x-100">›</span>
          </Link>
        </div>
      </Section>

      <Section title={t('profile.subscription')}>
        <div className="flex items-center justify-between text-sm">
          <span>{premium ? t('profile.premiumActive') : t('profile.free', { n: 10 })}</span>
          <button type="button" onClick={() => setPremium(!premium)} className="min-h-[44px] font-bold text-brand-600">
            {premium ? t('profile.backToFree') : t('profile.upgrade')}
          </button>
        </div>
      </Section>

      {!cloudConfigured && (
        <button type="button" onClick={() => setConfirming('restore')} className="min-h-[44px] w-full py-2 text-sm font-medium text-brand-700 underline">
          {t('profile.restoreDemo')}
        </button>
      )}
      <button type="button" onClick={() => setConfirming('reset')} className="min-h-[44px] w-full py-2 text-sm text-slate-600 underline">
        {t('profile.resetDemo')}
      </button>

      {confirming === 'reset' && (
        <ConfirmDialog
          danger
          title={t('profile.resetConfirm')}
          confirmLabel={t('profile.resetYes')}
          cancelLabel={t('profile.confirmNo')}
          onCancel={() => setConfirming(null)}
          onConfirm={() => {
            reset();
            navigate('/onboarding');
          }}
        />
      )}
      {confirming === 'restore' && (
        <ConfirmDialog
          title={t('profile.restoreTitle')}
          body={t('profile.restoreBody')}
          confirmLabel={t('profile.restoreYes')}
          cancelLabel={t('profile.confirmNo')}
          onCancel={() => setConfirming(null)}
          onConfirm={() => {
            loadDemoProfile();
            setConfirming(null);
            setEditing(null);
          }}
        />
      )}

      {cloudConfigured && (
        <div className="text-center text-sm">
          <p className="mb-1 text-slate-700">{t('profile.signedInAs')}<bdi dir="ltr">{email}</bdi></p>
          <button
            type="button"
            onClick={() => {
              void signOut().then(() => navigate('/login'));
            }}
            className="min-h-[48px] w-full rounded-2xl border border-slate-300 bg-white font-bold text-slate-800"
          >
            {t('profile.signOut')}
          </button>
        </div>
      )}
    </div>
  );
}
