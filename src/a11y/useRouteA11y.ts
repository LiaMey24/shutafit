import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';

const TITLES: Record<string, string> = {
  onboarding: 'יצירת פרופיל',
  discover: 'גילוי שותפים',
  profile: 'פרופיל מועמד',
  matches: 'ההתאמות שלי',
  chat: 'צ׳אט',
  me: 'הפרופיל שלי',
  accessibility: 'הצהרת נגישות',
};

/** On navigation: updates the page title and moves focus to the new screen's content. */
export function useRouteA11y() {
  const { pathname } = useLocation();
  const previous = useRef(pathname);

  useEffect(() => {
    const title = TITLES[pathname.split('/')[1]];
    document.title = title ? `${title} | Shutafit` : 'Shutafit';
    if (previous.current === pathname) return;
    previous.current = pathname;
    window.scrollTo(0, 0);
    document.getElementById('main')?.focus({ preventScroll: true });
  }, [pathname]);
}
