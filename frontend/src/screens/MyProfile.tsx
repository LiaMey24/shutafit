import { roommateCountText } from '../data/housing';
import { useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import ConfirmDialog from '../components/ConfirmDialog';
import PrivacyLink from '../components/PrivacyLink';
import ChangePassword from '../components/ChangePassword';
import PhotoPicker from '../photo/PhotoPicker';
import { HobbyFields, HobbyTags } from '../components/Personality';
import { PageTitle } from '../components/ui';
import { Chip } from '../components/design';
import GenderBadge from '../components/GenderBadge';
import LanguageMultiSelect from '../components/LanguageMultiSelect';
import HabitScale from '../components/HabitScale';
import { HabitFields, HousingFields, PracticeFields } from '../components/ProfileFields';
import { areaLabel } from '../data/areas';
import { HABIT_QUESTIONS, scaleValue } from '../data/questions';
import { monthLabel } from '../data/moveIn';
import { normalizeLanguages } from '../data/languages';
import { PracticeTags } from '../components/ConditionUI';
import { tidyPets } from '../matching/conditions';
import { PreferenceScales, PreferenceSummary } from '../components/PreferenceScales';
import { useT } from '../i18n';
import { languageLabel } from '../i18n/labels';
import { useApp } from '../store/useApp';
import { cloudConfigured } from '../lib/neon';
import { useAuth } from '../auth/useAuth';
import {
  CrownIcon,
  EyeIcon,
  LogOutIcon,
  PencilIcon,
} from '../components/icons';
import type { Profile } from '../types';
import { formatShekel } from '../data/format';

type SectionId = 'gender' | 'occupation' | 'bio' | 'hobbies' | 'languages' | 'housing' | 'lifestyle' | 'conditions' | 'habits';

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
        <h2 className="min-w-0 break-words text-sm font-bold text-slate-600">{title}</h2>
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
    // Wraps: at large text a long label and its value do not fit side by side.
    <div className="flex flex-wrap items-start justify-between gap-x-4 py-1.5">
      <dt className="min-w-0 break-words text-slate-600">{label}</dt>
      <dd className="ms-auto min-w-0 break-words text-end font-medium">{children}</dd>
    </div>
  );
}

/** The dashed "add" button of a part that is still empty. */
function AddButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="min-h-[44px] rounded-xl border border-dashed border-brand-300 px-4 text-sm font-bold text-brand-700">
      {label}
    </button>
  );
}

const field = 'w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 placeholder:text-slate-500 focus:border-brand-400';

/**
 * My Profile (Stitch "Final UI"): header with edit / preview buttons, the optional sign-up parts that are still empty
 * (each with a button that adds it), then read-only sections in a fixed order
 * (spoken languages, lifestyle, housing, conditions, living habits, subscription, account). Each editable section
 * has a pencil and edits a local draft with Save / Cancel; Save writes through the existing `saveProfile`.
 */
