import { useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { focusMain } from '../a11y/useDialog';
import { useAuth } from '../auth/useAuth';
import { useT } from '../i18n';
import { dismissRefused, flush, useOutbox } from '../store/outbox';
import { SCREENS as THEME_SCREENS } from './ThemeToggle';

/**
 * Tells the user when changes did not reach the database (see store/outbox.ts). It is part of the page flow, under the
 * floating Home, accessibility and theme buttons, so it pushes the screen down instead of covering it, and stays at the
 * top while scrolling; sticky screen headers stick below it (--save-banner).
 */
export default function SaveStatus() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { t } = useT();
  const status = useOutbox((s) => s.status);
  const refused = useOutbox((s) => s.refused);
  const loginAgain = useAuth((s) => s.loginAgain);

  let shown: { text: string; button?: string; onClick?: () => void } | null = null;
  if (pathname === '/login') shown = null;
  else if (status === 'login-needed') {
    shown = {
      text: t('saveStatus.loginNeeded'),
      button: t('saveStatus.login'),
      onClick: () => {
        loginAgain();
        navigate('/login');
      },
    };
  } else if (status === 'profile-refused') {
    // On the questionnaire itself there is nowhere to send the user.
    const edit = pathname === '/onboarding' ? {} : { button: t('saveStatus.editProfile'), onClick: () => navigate('/onboarding') };
    shown = { text: t('saveStatus.profileRefused'), ...edit };
  } else if (status === 'retrying') {
    shown = { text: t('saveStatus.retrying'), button: t('saveStatus.retryNow'), onClick: () => void flush() };
  } else if (refused) {
    shown = {
      text: t('saveStatus.refused'),
      button: t('saveStatus.close'),
      onClick: () => {
        dismissRefused();
        focusMain();
      },
    };
  }

  const box = useRef<HTMLDivElement>(null);
  // Full-height screens (the chat) subtract the banner's height, so their bottom stays on screen.
  useEffect(() => {
    const el = box.current!;
    const root = document.documentElement.style;
    const measure = new ResizeObserver(() => root.setProperty('--save-banner', `${shown ? el.offsetHeight : 0}px`));
    measure.observe(el);
    return () => {
      measure.disconnect();
      root.removeProperty('--save-banner');
    };
  }, [!!shown]);

  // When the banner goes away while its button has focus, don't leave the keyboard on nothing.
  const hadFocus = useRef(false);
  const hasButton = !!shown?.button;
  useEffect(() => {
    if (hasButton || !hadFocus.current) return;
    hadFocus.current = false;
    if (document.activeElement === document.body) focusMain();
  }, [hasButton]);

  // It sits in the row of the floating buttons: Home at the start (not on every screen), accessibility at the end, and on
  // the main screens the theme button next to it. Fixed pixels, so large text doesn't widen the margins.
  const between = pathname === '/onboarding' ? 'ps-3 pe-[124px]' : THEME_SCREENS.includes(pathname) ? 'ps-[60px] pe-[124px]' : 'px-[60px]';

  return (
    <div ref={box} className={shown ? `sticky top-0 z-30 min-h-16 bg-slate-50 py-2 ${between}` : 'sr-only'}>
      <div className={shown ? 'rounded-xl border border-amber-300 bg-amber-50 p-2 text-center text-sm text-amber-900' : undefined}>
        {/* Always mounted, so a new text is announced; a retry does not change it. */}
        <p role="status">{shown?.text}</p>
        {shown?.button && (
          <button
            type="button"
            onClick={shown.onClick}
            onFocus={() => (hadFocus.current = true)}
            onBlur={(e) => e.relatedTarget && (hadFocus.current = false)}
            className="mt-1 min-h-[44px] rounded-full border border-amber-300 bg-white px-4 py-1 text-xs font-bold text-amber-800"
          >
            {shown.button}
          </button>
        )}
      </div>
    </div>
  );
}
