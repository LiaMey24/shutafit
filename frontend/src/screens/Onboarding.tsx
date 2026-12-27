import { monthKey, monthLabel } from '../data/moveIn';
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { isValidAge, MAX_AGE, MIN_AGE } from '../data/age';
import { HABIT_QUESTIONS, HOBBIES, MUSIC, PET_ATTITUDES, PET_TYPES, SHOWS, SOCIAL_QUESTION, WEEKENDS, pickShows } from '../data/questions';
import { useApp } from '../store/useApp';
import type { Profile, Weekend } from '../types';
import AreaPicker from '../components/AreaPicker';
import PhotoPicker from '../photo/PhotoPicker';
import { ChipSelect, PillRadio, PrimaryButton, ScalePicker, Section, YesNo } from '../components/ui';

const STEPS = [
  { title: 'נעים להכיר', sub: 'הפרופיל שלך מציג את האדם, לא את הדירה.', hint: `כדי להמשיך יש למלא שם פרטי וגיל (${MIN_AGE}–${MAX_AGE}).` },
  { title: 'תנאי סף', sub: 'נראה לך רק התאמות שעומדות בתנאים אלה.', hint: 'כדי להמשיך יש לבחור לפחות אזור אחד.' },
  { title: 'הרגלי מגורים', sub: 'תרחישים מהיומיום. אין תשובה נכונה, רק כנה.', hint: 'כדי להמשיך יש לענות על כל השאלות.' },
  { title: 'עוד קצת עליך, כדי שנמצא התאמה בול', sub: '', hint: 'כדי לסיים יש לבחור לפחות תשובה אחת על סופ״ש ולפחות תחביב אחד.' },
];

function emptyProfile(): Profile {
  return {
    id: 'me',
    name: '',
    age: 0,
    occupation: '',
    bio: '',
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
    personality: { socialBattery: 0, weekend: [], hobbies: [], shows: [], music: [] },
  };
}

const input = 'w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 placeholder:text-slate-500 focus:border-brand-400';

