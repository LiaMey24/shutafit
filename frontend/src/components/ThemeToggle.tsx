import { useTheme } from '../store/useTheme';
import { useT } from '../i18n';

/** Sun/moon button pinned to the end corner of the app column (top-left in Hebrew, top-right in English); switches between light and dark mode. */
export default function ThemeToggle() {
  const theme = useTheme((s) => s.theme);
  const toggle = useTheme((s) => s.toggle);
  const dark = theme === 'dark';
  const { t } = useT();
  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-[60] mx-auto max-w-[430px]">
      <button
        type="button"
        aria-label={dark ? t('theme.toLight') : t('theme.toDark')}
        title={dark ? t('theme.light') : t('theme.dark')}
        onClick={toggle}
        className="pointer-events-auto absolute top-3 end-3 flex h-10 w-10 items-center justify-center rounded-full bg-white text-xl shadow-lg ring-1 ring-slate-200 transition hover:scale-105"
      >
        {dark ? '☀️' : '🌙'}
      </button>
    </div>
  );
}
