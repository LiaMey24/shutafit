import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { monthKey, monthLabel } from '../data/moveIn';
import { AREAS, HABIT_QUESTIONS, HOBBIES, MUSIC, SHOWS, SOCIAL_QUESTION, WEEKENDS, type Option } from '../data/questions';
import { normalizeLanguages } from '../data/languages';
import { useApp } from '../store/useApp';
import { cloudConfigured } from '../lib/neon';
import { useT, type Lang } from '../i18n';
import { habitQuestion, habitTopic, optionLabel } from '../i18n/labels';
import type { Profile } from '../types';
import { Avatar, ChipSelect, PrimaryButton, ScalePicker, Section, YesNo } from '../components/ui';
import { Chip, LanguageSwitch } from '../components/design';
import { ConditionSections, LifestyleChips } from '../components/ConditionUI';
import { conditionState, lifestyleOf, toggleCondition, toggleLifestyleOf } from '../matching/conditions';
import LanguagePicker from '../components/LanguagePicker';

const STEP_COUNT = 4;
const STEP_KEYS = ['s1', 's2', 's3', 's4'] as const;
const LABEL_KEYS = ['l1', 'l2', 'l3', 'l4'] as const;

function emptyProfile(): Profile {
  return {
    id: 'me',
    name: '',
    age: 0,
    occupation: '',
    bio: '',
    languages: [],
    filters: {
      maxBudget: 3000,
      areas: [],
      smokes: false,
      okWithSmoker: false,
      hasPet: false,
      okWithPet: true,
      keepsKosher: false,
      kosherIsDealBreaker: false,
      keepsShabbat: false,
      shabbatIsDealBreaker: false,
    },
    habits: { cleanliness: 0, sleep: 0, presence: 0, guests: 0, noise: 0 },
    personality: { socialBattery: 0, weekend: '' as Profile['personality']['weekend'], hobbies: [], shows: [], music: [] },
  };
}

const input = 'w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 placeholder:text-slate-500 focus:border-brand-400';

/** Option lists with labels in the current language (ids stay the stable values that are stored). */
const localized = (lang: Lang, list: Option[]): Option[] => list.map((o) => ({ id: o.id, label: optionLabel(lang, list, o.id) }));

/**
 * Onboarding and "edit profile" (Stitch "Final UI", four steps):
 *  1 details (photo, name, age, gender, occupation, bio, spoken languages)
 *  2 what I'm looking for (move-in month, budget, areas)
 *  3 what matters to me (deal-breaker chips: required / not for me, plus my own habits)
 *  4 life at home (the existing habit scenarios and personality questions)
 * Every question of the original questionnaire is kept. The answers live in one state object, so they
 * survive Back / Continue. The last step saves; the app only moves on after the save succeeded.
 * Not in the profile data, so not asked: housing type, roommate count, room count (docs/integration-gaps.md).
 */
