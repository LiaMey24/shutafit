import { useLocation } from 'react-router-dom';
import { useTheme } from '../store/useTheme';
import { useT } from '../i18n';
import { MoonIcon, SunIcon } from './icons';

/**
 * Circular theme button at the top of the main screens (login, onboarding, Discover, Matches, Chats, My Profile, card preview).
 * It shows the CURRENT appearance (sun = light, moon = dark), one tap toggles it, and it uses the same saved `useTheme`
 * setting as the Appearance control in My Profile > Settings, so the two always agree and survive a reload.
 * Pinned beside the accessibility button at the end side (top-left in Hebrew, top-right in English); Home is at the start side.
 * Screen headers reserve `THEME_CLEARANCE` (`pe-28`) so no title runs under it. */
export const THEME_SCREENS = ['/login', '/onboarding', '/discover', '/matches', '/chats', '/me', '/me/card'];

export default function ThemeToggle() {
  const theme = useTheme((s) => s.theme);
  const toggle = useTheme((s) => s.toggle);
  const dark = theme === 'dark';
  const { t } = useT();
  const { pathname } = useLocation();
  if (!THEME_SCREENS.includes(pathname)) return null;
  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-[60] mx-auto max-w-[430px]">
      <button
        type="button"
        aria-label={dark ? t('theme.toLight') : t('theme.toDark')}
        title={dark ? t('theme.light') : t('theme.dark')}
        onClick={toggle}
        className="pointer-events-auto absolute top-3 end-[4.25rem] flex h-10 w-10 items-center justify-center rounded-full bg-white text-brand-600 shadow-lg ring-1 ring-slate-200 transition hover:scale-105"
      >
        {dark ? <MoonIcon /> : <SunIcon />}
      </button>
    </div>
  );
}
