import { useLocation, useNavigate } from 'react-router-dom';
import { useT } from '../i18n';
import { HouseIcon } from './icons';

/** Always-visible shortcut to the homepage (Discover), pinned to the start corner of the app column (top-right in Hebrew, top-left in English). */
export default function HomeButton() {
  const navigate = useNavigate();
  const { t } = useT();
  const { pathname } = useLocation();
  if (['/', '/welcome', '/onboarding', '/login', '/forgot-password', '/reset-password'].includes(pathname)) return null;
  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-[60] mx-auto max-w-[430px]">
      <button
        type="button"
        aria-label={t('nav.home')}
        onClick={() => navigate('/discover')}
        className="pointer-events-auto absolute top-[12px] start-[12px] flex h-[40px] w-[40px] items-center justify-center rounded-full bg-white text-brand-600 shadow-lg ring-1 ring-slate-200 transition hover:scale-105"
      >
        <HouseIcon />
      </button>
    </div>
  );
}
