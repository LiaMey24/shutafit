import { useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import ConfirmDialog from '../components/ConfirmDialog';
import PhotoPicker from '../photo/PhotoPicker';
import { HobbyFields, HobbyTags, PersonalityFields, PersonalityView, hasPersonalityAnswers } from '../components/Personality';
import PersonalityPrompt from '../components/PersonalityPrompt';
import { PageTitle } from '../components/ui';
import InterfaceLanguageMenu from '../components/InterfaceLanguageMenu';
import LanguageMultiSelect from '../components/LanguageMultiSelect';
import HabitScale from '../components/HabitScale';
import { HabitFields, HousingFields, PracticeFields } from '../components/ProfileFields';
import { areaLabel } from '../data/areas';
import { HABIT_QUESTIONS } from '../data/questions';
import { monthLabel } from '../data/moveIn';
import { normalizeLanguages } from '../data/languages';
import { cardConditions, cardLifestyle } from '../matching/cardData';
import { ConditionSections, ConditionSubsections, hasConditions, LifestyleChips, LifestyleTags, PracticeTags } from '../components/ConditionUI';
import { conditionState, lifestyleOf, tidyPets, toggleCondition, toggleLifestyleOf } from '../matching/conditions';
import { useT } from '../i18n';
import { languageLabel } from '../i18n/labels';
import { useApp } from '../store/useApp';
import { useTheme } from '../store/useTheme';
import { cloudConfigured } from '../lib/neon';
import { resetLocal, useAuth } from '../auth/useAuth';
import {
  AccessibilityIcon,
  ChevronRightIcon,
  CrownIcon,
  EyeIcon,
  LogOutIcon,
  MoonIcon,
  PencilIcon,
  SunIcon,
} from '../components/icons';
import type { Profile } from '../types';
import { formatShekel } from '../data/format';

type SectionId = 'hobbies' | 'languages' | 'housing' | 'conditions' | 'lifestyle' | 'habits' | 'personality';

/**
 * A My Profile section: read-only by default, with a small pencil action. While editing, the section shows its editor
 * with explicit Save and Cancel. Same heading, spacing and actions for every section.
 */
function ProfileSection({
  title,
  editing,
  onEdit,
  onSave,
  onCancel,
  saveDisabled,
  editor,
  children,
}: {
  title: string;
  editing?: boolean;
  /** Omit for sections without an edit action (e.g. settings). */
  onEdit?: () => void;
  onSave?: () => void;
  onCancel?: () => void;
  saveDisabled?: boolean;
  editor?: ReactNode;
  children: ReactNode;
}) {
  const { t } = useT();
  return (
    <section className="rounded-2xl bg-white p-4 shadow-sm">
      <div className="mb-2 flex min-h-[32px] items-center justify-between gap-2">
        <h2 className="text-sm font-bold text-slate-600">{title}</h2>
        {onEdit && !editing && (
          <button
            type="button"
            onClick={onEdit}
            aria-label={t('profile.editSectionNamed', { section: title })}
            className="-me-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-brand-700 hover:bg-brand-50"
          >
            <PencilIcon size={16} />
          </button>
        )}
      </div>
      {editing ? (
        <>
          {editor}
          <div className="mt-4 flex gap-2">
            <button type="button" onClick={onSave} disabled={saveDisabled} className="min-h-[44px] flex-1 rounded-xl bg-brand-500 px-3 text-sm font-bold text-white disabled:opacity-40">
              {t('profile.save')}
            </button>
            <button type="button" onClick={onCancel} className="min-h-[44px] flex-1 rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-700">
              {t('profile.confirmNo')}
            </button>
          </div>
        </>
      ) : (
        children
      )}
    </section>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 py-1.5">
      <dt className="shrink-0 text-slate-600">{label}</dt>
      <dd className="min-w-0 text-end font-medium">{children}</dd>
    </div>
  );
}

/**
 * My Profile (Stitch "Final UI"): header with edit / preview buttons, then read-only sections in a fixed order
 * (spoken languages, housing, conditions, lifestyle, living habits, personality, settings, subscription, account). Each editable section
 * has a pencil and edits a local draft with Save / Cancel; Save writes through the existing `saveProfile`.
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
  const saveProfile = useApp((s) => s.saveProfile);
  const loadDemoProfile = useApp((s) => s.loadDemoProfile);
  const [editing, setEditing] = useState<SectionId | null>(null);
  const [draft, setDraft] = useState<Profile>(me);
  const [confirming, setConfirming] = useState<'reset' | 'restore' | 'signOut' | null>(null);
  const email = useAuth((s) => s.user?.email);
  const signOut = useAuth((s) => s.signOut);

  const f = me.filters;
  const conditions = cardConditions(me);
  const traits = cardLifestyle(me);
  const spoken = me.languages ?? [];
  const areas = f.areas.map((a) => areaLabel(a, lang)).join(', ');
  const dark = theme === 'dark';

  // One draft for whichever section is being edited; opening another section discards the previous, unsaved one.
  const edit = (id: SectionId) => {
    setDraft(me);
    setEditing(id);
  };
  const [saveError, setSaveError] = useState('');
  const save = (patch?: Partial<Profile>) => {
    if (!saveProfile(tidyPets({ ...draft, ...patch }))) return setSaveError(t('photo.errNoRoom'));
    setSaveError('');
    setEditing(null);
  };
  const cancel = () => setEditing(null);
  // Without `discardUnsaved`, unsaved changes keep the user signed in and open the question instead.
  const leave = (discardUnsaved = false) => void signOut(discardUnsaved).then((out) => (out ? navigate('/welcome') : setConfirming('signOut')));
  const common = (id: SectionId) => ({ editing: editing === id, onEdit: () => edit(id), onSave: () => save(), onCancel: cancel });

  return (
    <div className="pb-32">
      <PageTitle>{t('nav.profile')}</PageTitle>

      <div className="space-y-4 px-4 pt-1">
        <div className="flex items-center gap-4">
          <PhotoPicker photo={me.photo} onSave={(photo) => saveProfile({ ...me, photo })} />
          <div className="min-w-0">
            <h2 className="break-words text-2xl font-extrabold"><bdi>{me.name}</bdi>, {me.age}</h2>
            {me.occupation && <div className="break-words text-slate-600"><bdi>{me.occupation}</bdi></div>}
            <div className="mt-1 text-xs text-slate-600">{tp('profile.swipes', swiped)} · {tp('profile.matches', matchCount)}</div>
          </div>
        </div>
        <p role="alert" className="text-sm font-semibold text-coral-700 empty:hidden">{saveError}</p>
        {me.bio && <p className="break-words text-sm text-slate-700"><bdi>{me.bio}</bdi></p>}

        <div className="flex gap-2">
          <button type="button" onClick={() => navigate('/onboarding')} className="flex min-h-[48px] flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-brand-500 px-3 text-sm font-bold text-white">
            <PencilIcon size={16} />
            {t('profile.editProfile')}
          </button>
          <button type="button" onClick={() => navigate('/me/card')} className="flex min-h-[48px] flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-brand-200 bg-brand-100 px-3 text-sm font-bold text-brand-700">
            <EyeIcon size={16} />
            {t('profile.previewCard')}
          </button>
        </div>

        <PersonalityPrompt inProfile />

        {/* Hobbies (optional, up to five), under the bio. */}
        <ProfileSection title={t('vibe.hobbiesTitle')} {...common('hobbies')} editor={<HobbyFields value={draft} update={(fn) => setDraft(fn)} />}>
          {me.personality.hobbies.length > 0 ? (
            <HobbyTags profile={me} />
          ) : (
            <button type="button" onClick={() => edit('hobbies')} className="min-h-[44px] rounded-xl border border-dashed border-brand-300 px-4 text-sm font-bold text-brand-700">
              {t('vibe.addHobbies')}
            </button>
          )}
        </ProfileSection>

        {/* 1. Spoken languages: only the selected ones by default; the existing multi-select picker when editing. */}
        <ProfileSection
          title={t('languages.title')}
          {...common('languages')}
          onSave={() => save({ languages: normalizeLanguages(draft.languages) })}
          editor={
            <>
              <LanguageMultiSelect label={t('languages.title')} value={draft.languages} onChange={(languages) => setDraft((cur) => ({ ...cur, languages }))} />
              <p className="mt-2 text-xs text-slate-600">{t('languages.hint')}</p>
            </>
          }
        >
          {spoken.length === 0 ? (
            <p className="text-sm text-slate-600">{t('profile.noLanguagesSelected')}</p>
          ) : (
            <ul className="flex flex-wrap gap-2">
              {spoken.map((id) => (
                <li key={id} className="rounded-full border border-brand-200 bg-brand-50 px-3.5 py-1.5 text-sm">{languageLabel(id, lang)}</li>
              ))}
            </ul>
          )}
        </ProfileSection>

        {/* 2. Housing preferences */}
        <ProfileSection
          title={t('profile.housing')}
          {...common('housing')}
          saveDisabled={draft.filters.areas.length === 0}
          editor={
            <>
              <HousingFields value={draft} update={(fn) => setDraft(fn)} />
              {draft.filters.areas.length === 0 && <p role="alert" className="mt-2 text-xs text-no-800">{t('profile.housingNeedArea')}</p>}
            </>
          }
        >
          <dl className="divide-y divide-slate-100 text-sm">
            <Row label={t('profile.area')}>{areas || t('profile.notSet')}</Row>
            <Row label={t('profile.budget')}>{t('profile.upTo')} {formatShekel(f.maxBudget, locale)}</Row>
            <Row label={t('profile.moveIn')}>{me.moveIn ? monthLabel(me.moveIn, locale) : t('card.flexible')}</Row>
          </dl>
        </ProfileSection>

        {/* 3. Conditions: Required / Not suitable, same presentation as Discover and the full profile. */}
        <ProfileSection
          title={t('profile.conditions')}
          {...common('conditions')}
          editor={
            <div className="space-y-5">
              <PracticeFields value={draft} update={(fn) => setDraft(fn)} />
              <ConditionSections
                requiredLabel={t('onboarding.step3.required')}
                excludedLabel={t('onboarding.step3.excluded')}
                stateOf={(id) => conditionState(draft, id)}
                onToggle={(id, side) => setDraft((cur) => toggleCondition(cur, id, side))}
              />
            </div>
          }
        >
          <div className="mb-3">
            <h3 className="mb-1.5 text-xs font-medium text-slate-600">{t('practice.title')}</h3>
            <PracticeTags profile={me} />
          </div>
          {hasConditions(conditions) ? (
            <ConditionSubsections required={conditions.required} excluded={conditions.excluded} />
          ) : (
            <p className="text-sm text-slate-600">{t('profile.noConditionsSelected')}</p>
          )}
        </ProfileSection>

        {/* 4. Lifestyle */}
        <ProfileSection
          title={t('profile.lifestyle')}
          {...common('lifestyle')}
          editor={<LifestyleChips label={t('profile.lifestyle')} selected={lifestyleOf(draft)} onToggle={(id) => setDraft((cur) => toggleLifestyleOf(cur, id))} />}
        >
          {traits.length === 0 ? <p className="text-sm text-slate-600">{t('profile.noLifestyleSelected')}</p> : <LifestyleTags ids={traits} />}
        </ProfileSection>

        {/* 5. Living habits (five-position scales from the existing answers; the edit flow reuses the questionnaire's habit controls) */}
        <ProfileSection title={t('profile.habitsPersonality')} {...common('habits')} editor={<HabitFields value={draft} update={(fn) => setDraft(fn)} />}>
          <div className="space-y-4">
            {HABIT_QUESTIONS.map((q) => (
              <HabitScale key={q.key} habit={q.key} mine={me.habits[q.key]} />
            ))}
          </div>
        </ProfileSection>

        {/* 6. Personality and interests (the other half of the questionnaire) */}
        <ProfileSection title={t('vibe.title')} {...common('personality')} editor={<PersonalityFields value={draft} update={(fn) => setDraft(fn)} />}>
          {hasPersonalityAnswers(me) ? (
            <PersonalityView profile={me} />
          ) : (
            <button type="button" onClick={() => edit('personality')} className="min-h-[44px] rounded-xl border border-dashed border-brand-300 px-4 text-sm font-bold text-brand-700">
              {t('vibe.addPersonality')}
            </button>
          )}
        </ProfileSection>

        {/* 7. Settings */}
        <ProfileSection title={t('settings.title')}>
          <div className="divide-y divide-slate-100 text-sm">
            <div className="pb-2">
              <InterfaceLanguageMenu />
            </div>
            <div className="flex items-center justify-between gap-3 py-2">
              <span className="font-medium">{t('settings.appearance')}</span>
              {/* One circular button showing the current appearance (sun = light, moon = dark); it toggles the same saved theme. */}
              <button
                type="button"
                onClick={toggleTheme}
                aria-label={dark ? t('settings.toLight') : t('settings.toDark')}
                title={dark ? t('settings.currentDark') : t('settings.currentLight')}
                className="flex h-11 w-11 items-center justify-center rounded-full border border-brand-200 bg-brand-50 text-brand-700"
              >
                {dark ? <MoonIcon size={20} /> : <SunIcon size={20} />}
              </button>
            </div>
            <Link to="/accessibility" className="flex min-h-[48px] items-center justify-between gap-2 pt-2 font-medium">
              <span className="flex items-center gap-2"><AccessibilityIcon size={18} className="text-brand-600" />{t('settings.accessibility')}</span>
              <ChevronRightIcon className="rtl:-scale-x-100" size={18} />
            </Link>
          </div>
        </ProfileSection>

        {/* 8. Subscription: there is no billing flow, so the action keeps its accurate demo label. */}
        <ProfileSection title={t('profile.subscription')}>
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2 text-sm font-semibold">
              <CrownIcon size={18} className={premium ? 'text-brand-600' : 'text-slate-500'} />
              <span>{premium ? t('profile.premiumActive') : t('profile.free', { n: 10 })}</span>
            </div>
            <button type="button" onClick={() => setPremium(!premium)} className="min-h-[44px] shrink-0 rounded-xl border border-brand-200 bg-brand-50 px-3 text-sm font-bold text-brand-700">
              {premium ? t('profile.backToFree') : t('profile.upgrade')}
            </button>
          </div>
        </ProfileSection>

        {/* 9. Account actions: sign out for real accounts, and a separate demo-only block that real users never see. */}
        {cloudConfigured ? (
          <ProfileSection title={t('profile.account')}>
            <p className="mb-2 text-sm text-slate-700">{t('profile.signedInAs')}<bdi dir="ltr">{email}</bdi></p>
            <button
              type="button"
              onClick={() => leave()}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white font-bold text-slate-800"
            >
              <LogOutIcon size={18} />
              {t('profile.signOut')}
            </button>
          </ProfileSection>
        ) : (
          <ProfileSection title={t('profile.demoSection')}>
            <p className="mb-3 text-xs text-slate-600">{t('profile.demoNote')}</p>
            <div className="flex flex-col gap-2">
              {/* No account offline: logging out leaves for the landing page and keeps the demo data on this device. */}
              <button type="button" onClick={() => navigate('/welcome')} className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-3 text-sm font-bold text-slate-800">
                <LogOutIcon size={18} />
                {t('profile.signOut')}
              </button>
              <p className="-mt-1 mb-1 text-xs text-slate-600">{t('profile.demoLogoutNote')}</p>
              <button type="button" onClick={() => setConfirming('restore')} className="min-h-[44px] rounded-xl border border-brand-200 bg-brand-50 px-3 text-sm font-bold text-brand-700">
                {t('profile.restoreDemo')}
              </button>
              <button type="button" onClick={() => setConfirming('reset')} className="min-h-[44px] rounded-xl border border-no-600 bg-white px-3 text-sm font-bold text-no-800 dark:text-no-200">
                {t('profile.resetDemo')}
              </button>
            </div>
          </ProfileSection>
        )}
      </div>

      {confirming === 'reset' && (
        <ConfirmDialog
          danger
          title={t('profile.resetConfirm')}
          confirmLabel={t('profile.resetYes')}
          cancelLabel={t('profile.confirmNo')}
          onCancel={() => setConfirming(null)}
          onConfirm={() => {
            resetLocal();
            navigate('/onboarding');
          }}
        />
      )}
      {confirming === 'signOut' && (
        <ConfirmDialog
          danger
          title={t('profile.signOutTitle')}
          body={t('profile.signOutBody')}
          confirmLabel={t('profile.signOutYes')}
          cancelLabel={t('profile.confirmNo')}
          onCancel={() => setConfirming(null)}
          onConfirm={() => {
            setConfirming(null);
            leave(true);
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
    </div>
  );
}
