import { useEffect, useRef } from 'react';
import { useLocation, matchPath } from 'react-router-dom';
import { getProfile, useApp } from '../store/useApp';
import { focusMain } from './useDialog';
import { translate, useLang, useT, type Lang } from '../i18n';

/** The patterns of the routes in App.tsx (a new route goes here too); any other address is "page not found". */
const ROUTES = ['/', '/welcome', '/login', '/forgot-password', '/reset-password', '/onboarding', '/accessibility', '/privacy', '/discover', '/profile/:id', '/matches', '/chats', '/chat/:id', '/groups', '/groups/:id', '/groups/:id/chat', '/me', '/me/card'];

function titleFor(path: string, hasProfile: boolean, lang: Lang): string | null {
  const t = (key: Parameters<typeof translate>[1], p?: Record<string, string>) => translate(lang, key, p);
  if (!ROUTES.some((route) => matchPath(route, path))) return t('titles.notFound');
  const [, section, id] = path.split('/');
  const name = id ? getProfile(id)?.name : undefined;
  switch (section) {
    case '':
    case 'welcome':
      return t('titles.welcome');
    case 'onboarding':
      return hasProfile ? t('titles.onboardingEdit') : t('titles.onboardingNew');
    case 'login':
      return t('titles.login');
    case 'forgot-password':
      return t('titles.forgotPassword');
    case 'reset-password':
      return t('titles.resetPassword');
    case 'discover':
      return t('titles.discover');
    case 'profile':
      return name ? t('titles.profileOf', { name }) : t('titles.profile');
    case 'matches':
      return t('titles.matches');
    case 'chats':
      return t('titles.chats');
    case 'chat':
      return name ? t('titles.chatWith', { name }) : t('titles.chat');
    case 'groups':
      return path.endsWith('/chat') ? t('groups.chat') : id ? t('groups.detailTitle') : t('groups.title');
    case 'me':
      return id === 'card' ? t('titles.cardPreview') : t('titles.me');
    case 'privacy':
      return t('titles.privacy');
    case 'accessibility':
      return t('titles.accessibility');
    default:
      return null;
  }
}

/**
 * Focuses the screen's h1. While a screen's code is still downloading, focus waits on <main> and moves to the
 * heading when it appears, unless the person has moved it elsewhere meanwhile. Returns the cleanup of that wait.
 */
function focusHeading(): (() => void) | undefined {
  const main = document.getElementById('main');
  if (!main) return;
  // React keeps the previous screen hidden in the page while the next one loads: its heading is not the one.
  const loading = () => !!main.querySelector('[data-screen-loading]');
  const focus = () => {
    const h1 = main.querySelector<HTMLElement>('h1');
    if (!h1) return void focusMain();
    if (!h1.hasAttribute('tabindex')) h1.setAttribute('tabindex', '-1');
    h1.focus();
  };
  if (!loading()) return focus();
  focusMain();
  const observer = new MutationObserver(() => {
    const untouched = document.activeElement === main || document.activeElement === document.body;
    if (untouched && loading()) return;
    observer.disconnect();
    if (untouched) focus();
  });
  observer.observe(main, { childList: true, subtree: true });
  return () => observer.disconnect();
}

/** Moves focus to the main heading and sets document.title on every route change. */
export function useRouteA11y() {
  const { pathname } = useLocation();
  const hasProfile = useApp((s) => !!s.me);
  const lang = useLang((s) => s.lang);
  const first = useRef(true);

  useEffect(() => {
    const title = titleFor(pathname, hasProfile, lang);
    document.title = title ? `${title} | Shutafit` : 'Shutafit';
  }, [pathname, hasProfile, lang]);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    return focusHeading();
  }, [pathname]);
}

/** "Skip to main content". A button, because the URL hash belongs to HashRouter. */
export function SkipLink() {
  const { t } = useT();
  return (
    <button
      type="button"
      onClick={focusMain}
      className="sr-only z-[80] rounded-xl bg-brand-700 px-4 py-2 font-bold text-white focus:not-sr-only focus:fixed focus:start-3 focus:top-3"
    >
      {t('nav.skip')}
    </button>
  );
}
