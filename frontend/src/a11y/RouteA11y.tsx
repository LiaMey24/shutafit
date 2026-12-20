import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { getProfile, useApp } from '../store/useApp';
import { focusMain } from './useDialog';

function titleFor(path: string, hasProfile: boolean): string | null {
  const [, section, id] = path.split('/');
  const name = id ? getProfile(id)?.name : undefined;
  switch (section) {
    case 'onboarding':
      return hasProfile ? 'עריכת פרופיל ושאלון' : 'הרשמה ושאלון';
    case 'login':
      return 'התחברות והרשמה';
    case 'discover':
      return 'גילוי שותפים';
    case 'profile':
      return name ? `הפרופיל של ${name}` : 'פרופיל';
    case 'matches':
      return 'ההתאמות שלי';
    case 'chat':
      return name ? `צ׳אט עם ${name}` : 'צ׳אט';
    case 'groups':
      return id ? 'קבוצה' : 'הקבוצות שלי';
    case 'me':
      return 'הפרופיל שלי';
    case 'accessibility':
      return 'הצהרת נגישות';
    default:
      return null;
  }
}

/** Moves focus to the main heading and sets document.title on every route change. */
export function useRouteA11y() {
  const { pathname } = useLocation();
  const hasProfile = useApp((s) => !!s.me);
  const first = useRef(true);

  useEffect(() => {
    const title = titleFor(pathname, hasProfile);
    document.title = title ? `${title} | Shutafit` : 'Shutafit';
  }, [pathname, hasProfile]);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const h1 = document.querySelector<HTMLElement>('#main h1');
    if (h1) {
      if (!h1.hasAttribute('tabindex')) h1.setAttribute('tabindex', '-1');
      h1.focus();
    } else focusMain();
  }, [pathname]);
}

/** "Skip to main content". A button, because the URL hash belongs to HashRouter. */
export function SkipLink() {
  return (
    <button
      type="button"
      onClick={focusMain}
      className="sr-only z-[80] rounded-xl bg-brand-700 px-4 py-2 font-bold text-white focus:not-sr-only focus:fixed focus:start-3 focus:top-3"
    >
      דילוג לתוכן הראשי
    </button>
  );
}
