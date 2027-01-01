import { useTheme } from '../store/useTheme';
import { useT } from '../i18n';
import { MoonIcon, SunIcon } from './icons';

/**
 * Circular theme button at the top of EVERY screen, between the accessibility and the language buttons.
 * It shows the CURRENT appearance (sun = light, moon = dark), one tap toggles it, and it uses the same saved `useTheme`
 * setting as the Appearance control in My Profile > Settings, so the two always agree and survive a reload.
 * Pinned at the end side (top-left in Hebrew, top-right in English); Home is at the start side.
 * Screen headers keep 160px at the end clear so no title runs under the three buttons. */
export default function ThemeToggle() {
  const theme = useTheme((s) => s.theme);
  const toggle = useTheme((s) => s.toggle);
  const dark = theme === 'dark';
  const { t } = useT();
  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-[45] mx-auto max-w-[430px]">
      <button
        type="button"
        aria-label={dark ? t('theme.toLight') : t('theme.toDark')}
        title={dark ? t('theme.light') : t('theme.dark')}
        onClick={toggle}
        className="pointer-events-auto absolute top-[12px] end-[68px] flex h-[40px] w-[40px] items-center justify-center rounded-full bg-white text-brand-600 shadow-lg ring-1 ring-slate-200 transition hover:scale-105"
      >
        {dark ? <MoonIcon /> : <SunIcon />}
      </button>
    </div>
  );
}
