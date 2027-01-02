import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/useAuth';
import { useT } from '../i18n';

/**
 * Logged in, but the profile could not be loaded and this browser has none. Shown instead of the questionnaire,
 * which would start empty and be saved over the stored profile.
 */
export default function LoadFailed() {
  const { t } = useT();
  const navigate = useNavigate();
  const reload = useAuth((s) => s.reload);
  const signOut = useAuth((s) => s.signOut);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);
  return (
    <div className="flex min-h-dvh flex-col justify-center gap-4 px-6 pb-10 pt-20 text-center">
      <h1 ref={heading} tabIndex={-1} className="break-words text-2xl font-extrabold">{t('loadFailed.title')}</h1>
      <p className="break-words text-slate-700">{t('loadFailed.body')}</p>
      <button type="button" onClick={() => void reload()} className="min-h-[48px] w-full rounded-2xl bg-brand-700 py-3 font-bold text-white">
        {t('loadFailed.retry')}
      </button>
      <button type="button" onClick={() => void signOut(true).then(() => navigate('/welcome'))} className="min-h-[48px] w-full rounded-2xl border border-slate-300 bg-white font-bold text-slate-800">
        {t('loadFailed.signOut')}
      </button>
    </div>
  );
}
