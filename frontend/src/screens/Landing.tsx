import { motion } from 'framer-motion';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/useAuth';
import { HeartMark } from '../components/brand/Logo';
import { ArrowIcon, CheckIcon, GlobeIcon, SparklesIcon } from '../components/icons';
import LivingRoom from '../components/LivingRoom';
import { useLang, useT } from '../i18n';
import { cloudConfigured } from '../lib/neon';
import { useApp } from '../store/useApp';

/*
 * The landing page is always light. Colours are written as literal values on purpose, so the dark-mode
 * remapping in index.css does not apply here.
 */

const primary = 'flex min-h-[54px] w-full items-center justify-center gap-2 rounded-full border border-[#6b3fa0] bg-[#6b3fa0] text-base font-bold text-[#ffffff] shadow-[0_12px_24px_-10px_rgba(107,63,160,0.7)] transition hover:bg-[#522587] active:scale-[0.98]';
const secondary = 'flex min-h-[50px] w-full items-center justify-center rounded-full border border-[#d8ccf0] bg-[#ffffff] text-base font-bold text-[#522587] transition hover:bg-[#f8f1ff] active:scale-[0.98]';

export default function Landing() {
  const { t, lang } = useT();
  const navigate = useNavigate();
  const setLang = useLang((s) => s.setLang);
  const hasProfile = useApp((s) => !!s.me);
  const loadDemoProfile = useApp((s) => s.loadDemoProfile);
  const loggedOut = useAuth((s) => s.status === 'out');
  const [noLogin, setNoLogin] = useState(false);
  // "Get started" is for new people: without an account it opens the sign-up form, not the sign-in one.
  const needsAccount = useAuth((s) => cloudConfigured && s.status !== 'in');

  return (
    <div className="flex min-h-dvh flex-col bg-[#fcfaff] px-6 pb-5 pt-5 text-[#24143d]">
      {/* The end corner is left free for the floating accessibility button. */}
      <header className="flex flex-wrap items-center gap-2.5 pe-14">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#6b3fa0]">
          <HeartMark className="h-7 w-7" color="#ffffff" />
        </span>
        <span dir="ltr" className="text-xl font-extrabold text-[#24143d]">Shutafit</span>
        <span className="ms-auto flex items-center gap-1 rounded-full bg-[#d5f5e8] px-3 py-1 text-xs font-bold text-[#13594a]">
          <SparklesIcon size={13} />
          {t('landing.badge')}
        </span>
      </header>

      <div className="flex min-w-0 flex-1 flex-col justify-center py-4">
        <motion.figure initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} className="rounded-[1.75rem] border border-[#e7dff5] bg-[#ffffff] p-2">
          <div className="relative">
            <LivingRoom label={t('landing.illustration')} className="w-full rounded-[1.35rem]" />
            <figcaption className="absolute -bottom-1 end-2 flex items-center gap-1.5 rounded-full bg-[#ffffff] px-3 py-1.5 text-xs font-bold text-[#13594a] shadow-lg">
              <span className="flex h-4 w-4 items-center justify-center rounded-full bg-[#13594a] text-[#ffffff]">
                <CheckIcon size={11} strokeWidth={3} />
              </span>
              {t('landing.matchBadge')}
            </figcaption>
          </div>
        </motion.figure>

        <h1 className="mx-auto mt-6 w-full max-w-[300px] break-words text-balance text-center text-[1.75rem] font-extrabold leading-tight">{t('landing.title')}</h1>
        <p className="mx-auto mt-2.5 max-w-[330px] break-words text-center text-sm leading-relaxed text-[#5b4d73]">{t('landing.lead')}</p>
      </div>

      <div className="space-y-2.5">
        <Link to={needsAccount ? '/login' : hasProfile ? '/discover' : '/onboarding'} state={needsAccount ? { signup: true } : undefined} className={primary}>
          {t('landing.start')}
          <ArrowIcon width={18} height={18} className="rtl:-scale-x-100" />
        </Link>
        {cloudConfigured ? (
          loggedOut && <Link to="/login" className={secondary}>{t('landing.signIn')}</Link>
        ) : (
          <>
            {/* The offline demo has no accounts, so /login would bounce straight back here: explain instead. */}
            <button type="button" onClick={() => setNoLogin(true)} className={secondary}>
              {t('landing.signIn')}
            </button>
            <p role="status" className="text-center text-xs text-[#5b4d73] empty:hidden">{noLogin ? t('landing.noLogin') : ''}</p>
            {!hasProfile && (
              <button
                type="button"
                onClick={() => {
                  loadDemoProfile();
                  navigate('/discover');
                }}
                className="block min-h-[44px] w-full text-sm font-bold text-[#522587] underline"
              >
                {t('onboarding.useDemo')}
              </button>
            )}
          </>
        )}
      </div>

      <footer className="mt-3 flex flex-wrap items-center justify-center gap-x-4 text-xs text-[#5b4d73]">
        <button type="button" lang={lang === 'he' ? 'en' : 'he'} onClick={() => setLang(lang === 'he' ? 'en' : 'he')} className="flex min-h-[44px] items-center gap-1">
          <GlobeIcon width={14} height={14} aria-hidden="true" />
          {lang === 'he' ? 'English' : 'עברית'}
        </button>
        <Link to="/accessibility" className="flex min-h-[44px] items-center underline">{t('settings.accessibility')}</Link>
      </footer>
    </div>
  );
}