export default function MyProfile() {
  const navigate = useNavigate();
  const { t, tp, lang, locale } = useT();
  const me = useApp((s) => s.me)!;
  const swiped = useApp((s) => Object.keys(s.swipes).length);
  const matchCount = useApp((s) => s.matches.length);
  const premium = useApp((s) => s.premium);
  const setPremium = useApp((s) => s.setPremium);
  const reset = useApp((s) => s.reset);
  const saveProfile = useApp((s) => s.saveProfile);
  const loadDemoProfile = useApp((s) => s.loadDemoProfile);
  const [editing, setEditing] = useState<SectionId | null>(null);
  const [draft, setDraft] = useState<Profile>(me);
  const [confirming, setConfirming] = useState<'reset' | 'restore' | 'logout' | null>(null);
  const [leaving, setLeaving] = useState(false);
  const email = useAuth((s) => s.user?.email);
  const signOut = useAuth((s) => s.signOut);

  const f = me.filters;
  const spoken = me.languages ?? [];
  const areas = f.areas.map((a) => areaLabel(a, lang)).join(', ');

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
  const common = (id: SectionId) => ({ editing: editing === id, onEdit: () => edit(id), onSave: () => save(), onCancel: cancel });

  // Optional at sign-up, so possibly empty: whatever is missing moves to the top of the page, with a button to add it.
  const noGender = !me.gender;
  const noOccupation = !me.occupation.trim();
  const noBio = !me.bio.trim();
  const noLanguages = spoken.length === 0;
  const noHobbies = me.personality.hobbies.length === 0;
  const incomplete = noGender || noOccupation || noBio || noLanguages || noHobbies;

  /* Hobbies (optional, up to five). */
  const hobbiesSection = (
    <ProfileSection title={t('vibe.hobbiesTitle')} {...common('hobbies')} editor={<HobbyFields value={draft} update={(fn) => setDraft(fn)} />}>
      {noHobbies ? <AddButton label={t('vibe.addHobbies')} onClick={() => edit('hobbies')} /> : <HobbyTags profile={me} />}
    </ProfileSection>
  );

  /* 1. Spoken languages: only the selected ones by default; the existing multi-select picker when editing. */
  const languagesSection = (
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
      {noLanguages ? (
        <AddButton label={t('profile.addLanguages')} onClick={() => edit('languages')} />
      ) : (
        <ul className="flex flex-wrap gap-2">
          {spoken.map((id) => (
            <li key={id} className="rounded-full border border-brand-200 bg-brand-50 px-3.5 py-1.5 text-sm">{languageLabel(id, lang)}</li>
          ))}
        </ul>
      )}
    </ProfileSection>
  );

  return (
    <div className="pb-32">
      <PageTitle>{t('nav.profile')}</PageTitle>

      <div className="space-y-4 px-4 pt-1">
        <div className="flex flex-wrap items-center gap-4">
          <PhotoPicker photo={me.photo} onSave={(photo) => saveProfile({ ...me, photo })} />
          <div className="min-w-[7rem] flex-1">
            <h2 className="break-words text-2xl font-extrabold"><bdi>{me.name}</bdi>, {me.age}<GenderBadge gender={me.gender} /></h2>
            {me.occupation && <div className="break-words text-slate-600"><bdi>{me.occupation}</bdi></div>}
            <div className="mt-1 text-xs text-slate-600">{tp('profile.swipes', swiped)} · {tp('profile.matches', matchCount)}</div>
          </div>
        </div>
        <p role="alert" className="text-sm font-semibold text-coral-700 empty:hidden">{saveError}</p>
        {me.bio && <p className="break-words text-sm text-slate-700"><bdi>{me.bio}</bdi></p>}

        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => navigate('/onboarding')} className="flex min-h-[48px] grow basis-[8.5rem] items-center justify-center gap-2 rounded-xl bg-brand-500 px-3 text-sm font-bold text-white">
            <PencilIcon size={16} />
            {t('profile.editProfile')}
          </button>
          <button type="button" onClick={() => navigate('/me/card')} className="flex min-h-[48px] grow basis-[8.5rem] items-center justify-center gap-2 rounded-xl border border-brand-200 bg-brand-100 px-3 text-sm font-bold text-brand-700">
            <EyeIcon size={16} />
            {t('profile.previewCard')}
          </button>
        </div>

        {incomplete && <h2 className="font-bold">{t('profile.completeTitle')}</h2>}
        {noGender && (
          <ProfileSection
            title={t('onboarding.fields.gender')}
            {...common('gender')}
            saveDisabled={!draft.gender}
            editor={
              <div role="group" aria-label={t('onboarding.fields.gender')} className="flex flex-wrap gap-2">
                {([['f', 'female', t('onboarding.fields.woman')], ['m', 'male', t('onboarding.fields.man')]] as const).map(([g, variant, label]) => (
                  <Chip key={g} variant={variant} selected={draft.gender === g} onClick={() => setDraft((cur) => ({ ...cur, gender: g }))} className="flex-1 rounded-xl">
                    {label}
                  </Chip>
                ))}
              </div>
            }
          >
            <AddButton label={t('profile.addGender')} onClick={() => edit('gender')} />
          </ProfileSection>
        )}
        {noOccupation && (
          <ProfileSection
            title={t('onboarding.fields.occupation')}
            {...common('occupation')}
            saveDisabled={!draft.occupation.trim()}
            onSave={() => save({ occupation: draft.occupation.trim() })}
            editor={<input className={field} aria-label={t('onboarding.fields.occupation')} placeholder={t('onboarding.fields.occupationPlaceholder')} maxLength={100} value={draft.occupation} onChange={(e) => setDraft((cur) => ({ ...cur, occupation: e.target.value }))} />}
          >
            <AddButton label={t('profile.addOccupation')} onClick={() => edit('occupation')} />
          </ProfileSection>
        )}
        {noBio && (
          <ProfileSection
            title={t('profile.aboutMe')}
            {...common('bio')}
            saveDisabled={!draft.bio.trim()}
            onSave={() => save({ bio: draft.bio.trim() })}
            editor={<textarea className={`${field} min-h-24`} maxLength={200} aria-label={t('profile.aboutMe')} placeholder={t('onboarding.fields.bioPlaceholder')} value={draft.bio} onChange={(e) => setDraft((cur) => ({ ...cur, bio: e.target.value }))} />}
          >
            <AddButton label={t('profile.addBio')} onClick={() => edit('bio')} />
          </ProfileSection>
        )}
        {noHobbies && hobbiesSection}
        {noLanguages && languagesSection}

        {!noHobbies && hobbiesSection}
        {!noLanguages && languagesSection}

        {/* 2. Lifestyle: what the person does. */}
        <ProfileSection title={t('practice.title')} {...common('lifestyle')} editor={<PracticeFields value={draft} update={(fn) => setDraft(fn)} />}>
          <PracticeTags profile={me} />
        </ProfileSection>

        {/* 3. Housing preferences */}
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
            <Row label={t('homePrefs.count')}>{me.roommateCount ? roommateCountText(me.roommateCount, t('homePrefs.any')) : t('profile.notSet')}</Row>
            <Row label={t('homePrefs.type')}>{me.housingType ? t(`homePrefs.${me.housingType}`) : t('profile.notSet')}</Row>
          </dl>
        </ProfileSection>

        {/* 4. Conditions: Required / Not suitable, same presentation as Discover and the full profile. */}
        <ProfileSection title={t('profile.conditions')} {...common('conditions')} editor={<PreferenceScales value={draft} update={(fn) => setDraft(fn)} />}>
          <PreferenceSummary profile={me} />
        </ProfileSection>

        {/* 5. Living habits (five-position scales from the existing answers; the edit flow reuses the questionnaire's habit controls) */}
        <ProfileSection title={t('profile.habitsPersonality')} {...common('habits')} editor={<HabitFields value={draft} update={(fn) => setDraft(fn)} />}>
          <div className="space-y-4">
            {HABIT_QUESTIONS.map((q) => (
              <HabitScale key={q.key} habit={q.key} mine={scaleValue(me, q.key)} />
            ))}
          </div>
        </ProfileSection>

        {/* 6. Subscription: there is no billing flow, so the action keeps its accurate demo label. */}
        <ProfileSection title={t('profile.subscription')}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2 text-sm font-semibold">
              <CrownIcon size={18} className={premium ? 'text-brand-600' : 'text-slate-500'} />
              <span>{premium ? t('profile.premiumActive') : t('profile.free', { n: 10 })}</span>
            </div>
            <button type="button" onClick={() => setPremium(!premium)} className="min-h-[44px] max-w-full rounded-xl border border-brand-200 bg-brand-50 px-3 text-sm font-bold text-brand-700">
              {premium ? t('profile.backToFree') : t('profile.upgrade')}
            </button>
          </div>
        </ProfileSection>

        {/* 7. Account actions: sign out for real accounts, and a separate demo-only block that real users never see. */}
        {cloudConfigured ? (
          <ProfileSection title={t('profile.account')}>
            <p className="mb-2 break-words text-sm text-slate-700">{t('profile.signedInAs')}<bdi dir="ltr">{email}</bdi></p>
            <ChangePassword email={email} />
            <button
              type="button"
              disabled={leaving}
              onClick={() => {
                // Waits for changes that are still being saved, and asks first when one cannot be.
                setLeaving(true);
                void signOut().then((result) => {
                  setLeaving(false);
                  if (result === 'unsaved') setConfirming('logout');
                  else navigate('/welcome');
                });
              }}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white font-bold text-slate-800 disabled:opacity-60"
            >
              <LogOutIcon size={18} />
              {leaving ? t('save.leaving') : t('profile.signOut')}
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
        <PrivacyLink />
      </div>

      {confirming === 'logout' && (
        <ConfirmDialog
          danger
          title={t('save.logoutTitle')}
          body={t('save.logoutBody')}
          confirmLabel={t('save.logoutYes')}
          cancelLabel={t('save.logoutNo')}
          onCancel={() => setConfirming(null)}
          onConfirm={() => {
            void signOut(true).then(() => navigate('/welcome'));
          }}
        />
      )}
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
    </div>
  );
}
