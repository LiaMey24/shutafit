import { Link, useNavigate } from 'react-router-dom';
import { Avatar, Section } from '../components/ui';
import { AREAS, HABIT_QUESTIONS, HOBBIES, SOCIAL_QUESTION, WEEKENDS, labelOf } from '../data/questions';
import { useApp } from '../store/useApp';
import { cloudConfigured } from '../lib/neon';
import { useAuth } from '../auth/useAuth';
import { LanguageSwitch } from '../components/design';
import { useT } from '../i18n';
import { useTheme } from '../store/useTheme';

export default function MyProfile() {
  const navigate = useNavigate();
  const { t, locale } = useT();
  const theme = useTheme((s) => s.theme);
  const toggleTheme = useTheme((s) => s.toggle);
  const me = useApp((s) => s.me)!;
  const swiped = useApp((s) => Object.keys(s.swipes).length);
  const matchCount = useApp((s) => s.matches.length);
  const premium = useApp((s) => s.premium);
  const setPremium = useApp((s) => s.setPremium);
  const reset = useApp((s) => s.reset);
  const email = useAuth((s) => s.user?.email);
  const signOut = useAuth((s) => s.signOut);
  const f = me.filters;

  const dealBreakers = [
    !f.okWithSmoker && t('profile.noSmokers'),
    !f.okWithPet && t('profile.noPets'),
    f.kosherIsDealBreaker && t('profile.kosherKitchen'),
    f.shabbatIsDealBreaker && t('profile.shabbat'),
  ].filter(Boolean) as string[];

  return (
    <div className="space-y-4 px-4 pt-16 pb-6">
      <div className="flex items-center gap-4">
        <Avatar name={me.name} photo={me.photo} id="me" className="h-20 w-20 text-3xl" />
        <div>
          <h1 className="text-2xl font-extrabold">{me.name}, {me.age}</h1>
          <div className="text-slate-600">{me.occupation}</div>
          <div className="mt-1 text-xs text-slate-600">{t('profile.swipesAndMatches', { swipes: swiped, matches: matchCount })}</div>
        </div>
      </div>
      {me.bio && <p className="text-sm text-slate-700">{me.bio}</p>}

      <Section title={t('profile.dealBreakers')}>
        <div className="space-y-1 text-sm">
          <div><span aria-hidden="true">💰 </span>{t('profile.upTo')} ₪{f.maxBudget.toLocaleString(locale)} · <span aria-hidden="true">📍 </span>{f.areas.map((a) => labelOf(AREAS, a)).join(', ')}</div>
          <div>{dealBreakers.length ? `🚫 ${dealBreakers.join(' · ')}` : t('profile.noOtherDealBreakers')}</div>
        </div>
      </Section>

      <Section title={t('profile.habitsPersonality')}>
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
            <b className="font-medium">{t('profile.weekend')}:</b> {WEEKENDS.find((w) => w.id === me.personality.weekend)?.label}
          </li>
          <li>
            <b className="font-medium">{t('profile.hobbies')}:</b> {me.personality.hobbies.map((h) => labelOf(HOBBIES, h)).join(', ')}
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
            <button
              type="button"
              role="switch"
              aria-checked={theme === 'dark'}
              aria-labelledby="dark-mode-label"
              onClick={toggleTheme}
              className="flex min-h-[48px] min-w-[48px] items-center justify-center"
            >
              <span aria-hidden="true" className={`flex h-7 w-12 items-center rounded-full p-0.5 transition ${theme === 'dark' ? 'bg-brand-500' : 'bg-slate-300'}`}>
                <span className={`h-6 w-6 rounded-full bg-white shadow transition-transform ${theme === 'dark' ? 'ltr:translate-x-5 rtl:-translate-x-5' : ''}`} />
              </span>
            </button>
          </div>
        </div>
      </Section>

      <button type="button" onClick={() => navigate('/onboarding')} className="w-full rounded-2xl bg-brand-500 py-3 font-bold text-white">
        {t('profile.editProfile')}
      </button>

      <Section title={t('profile.subscription')}>
        <div className="flex items-center justify-between text-sm">
          <span>{premium ? t('profile.premiumActive') : t('profile.free', { n: 10 })}</span>
          <button type="button" onClick={() => setPremium(!premium)} className="font-bold text-brand-600">
            {premium ? t('profile.backToFree') : t('profile.upgrade')}
          </button>
        </div>
      </Section>

      <button
        type="button"
        onClick={() => {
          if (confirm(t('profile.resetConfirm'))) {
            reset();
            navigate('/onboarding');
          }
        }}
        className="w-full py-2 text-sm text-slate-600 underline"
      >
        {t('profile.resetDemo')}
      </button>

      {cloudConfigured && (
        <div className="text-center text-sm">
          <p className="mb-1 text-slate-700">{t('profile.signedInAs')}<bdi dir="ltr">{email}</bdi></p>
          <button
            type="button"
            onClick={() => {
              void signOut().then(() => navigate('/login'));
            }}
            className="w-full rounded-2xl border border-slate-300 bg-white py-3 font-bold text-slate-800"
          >
            {t('profile.signOut')}
          </button>
        </div>
      )}

      <p className="text-center text-sm">
        <Link to="/accessibility" className="font-medium text-brand-700 underline">
          {t('settings.accessibility')}
        </Link>
      </p>
    </div>
  );
}