export default function Onboarding() {
  const existing = useApp((s) => s.me);
  const saveProfileChecked = useApp((s) => s.saveProfileChecked);
  const loadDemoProfile = useApp((s) => s.loadDemoProfile);
  const navigate = useNavigate();
  const { t, lang, locale } = useT();
  const [step, setStep] = useState(0);
  const [d, setD] = useState<Profile>(existing ?? emptyProfile());
  const [status, setStatus] = useState<'idle' | 'saving' | 'error'>('idle');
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

  // Functional updates: two quick taps never overwrite each other with a stale copy of the answers.
  const setF = (patch: Partial<Profile['filters']>) => setD((cur) => ({ ...cur, filters: { ...cur.filters, ...patch } }));
  const setH = (patch: Partial<Profile['habits']>) => setD((cur) => ({ ...cur, habits: { ...cur.habits, ...patch } }));
  const setP = (patch: Partial<Profile['personality']>) => setD((cur) => ({ ...cur, personality: { ...cur.personality, ...patch } }));

  const key = STEP_KEYS[step];
  const title = t(`onboarding.steps.${key}Title`);
  const sub = t(`onboarding.steps.${key}Sub`);
  const hint = t(`onboarding.steps.${key}Hint`);

  const valid = [
    d.name.trim().length > 0 && d.age >= 16 && d.age <= 99,
    d.filters.areas.length > 0,
    true,
    Object.values(d.habits).every((v) => v > 0) && d.personality.socialBattery > 0 && !!d.personality.weekend && d.personality.hobbies.length > 0,
  ][step];

  function onPhoto(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    // Downscale so the photo fits comfortably in localStorage.
    const img = new Image();
    img.onload = () => {
      const size = 320;
      const canvas = document.createElement('canvas');
      const scale = size / Math.min(img.width, img.height);
      canvas.width = canvas.height = size;
      const ctx = canvas.getContext('2d')!;
      ctx.drawImage(img, (size - img.width * scale) / 2, (size - img.height * scale) / 2, img.width * scale, img.height * scale);
      setD((cur) => ({ ...cur, photo: canvas.toDataURL('image/jpeg', 0.8) }));
      URL.revokeObjectURL(img.src);
    };
    img.src = URL.createObjectURL(file);
  }

  async function finish() {
    setStatus('saving');
    try {
      await saveProfileChecked({ ...d, name: d.name.trim(), languages: normalizeLanguages(d.languages) });
      navigate('/discover');
    } catch {
      setStatus('error'); // the answers are already saved on the device; the user can retry the upload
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

  const f = d.filters;

  const saving = status === 'saving';

  return (
    <div className="flex min-h-full flex-col">
      <header className="sticky top-0 z-10 bg-slate-50/95 px-5 pt-5 pb-3 backdrop-blur">
        <div className="mb-3 flex items-center justify-between pe-12">
          <span className="text-xl font-extrabold text-brand-600">{t('common.appName')}</span>
          <span role="status" className="rounded-full border border-brand-200 bg-brand-100 px-3 py-0.5 text-xs font-bold text-brand-700">
            {t('onboarding.stepOf', { n: step + 1, total: STEP_COUNT })}
          </span>
        </div>
        <div className="mb-3">
          <LanguageSwitch />
        </div>
        <div
          role="progressbar"
          aria-label={t('onboarding.progress')}
          aria-valuemin={1}
          aria-valuemax={STEP_COUNT}
          aria-valuenow={step + 1}
          aria-valuetext={t('onboarding.stepOf', { n: step + 1, total: STEP_COUNT })}
          className="flex gap-1.5"
        >
          {LABEL_KEYS.map((l, i) => (
            <div key={l} className="flex-1" aria-hidden="true">
              <div className={`h-1.5 rounded-full ${i <= step ? 'bg-brand-500' : 'bg-slate-200'}`} />
              <div className={`mt-1 truncate text-center text-[0.6875rem] ${i === step ? 'font-bold text-brand-700' : 'text-slate-600'}`}>
                {i < step ? '✓ ' : ''}
                {i + 1}. {t(`onboarding.labels.${l}`)}
              </div>
            </div>
          ))}
        </div>
        <h1 ref={headingRef} tabIndex={-1} className="mt-4 text-2xl font-extrabold">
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
            <div className="flex items-center gap-4">
              <Avatar name={d.name || '?'} photo={d.photo} id="me" className="h-20 w-20 text-3xl" />
              <label className="cursor-pointer rounded-xl border border-dashed border-brand-400 px-4 py-2 text-sm font-medium text-brand-600 focus-within:outline focus-within:outline-[3px] focus-within:outline-offset-2 focus-within:outline-brand-700">
                {d.photo ? t('onboarding.fields.changePhoto') : t('onboarding.fields.addPhoto')}
                <input type="file" accept="image/*" className="sr-only" onChange={onPhoto} />
              </label>
            </div>
            <label className="block space-y-1">
              <span className="text-sm font-medium">{t('onboarding.fields.firstName')}</span>
              <input className={input} required aria-required="true" autoComplete="given-name" value={d.name} onChange={(e) => setD({ ...d, name: e.target.value })} />
            </label>
            <label className="block space-y-1">
              <span className="text-sm font-medium">{t('onboarding.fields.age')}</span>
              <input className={input} type="number" inputMode="numeric" required aria-required="true" min={16} max={99} value={d.age || ''} onChange={(e) => setD({ ...d, age: Number(e.target.value) })} />
            </label>
            <div className="space-y-1" role="group" aria-label={t('onboarding.fields.gender')}>
              <span aria-hidden="true" className="text-sm font-medium">{t('onboarding.fields.gender')}</span>
              <div className="flex gap-2">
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
              <LanguagePicker value={d.languages} onChange={(languages) => setD((cur) => ({ ...cur, languages }))} />
              <p className="mt-2 text-xs text-slate-600">{t('languages.hint')}</p>
            </Section>
          </>
        )}

        {step === 1 && (
          <>
            <Section title={t('onboarding.step2.moveInSection')}>
              <label className="block space-y-1">
                <span className="text-sm font-medium">{t('onboarding.fields.moveIn')}</span>
                <select className={input} value={d.moveIn ?? ''} onChange={(e) => setD({ ...d, moveIn: e.target.value || undefined })}>
                  <option value="">{t('onboarding.fields.moveInAny')}</option>
                  {Array.from({ length: 12 }, (_, i) => monthKey(i)).map((k) => (
                    <option key={k} value={k}>{monthLabel(k, locale)}</option>
                  ))}
                </select>
              </label>
            </Section>
            <Section title={t('onboarding.step2.budgetAndAreas')}>
              <label className="block">
                <div className="flex justify-between text-sm">
                  <span className="font-medium">{t('onboarding.step2.maxRent')}</span>
                  <b className="text-brand-600">₪{f.maxBudget.toLocaleString(locale)}</b>
                </div>
                <input type="range" min={1500} max={6000} step={100} value={f.maxBudget} aria-valuetext={`₪${f.maxBudget.toLocaleString(locale)}`} onChange={(e) => setF({ maxBudget: Number(e.target.value) })} className="mt-2 w-full accent-brand-500" />
              </label>
              <div className="mt-3 mb-2 text-sm font-medium">{t('onboarding.step2.areas')}</div>
              <ChipSelect label={t('onboarding.step2.areas')} options={localized(lang, AREAS)} value={f.areas} onChange={(areas) => setF({ areas })} />
            </Section>
          </>
        )}

        {step === 2 && (
          <>
            <Section title={t('onboarding.step3.conditions')}>
              <p className="mb-3 text-xs text-slate-600">{t('onboarding.step3.conditionsHint')}</p>
              <ConditionSections
                requiredLabel={t('onboarding.step3.required')}
                excludedLabel={t('onboarding.step3.excluded')}
                stateOf={(id) => conditionState(d, id)}
                onToggle={(id, side) => setD((cur) => toggleCondition(cur, id, side))}
              />
            </Section>
            <Section title={t('onboarding.step3.mine')}>
              <YesNo label={t('onboarding.step3.iSmoke')} value={f.smokes} onChange={(smokes) => setF({ smokes })} />
              <YesNo label={t('onboarding.step3.iHavePet')} value={f.hasPet} onChange={(hasPet) => setF({ hasPet })} />
              <YesNo label={t('onboarding.step3.iKeepKosher')} value={f.keepsKosher} onChange={(keepsKosher) => setF({ keepsKosher, kosherIsDealBreaker: keepsKosher && f.kosherIsDealBreaker })} />
              <YesNo label={t('onboarding.step3.iKeepShabbat')} value={f.keepsShabbat} onChange={(keepsShabbat) => setF({ keepsShabbat, shabbatIsDealBreaker: keepsShabbat && f.shabbatIsDealBreaker })} />
              <YesNo label={t('onboarding.step3.iHostPartners')} value={d.hostsPartners ?? false} onChange={(hostsPartners) => setD((cur) => ({ ...cur, hostsPartners }))} />
            </Section>
            <Section title={t('onboarding.step3.lifestyle')}>
              <p className="mb-3 text-xs text-slate-600">{t('onboarding.step3.lifestyleHint')}</p>
              <LifestyleChips label={t('onboarding.step3.lifestyle')} selected={lifestyleOf(d)} onToggle={(id) => setD((cur) => toggleLifestyleOf(cur, id))} />
            </Section>
          </>
        )}

        {step === 3 && (
          <>
            {HABIT_QUESTIONS.map((q) => {
              const hq = habitQuestion(lang, q.key);
              return (
                <Section key={q.key} title={habitTopic(lang, q.key)}>
                  <ScalePicker question={hq.question} options={hq.options} value={d.habits[q.key]} onChange={(v) => setH({ [q.key]: v })} />
                </Section>
              );
            })}
            <Section title={habitTopic(lang, SOCIAL_QUESTION.key)}>
              <ScalePicker
                question={habitQuestion(lang, SOCIAL_QUESTION.key).question}
                options={habitQuestion(lang, SOCIAL_QUESTION.key).options}
                value={d.personality.socialBattery}
                onChange={(socialBattery) => setP({ socialBattery })}
              />
            </Section>
            <Section title={t('onboarding.step4.weekend')}>
              <ChipSelect single label={t('onboarding.step4.weekend')} options={localized(lang, WEEKENDS)} value={[d.personality.weekend]} onChange={(v) => setP({ weekend: (v[v.length - 1] ?? d.personality.weekend) as Profile['personality']['weekend'] })} />
            </Section>
            <Section title={t('onboarding.step4.hobbies')}>
              <ChipSelect label={t('onboarding.step4.hobbies')} options={localized(lang, HOBBIES)} value={d.personality.hobbies} max={5} onChange={(hobbies) => setP({ hobbies })} />
            </Section>
            <Section title={t('onboarding.step4.shows')}>
              <ChipSelect label={t('onboarding.step4.shows')} options={localized(lang, SHOWS)} value={d.personality.shows} onChange={(shows) => setP({ shows })} />
            </Section>
            <Section title={t('onboarding.step4.music')}>
              <ChipSelect label={t('onboarding.step4.music')} options={localized(lang, MUSIC)} value={d.personality.music} onChange={(music) => setP({ music })} />
            </Section>
          </>
        )}
      </fieldset>

      <footer className="sticky bottom-0 bg-slate-50/95 px-5 py-4 backdrop-blur">
        {status === 'error' && (
          <div role="alert" className="mb-3 rounded-xl border-2 border-no-600 bg-no-50 p-3 text-no-800">
            <p className="font-bold"><span aria-hidden="true">⚠ </span>{t('onboarding.errorTitle')}</p>
            <p className="text-sm">{t('onboarding.errorBody')}</p>
          </div>
        )}
        {saving && <p role="status" className="mb-2 text-center text-xs text-slate-600">{t('onboarding.savingWait')}</p>}
        {!valid && hint && (
          <p id="step-hint" className="mb-2 text-xs text-slate-600">
            {hint}
          </p>
        )}
        <div className="flex gap-3">
          {step === 0 && existing && (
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
              existing ? t('common.save') : t('onboarding.finish')
            ) : (
              t('common.next')
            )}
          </PrimaryButton>
        </div>
      </footer>
    </div>
  );
}