export default function Onboarding() {
  const existing = useApp((s) => s.me);
  const saveProfile = useApp((s) => s.saveProfile);
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [d, setD] = useState<Profile>(existing ?? emptyProfile());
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

  const setF = (patch: Partial<Profile['filters']>) => setD({ ...d, filters: { ...d.filters, ...patch } });
  const setH = (patch: Partial<Profile['habits']>) => setD({ ...d, habits: { ...d.habits, ...patch } });
  const setP = (patch: Partial<Profile['personality']>) => setD({ ...d, personality: { ...d.personality, ...patch } });

  const valid = [
    d.name.trim().length > 0 && isValidAge(d.age),
    d.filters.areas.length > 0,
    Object.values(d.habits).every((v) => v > 0) && d.personality.socialBattery > 0,
    d.personality.weekend.length > 0 && d.personality.hobbies.length > 0,
  ][step];

  function next() {
    if (step < STEPS.length - 1) {
      setStep(step + 1);
      window.scrollTo(0, 0);
    } else {
      // Pet kinds and details are kept only for someone who has a pet.
      const { hasPet, petTypes, petDetails } = d.filters;
      const filters = { ...d.filters, petTypes: hasPet ? petTypes ?? [] : [], petDetails: hasPet ? petDetails?.trim() ?? '' : '' };
      const stored = saveProfile({ ...d, filters, name: d.name.trim() });
      if (!stored && d.photo !== existing?.photo) {
        // Not enough room for the new picture: undo the save and go back to the old one, so saving again can work.
        useApp.setState({ me: existing });
        setD({ ...d, photo: existing?.photo });
        setPhotoError('אין מספיק מקום פנוי בדפדפן לתמונה החדשה, ולכן היא הוסרה. אפשר לשמור בלעדיה.');
        return;
      }
      navigate('/discover');
    }
  }

  return (
    <div className="flex min-h-full flex-col">
      <header className="sticky top-0 z-10 bg-slate-50/95 px-5 pt-5 pb-3 backdrop-blur">
        <div className="mb-4 flex items-center justify-between pl-12">
          <span className="text-xl font-extrabold text-brand-600">Shutafit</span>
          <span role="status" className="text-sm text-slate-600">
            שלב {step + 1} מתוך {STEPS.length}
          </span>
        </div>
        <div
          role="progressbar"
          aria-label="התקדמות בשאלון"
          aria-valuemin={1}
          aria-valuemax={STEPS.length}
          aria-valuenow={step + 1}
          aria-valuetext={`שלב ${step + 1} מתוך ${STEPS.length}`}
          className="flex gap-1.5"
        >
          {STEPS.map((_, i) => (
            <div key={i} className={`h-1.5 flex-1 rounded-full ${i <= step ? 'bg-brand-500' : 'bg-slate-200'}`} />
          ))}
        </div>
        <h1 ref={headingRef} tabIndex={-1} aria-describedby={step === 0 && ageError ? 'age-error' : undefined} className="mt-4 text-2xl font-extrabold">
          {STEPS[step].title}
        </h1>
        {STEPS[step].sub && <p className="text-sm text-slate-600">{STEPS[step].sub}</p>}
      </header>

      <div className="flex-1 space-y-4 px-5 pb-6">
        {step === 0 && (
          <>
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
              <span className="text-sm font-medium">שם פרטי (חובה)</span>
              <input className={input} required aria-required="true" autoComplete="given-name" value={d.name} onChange={(e) => setD({ ...d, name: e.target.value })} />
            </label>
            <div className="space-y-1">
              <label className="block space-y-1">
                <span className="text-sm font-medium">גיל (חובה, {MIN_AGE}–{MAX_AGE})</span>
                <input className={input} type="number" inputMode="numeric" required aria-required="true" aria-invalid={ageError} aria-describedby={ageError ? 'age-error' : undefined} min={MIN_AGE} max={MAX_AGE} value={d.age || ''} onChange={(e) => setD({ ...d, age: Number(e.target.value) })} onBlur={() => setAgeChecked(true)} />
              </label>
              {ageError && (
                <p id="age-error" className="text-sm font-medium text-coral-700">
                  השימוש ב-Shutafit הוא מגיל {MIN_AGE} עד {MAX_AGE}. יש להזין גיל במספר שלם.
                </p>
              )}
            </div>
            <div className="space-y-1" role="group" aria-label="מגדר">
              <span aria-hidden="true" className="text-sm font-medium">מגדר</span>
              <div className="flex gap-2">
                {([['f', 'אישה'], ['m', 'גבר']] as const).map(([g, label]) => (
                  <button
                    key={g}
                    type="button"
                    aria-pressed={d.gender === g}
                    onClick={() => setD({ ...d, gender: d.gender === g ? undefined : g })}
                    className={`flex-1 rounded-xl border px-3 py-2 text-sm ${d.gender === g ? 'border-brand-500 bg-brand-500 text-white' : 'border-slate-200 bg-white'}`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
            <label className="block space-y-1">
              <span className="text-sm font-medium">מועד כניסה מבוקש</span>
              <select className={input} value={d.moveIn ?? ''} onChange={(e) => setD({ ...d, moveIn: e.target.value || undefined })}>
                <option value="">לא משנה</option>
                {Array.from({ length: 12 }, (_, i) => monthKey(i)).map((k) => (
                  <option key={k} value={k}>{monthLabel(k)}</option>
                ))}
              </select>
            </label>
            <label className="block space-y-1">
              <span className="text-sm font-medium">עיסוק</span>
              <input className={input} placeholder="למשל: סטודנט/ית לעיצוב" value={d.occupation} onChange={(e) => setD({ ...d, occupation: e.target.value })} />
            </label>
            <label className="block space-y-1">
              <span className="text-sm font-medium">קצת עליי</span>
              <textarea className={`${input} min-h-24`} maxLength={200} placeholder="מה חשוב לך בבית משותף?" value={d.bio} onChange={(e) => setD({ ...d, bio: e.target.value })} />
            </label>
          </>
        )}

        {step === 1 && (
          <>
            <Section title="תקציב ואזור">
              <label className="block">
                <div className="flex justify-between text-sm">
                  <span className="font-medium">שכר דירה מקסימלי לחודש (לאדם)</span>
                  <b className="text-brand-600">₪{d.filters.maxBudget.toLocaleString('he-IL')}</b>
                </div>
                <input type="range" min={1500} max={6000} step={100} value={d.filters.maxBudget} aria-valuetext={`₪${d.filters.maxBudget.toLocaleString('he-IL')}`} onChange={(e) => setF({ maxBudget: Number(e.target.value) })} className="mt-2 w-full accent-brand-500" />
              </label>
              <div className="mt-3 mb-2 text-sm font-medium">אזורים מבוקשים (לפחות אחד)</div>
              <AreaPicker label="אזורים מבוקשים (לפחות אחד)" value={d.filters.areas} onChange={(areas) => setF({ areas })} />
            </Section>
            <Section title="עישון">
              <YesNo label="אני מעשן/ת" value={d.filters.smokes} onChange={(smokes) => setF({ smokes })} />
              <YesNo label="מוכן/ה לגור עם מעשן/ת" value={d.filters.okWithSmoker} onChange={(okWithSmoker) => setF({ okWithSmoker })} />
            </Section>
            <Section title="חיות מחמד">
              <YesNo label="יש לי חיית מחמד" value={d.filters.hasPet} onChange={(hasPet) => setF({ hasPet })} />
              {d.filters.hasPet && (
                <div className="pb-2.5">
                  <div className="mb-2 text-sm font-medium">איזו חיה?</div>
                  <ChipSelect label="איזו חיה?" options={PET_TYPES} value={d.filters.petTypes ?? []} onChange={(petTypes) => setF({ petTypes })} />
                  <label className="mt-3 block space-y-1">
                    <span className="text-sm font-medium">פירוט (לא חובה)</span>
                    <input className={input} maxLength={100} placeholder="למשל: כלבה קטנה ורגועה בת 3" value={d.filters.petDetails ?? ''} onChange={(e) => setF({ petDetails: e.target.value })} />
                  </label>
                </div>
              )}
              <PillRadio
                label="מוכן/ה לגור עם חיית מחמד"
                options={PET_ATTITUDES}
                value={d.filters.petAttitude ?? (d.filters.okWithPet ? 'yes' : 'no')}
                onChange={(petAttitude) => setF({ petAttitude, okWithPet: petAttitude !== 'no' })}
              />
            </Section>
            <Section title="כשרות ושבת">
              <YesNo label="שומר/ת כשרות" value={d.filters.keepsKosher} onChange={(keepsKosher) => setF({ keepsKosher, kosherIsDealBreaker: keepsKosher && d.filters.kosherIsDealBreaker })} />
              {d.filters.keepsKosher && (
                <YesNo label="מוכן/ה לגור רק עם מי ששומר/ת כשרות" value={d.filters.kosherIsDealBreaker} onChange={(kosherIsDealBreaker) => setF({ kosherIsDealBreaker })} />
              )}
              <YesNo label="שומר/ת שבת" value={d.filters.keepsShabbat} onChange={(keepsShabbat) => setF({ keepsShabbat, shabbatIsDealBreaker: keepsShabbat && d.filters.shabbatIsDealBreaker })} />
              {d.filters.keepsShabbat && (
                <YesNo label="מוכן/ה לגור רק עם מי ששומר/ת שבת" value={d.filters.shabbatIsDealBreaker} onChange={(shabbatIsDealBreaker) => setF({ shabbatIsDealBreaker })} />
              )}
            </Section>
          </>
        )}

        {step === 2 && (
          <>
            {HABIT_QUESTIONS.map((q) => (
              <Section key={q.key} title={q.topic}>
                <ScalePicker question={q.question} options={q.options} value={d.habits[q.key]} onChange={(v) => setH({ [q.key]: v })} />
              </Section>
            ))}
            <Section title={SOCIAL_QUESTION.topic}>
              <ScalePicker question={SOCIAL_QUESTION.question} options={SOCIAL_QUESTION.options} value={d.personality.socialBattery} onChange={(socialBattery) => setP({ socialBattery })} />
            </Section>
          </>
        )}

        {step === 3 && (
          <>
            <Section title="איך נראה סופ״ש טיפוסי?">
              <ChipSelect label="איך נראה סופ״ש טיפוסי?" options={WEEKENDS} value={d.personality.weekend} onChange={(weekend) => setP({ weekend: weekend as Weekend[] })} />
            </Section>
            <Section title="מה התחביבים שלך?">
              <p className="mb-2 text-xs text-slate-600">אפשר לבחור עד 5</p>
              <ChipSelect label="מה התחביבים שלך? אפשר לבחור עד 5" options={HOBBIES} value={d.personality.hobbies} max={5} onChange={(hobbies) => setP({ hobbies })} />
            </Section>
            <Section title="מה רואים בטלוויזיה?">
              <ChipSelect label="מה רואים בטלוויזיה?" options={SHOWS} value={d.personality.shows} onChange={(shows) => setP({ shows: pickShows(d.personality.shows, shows) })} />
            </Section>
            <Section title="מה מתנגן ברקע?">
              <ChipSelect label="מה מתנגן ברקע?" options={MUSIC} value={d.personality.music} onChange={(music) => setP({ music })} />
            </Section>
          </>
        )}
      </div>

      <footer className="sticky bottom-0 flex flex-wrap gap-3 bg-slate-50/95 px-5 py-4 backdrop-blur">
        <div role="alert" className="w-full empty:hidden">
          {photoError && <p className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">{photoError}</p>}
        </div>
        {!valid && (
          <p id="step-hint" className="w-full text-xs text-slate-600">
            {STEPS[step].hint}
          </p>
        )}
        {step > 0 && (
          <button type="button" onClick={() => setStep(step - 1)} className="rounded-2xl border border-slate-300 bg-white px-5 py-3 font-medium text-slate-700">
            חזרה
          </button>
        )}
        <PrimaryButton className="flex-1" disabled={!valid} aria-describedby={valid ? undefined : 'step-hint'} onClick={next}>
          {step === STEPS.length - 1 ? (existing ? 'שמירה' : 'בואו נמצא שותפים') : 'המשך'}
        </PrimaryButton>
      </footer>
    </div>
  );
}
