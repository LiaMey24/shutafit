import { Link, useNavigate } from 'react-router-dom';
import { Section } from '../components/ui';
import PhotoPicker from '../photo/PhotoPicker';
import { areaLabel } from '../data/areas';
import { HABIT_QUESTIONS, HOBBIES, SOCIAL_QUESTION, WEEKENDS, labelOf } from '../data/questions';
import { petSummary } from '../data/petSummary';
import { useApp } from '../store/useApp';
import { cloudConfigured } from '../lib/neon';
import { useAuth } from '../auth/useAuth';

export default function MyProfile() {
  const navigate = useNavigate();
  const me = useApp((s) => s.me)!;
  const swiped = useApp((s) => Object.keys(s.swipes).length);
  const matchCount = useApp((s) => s.matches.length);
  const premium = useApp((s) => s.premium);
  const saveProfile = useApp((s) => s.saveProfile);
  const setPremium = useApp((s) => s.setPremium);
  const reset = useApp((s) => s.reset);
  const email = useAuth((s) => s.user?.email);
  const signOut = useAuth((s) => s.signOut);
  const f = me.filters;

  function savePhoto(photo: string | undefined) {
    if (saveProfile({ ...me, photo })) return true;
    saveProfile(me);
    return false;
  }

  const dealBreakers = [
    !f.okWithSmoker && 'בלי מעשנים',
    !f.okWithPet && 'בלי חיות מחמד',
    f.kosherIsDealBreaker && 'רק שומרי כשרות',
    f.shabbatIsDealBreaker && 'רק שומרי שבת',
  ].filter(Boolean) as string[];

  return (
    <div className="space-y-4 px-4 pt-16 pb-6">
      <div className="flex items-center gap-4">
        <PhotoPicker photo={me.photo} onSave={savePhoto} />
        <div>
          <h1 className="text-2xl font-extrabold">{me.name}, {me.age}</h1>
          <div className="text-slate-600">{me.occupation}</div>
          <div className="mt-1 text-xs text-slate-600">{swiped} החלקות · {matchCount} התאמות</div>
        </div>
      </div>
      {me.bio && <p className="text-sm text-slate-700">{me.bio}</p>}

      <Section title="תנאי סף">
        <div className="space-y-1 text-sm">
          <div><span aria-hidden="true">💰 </span>עד ₪{f.maxBudget.toLocaleString('he-IL')} · <span aria-hidden="true">📍 </span>{f.areas.map(areaLabel).join(', ')}</div>
          {f.hasPet && <div><span aria-hidden="true">🐾 </span>{petSummary(f)}</div>}
          {f.okWithPet && f.petAttitude === 'preferNot' && <div>מעדיף/ה בלי חיות מחמד</div>}
          <div>{dealBreakers.length ? `🚫 ${dealBreakers.join(' · ')}` : 'אין תנאי סף נוספים'}</div>
        </div>
      </Section>

      <Section title="הרגלים ואישיות">
        <ul className="space-y-1 text-sm">
          {HABIT_QUESTIONS.map((q) => (
            <li key={q.key}>
              <b className="font-medium">{q.topic}:</b> {q.levels[me.habits[q.key] - 1]}
            </li>
          ))}
          <li>
            <b className="font-medium">{SOCIAL_QUESTION.topic}:</b> {SOCIAL_QUESTION.levels[me.personality.socialBattery - 1]}
          </li>
          <li>
            <b className="font-medium">סופ״ש:</b> {WEEKENDS.find((w) => w.id === me.personality.weekend)?.label}
          </li>
          <li>
            <b className="font-medium">תחביבים:</b> {me.personality.hobbies.map((h) => labelOf(HOBBIES, h)).join(', ')}
          </li>
        </ul>
      </Section>

      <button type="button" onClick={() => navigate('/onboarding')} className="w-full rounded-2xl bg-brand-500 py-3 font-bold text-white">
        עריכת פרופיל ושאלון
      </button>

      <Section title="מנוי">
        <div className="flex items-center justify-between text-sm">
          <span>{premium ? '⭐ Premium פעיל (הדמיה)' : 'חינמי · 10 החלקות ביום'}</span>
          <button type="button" onClick={() => setPremium(!premium)} className="font-bold text-brand-600">
            {premium ? 'חזרה לחינמי' : 'שדרוג (הדמיה)'}
          </button>
        </div>
      </Section>

      <button
        type="button"
        onClick={() => {
          if (confirm('לאפס את כל נתוני הדמו (פרופיל, החלקות, התאמות והודעות)?')) {
            reset();
            navigate('/onboarding');
          }
        }}
        className="w-full py-2 text-sm text-slate-600 underline"
      >
        איפוס נתוני הדמו
      </button>

      {cloudConfigured && (
        <div className="text-center text-sm">
          <p className="mb-1 text-slate-700">מחובר/ת כ-<bdi dir="ltr">{email}</bdi></p>
          <button
            type="button"
            onClick={() => {
              void signOut().then(() => navigate('/login'));
            }}
            className="w-full rounded-2xl border border-slate-300 bg-white py-3 font-bold text-slate-800"
          >
            התנתקות
          </button>
        </div>
      )}

      <p className="text-center text-sm">
        <Link to="/accessibility" className="font-medium text-brand-700 underline">
          הצהרת נגישות
        </Link>
      </p>
    </div>
  );
}
