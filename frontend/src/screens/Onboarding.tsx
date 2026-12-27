import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { isValidAge, MAX_AGE, MIN_AGE } from '../data/age';
import { normalizeLanguages } from '../data/languages';
import { StorageFullError, useApp } from '../store/useApp';
import { cloudConfigured } from '../lib/neon';
import { useT } from '../i18n';
import type { Profile } from '../types';
import PhotoPicker from '../photo/PhotoPicker';
import { PrimaryButton, Section } from '../components/ui';
import { Chip } from '../components/design';
import { ConditionGroup, LifestyleChips } from '../components/ConditionUI';
import { conditionState, lifestyleOf, tidyPets, toggleCondition, toggleLifestyleOf } from '../matching/conditions';
import LanguageMultiSelect from '../components/LanguageMultiSelect';
import InterfaceLanguageMenu from '../components/InterfaceLanguageMenu';
import { WarningIcon } from '../components/icons';
import { emptyProfile } from '../data/newProfile';
import { HABIT_QUESTIONS } from '../data/questions';
import { HabitFields, HousingFields, PracticeFields } from '../components/ProfileFields';
import { HobbyFields } from '../components/Personality';

const STEP_COUNT = 4;

/** The header and the buttons stay pinned only while they leave most of the screen to the form (large text can fill it). */
function usePinned() {
  const headerRef = useRef<HTMLElement>(null);
  const footerRef = useRef<HTMLElement>(null);
  const [pinned, setPinned] = useState(true);
  useEffect(() => {
    if (typeof ResizeObserver === 'undefined') return;
    const measure = () => setPinned((headerRef.current?.offsetHeight ?? 0) + (footerRef.current?.offsetHeight ?? 0) <= window.innerHeight * 0.6);
    const observer = new ResizeObserver(measure);
    for (const el of [headerRef.current, footerRef.current]) if (el) observer.observe(el);
    window.addEventListener('resize', measure);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, []);
  return { headerRef, footerRef, pinned };
}
const STEP_KEYS = ['s1', 's2', 's3', 's4'] as const;
const LABEL_KEYS = ['l1', 'l2', 'l3', 'l4'] as const;

const input = 'w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 placeholder:text-slate-500 focus:border-brand-400';

/**
 * Onboarding and "edit profile" (Stitch "Final UI", four steps):
 *  1 details (photo, name, age, gender, occupation, bio, spoken languages)
 *  2 what I'm looking for (move-in month, budget, areas)
 *  3 about me and what matters to me (own practices, required / not for me chips, lifestyle)
 *  4 life at home (the existing habit scenarios and personality questions)
 * Every question of the original questionnaire is kept. The answers live in one state object, so they
 * survive Back / Continue. The last step saves; the app only moves on after the save succeeded.
 * Not in the profile data, so not asked: housing type, roommate count, room count (docs/integration-gaps.md).
 */
export default function Onboarding() {
  const { headerRef, footerRef, pinned } = usePinned();
  const existing = useApp((s) => s.me);
  const saveProfileChecked = useApp((s) => s.saveProfileChecked);
  const loadDemoProfile = useApp((s) => s.loadDemoProfile);
  const navigate = useNavigate();
  const { t } = useT();
  // Fixed for the visit: a save that fails still leaves a local profile behind, which does not turn this into an edit.
  const [editingExisting] = useState(!!existing);
  const [step, setStep] = useState(0);
  const [d, setD] = useState<Profile>(existing ?? emptyProfile());
  const [status, setStatus] = useState<'idle' | 'saving' | 'error'>('idle');
  const [photoError, setPhotoError] = useState('');
  // Shown once the field was left, or at once for a saved profile whose age is no longer accepted (see RequireProfile).
  const [ageChecked, setAgeChecked] = useState(!!existing);
  const ageError = ageChecked && d.age !== 0 && !isValidAge(d.age);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const firstStep = useRef(true);

  // Each step is a new "page": move focus to its heading (the route change itself is handled in src/a11y).
  useEffect(() => {
    if (firstStep.current) {
      firstStep.current = false;
      return;
    }
    headingRef.current?.focus();
  }, [step]);

  const key = STEP_KEYS[step];
  const title = t(`onboarding.steps.${key}Title`);
  const sub = t(`onboarding.steps.${key}Sub`);
  const hint = t(`onboarding.steps.${key}Hint`, { min: MIN_AGE, max: MAX_AGE });

  const valid = [
    d.name.trim().length > 0 && isValidAge(d.age),
    d.filters.areas.length > 0,
    true,
    HABIT_QUESTIONS.every((q) => (d.habits[q.key] ?? 0) > 0),
  ][step];

  async function finish() {
    setStatus('saving');
    setPhotoError('');
    try {
      await saveProfileChecked({ ...tidyPets(d), name: d.name.trim(), languages: normalizeLanguages(d.languages) });
      navigate('/discover');
    } catch (e) {
      if (e instanceof StorageFullError) {
        // Nothing was saved. Going back to the old picture is what can free enough room for the next attempt.
        const newPhoto = d.photo !== existing?.photo;
        if (newPhoto) setD((cur) => ({ ...cur, photo: existing?.photo }));
        setPhotoError(t(newPhoto ? 'photo.errNoRoomOnboarding' : 'photo.errNoRoom'));
        setStatus('idle');
        return;
      }
      // The answers are saved on the device and the upload stays queued. Say it here as well as in the save banner: the
      // banner's text doesn't change on a second failure, so pressing Finish again would seem to do nothing.
      setStatus('error');
    }
  }

  function next() {
    if (step < STEP_COUNT - 1) {
      setStep(step + 1);
      window.scrollTo(0, 0);
    } else {
      void finish();
    }
  }

  const saving = status === 'saving';

  return (
    <div className="flex min-h-full flex-col">
      <header ref={headerRef} className={`${pinned ? 'sticky top-[var(--save-banner,0px)] z-10' : ''} bg-slate-50/95 px-5 pt-5 pb-3 backdrop-blur`}>
        {/* The spacer keeps the floating buttons' corner free. When there is no room beside it (large text), it goes above the name. */}
        <div className="mb-3 flex flex-wrap-reverse items-center gap-x-2">
          <div className="flex min-w-0 flex-1 basis-[7rem] flex-wrap items-center justify-between gap-2 break-words">
            <span className="text-xl font-extrabold text-brand-600">{t('common.appName')}</span>
            <span role="status" className="rounded-full border border-brand-200 bg-brand-100 px-3 py-0.5 text-xs font-bold text-brand-700">
              {t('onboarding.stepOf', { n: step + 1, total: STEP_COUNT })}
            </span>
          </div>
          <span aria-hidden="true" className="ms-auto h-10 w-[7.5rem] max-w-full" />
        </div>
        <div className="mb-3">
          <InterfaceLanguageMenu />
        </div>
        <div
          role="progressbar"
          aria-label={t('onboarding.progress')}
          aria-valuemin={1}
          aria-valuemax={STEP_COUNT}
          aria-valuenow={step + 1}
          aria-valuetext={t('onboarding.stepOf', { n: step + 1, total: STEP_COUNT })}
          className="flex flex-wrap gap-1.5"
        >
          {LABEL_KEYS.map((l, i) => (
            <div key={l} className="min-w-0 flex-1 basis-[3.5rem]" aria-hidden="true">
              <div className={`h-1.5 rounded-full ${i <= step ? 'bg-brand-500' : 'bg-slate-200'}`} />
              <div className={`mt-1 truncate text-center text-[0.6875rem] ${i === step ? 'font-bold text-brand-700' : 'text-slate-600'}`}>
                {i < step ? '✓ ' : ''}
                {i + 1}. {t(`onboarding.labels.${l}`)}
              </div>
            </div>
          ))}
        </div>
        <h1 ref={headingRef} tabIndex={-1} aria-describedby={step === 0 && ageError ? 'age-error' : undefined} className="mt-4 text-2xl font-extrabold">
          {title}
        </h1>
        <p className="text-sm text-slate-600">{sub}</p>
      </header>

      <fieldset disabled={saving} className="min-w-0 flex-1 space-y-4 border-0 px-5 pb-6">
        {step === 0 && (
          <>
            {!existing && !cloudConfigured && (
              <div className="rounded-2xl border border-dashed border-brand-300 bg-brand-50 p-3 text-center">
                <button
                  type="button"
                  onClick={() => {
                    loadDemoProfile();
                    navigate('/discover');
                  }}
                  className="min-h-[44px] w-full rounded-xl bg-white font-bold text-brand-700 shadow-sm"
                >
                  {t('onboarding.useDemo')}
                </button>
                <p className="mt-1 text-xs text-slate-600">{t('onboarding.useDemoHint')}</p>
              </div>
            )}
            <PhotoPicker
              showLabel
              photo={d.photo}
              onSave={(photo) => {
                setPhotoError('');
                setD((cur) => ({ ...cur, photo }));
                return true;
              }}
            />
            <label className="block space-y-1">
              <span className="text-sm font-medium">{t('onboarding.fields.firstName')}</span>
              <input className={input} required aria-required="true" autoComplete="given-name" value={d.name} onChange={(e) => setD({ ...d, name: e.target.value })} />
            </label>
            <div className="space-y-1">
              <label className="block space-y-1">
                <span className="text-sm font-medium">{t('onboarding.fields.age', { min: MIN_AGE, max: MAX_AGE })}</span>
                <input className={input} type="number" inputMode="numeric" required aria-required="true" aria-invalid={ageError} aria-describedby={ageError ? 'age-error' : undefined} min={MIN_AGE} max={MAX_AGE} value={d.age || ''} onChange={(e) => setD({ ...d, age: Number(e.target.value) })} onBlur={() => setAgeChecked(true)} />
              </label>
              <p id="age-error" role="alert" className="text-sm font-medium text-coral-700 empty:hidden">
                {ageError ? t('onboarding.fields.ageError', { min: MIN_AGE, max: MAX_AGE }) : ''}
              </p>
            </div>
            <div className="space-y-1" role="group" aria-label={t('onboarding.fields.gender')}>
              <span aria-hidden="true" className="text-sm font-medium">{t('onboarding.fields.gender')}</span>
              <div className="flex flex-wrap gap-2">
                {([['f', 'female', t('onboarding.fields.woman')], ['m', 'male', t('onboarding.fields.man')]] as const).map(([g, variant, label]) => (
                  <Chip key={g} variant={variant} selected={d.gender === g} onClick={() => setD((cur) => ({ ...cur, gender: cur.gender === g ? undefined : g }))} className="flex-1 rounded-xl">
                    {label}
                  </Chip>
                ))}
              </div>
            </div>
            <label className="block space-y-1">
              <span className="text-sm font-medium">{t('onboarding.fields.occupation')}</span>
              <input className={input} placeholder={t('onboarding.fields.occupationPlaceholder')} value={d.occupation} onChange={(e) => setD({ ...d, occupation: e.target.value })} />
            </label>
            <label className="block space-y-1">
              <span className="text-sm font-medium">{t('onboarding.fields.bio')}</span>
              <textarea className={`${input} min-h-24`} maxLength={200} placeholder={t('onboarding.fields.bioPlaceholder')} value={d.bio} onChange={(e) => setD({ ...d, bio: e.target.value })} />
            </label>
            <Section title={t('languages.title')}>
              <LanguageMultiSelect label={t('languages.title')} value={d.languages} onChange={(languages) => setD((cur) => ({ ...cur, languages }))} />
              <p className="mt-2 text-xs text-slate-600">{t('languages.hint')}</p>
            </Section>
          </>
        )}

        {step === 1 && <HousingFields card value={d} update={setD} />}

        {step === 2 && (
          <>
            <PracticeFields card value={d} update={setD} />
            <Section title={`✓ ${t('onboarding.step3.requiredTitle')}`}>
              <p className="mb-3 text-xs text-slate-600">{t('onboarding.step3.conditionsHint')}</p>
              <ConditionGroup side="required" label={t('onboarding.step3.requiredTitle')} stateOf={(id) => conditionState(d, id)} onToggle={(id, side) => setD((cur) => toggleCondition(cur, id, side))} />
            </Section>
            <Section title={`✕ ${t('onboarding.step3.excludedTitle')}`}>
              <ConditionGroup side="excluded" label={t('onboarding.step3.excludedTitle')} stateOf={(id) => conditionState(d, id)} onToggle={(id, side) => setD((cur) => toggleCondition(cur, id, side))} />
            </Section>
            <Section title={t('onboarding.step3.lifestyle')}>
              <p className="mb-3 text-xs text-slate-600">{t('onboarding.step3.lifestyleHint')}</p>
              <LifestyleChips label={t('onboarding.step3.lifestyle')} selected={lifestyleOf(d)} onToggle={(id) => setD((cur) => toggleLifestyleOf(cur, id))} />
            </Section>
          </>
        )}

        {step === 3 && (
          <>
            <HabitFields card value={d} update={setD} />
            {/* Optional: finishing never requires hobbies; they can also be added later in My Profile. */}
            <Section title={`${t('onboarding.step4.hobbies')} · ${t('onboarding.step4.optional')}`}>
              <HobbyFields value={d} update={setD} />
            </Section>
          </>
        )}
      </fieldset>

      <footer ref={footerRef} className={`${pinned ? 'sticky bottom-0' : ''} bg-slate-50/95 px-5 py-4 backdrop-blur`}>
        <div role="alert" className="mb-3 empty:hidden">
          {photoError && <p className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">{photoError}</p>}
        </div>
        {status === 'error' && (
          <div role="alert" className="mb-3 rounded-xl border-2 border-no-600 bg-no-50 p-3 text-no-800">
            <p className="font-bold"><WarningIcon size={18} className="me-1.5 inline-block align-[-3px]" />{t('onboarding.errorTitle')}</p>
            <p className="text-sm">{t('onboarding.errorBody')}</p>
          </div>
        )}
        {saving && <p role="status" className="mb-2 text-center text-xs text-slate-600">{t('onboarding.savingWait')}</p>}
        {!valid && hint && (
          <p id="step-hint" className="mb-2 text-xs text-slate-600">
            {hint}
          </p>
        )}
        <div className="flex flex-wrap gap-3">
          {/* No way out while the saved age is not accepted: RequireProfile would come straight back here. */}
          {step === 0 && existing && isValidAge(existing.age) && (
            <button type="button" onClick={() => navigate('/me')} className="min-h-[48px] rounded-2xl border border-slate-300 bg-white px-5 font-medium text-slate-700">
              {t('onboarding.cancelEdit')}
            </button>
          )}
          {step > 0 && (
            <button type="button" disabled={saving} onClick={() => setStep(step - 1)} className="min-h-[48px] rounded-2xl border border-slate-300 bg-white px-5 font-medium text-slate-700 disabled:opacity-50">
              {t('common.back')}
            </button>
          )}
          <PrimaryButton className="min-h-[48px] flex-1" disabled={!valid || saving} aria-describedby={valid ? undefined : 'step-hint'} onClick={next}>
            {saving ? (
              <span className="inline-flex items-center justify-center gap-2">
                <span aria-hidden="true" className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent motion-reduce:animate-none" />
                {t('onboarding.saving')}
              </span>
            ) : status === 'error' ? (
              t('onboarding.retry')
            ) : step === STEP_COUNT - 1 ? (
              editingExisting ? t('common.save') : t('onboarding.finish')
            ) : (
              t('common.next')
            )}
          </PrimaryButton>
        </div>
      </footer>
    </div>
  );
}
