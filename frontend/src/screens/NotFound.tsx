import { Link } from 'react-router-dom';
import { useT } from '../i18n';

/** Any address that is not a route (App.tsx). "/" sends each person to the right start screen. */
export default function NotFound() {
  const { t } = useT();
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center px-6 pb-10 pt-16 text-center">
      <h1 className="text-2xl font-extrabold text-brand-700">{t('notFound.title')}</h1>
      <p className="mt-2 text-slate-700">{t('notFound.body')}</p>
      <Link to="/" className="mt-6 flex min-h-[48px] items-center rounded-2xl bg-brand-700 px-6 font-bold text-white">
        {t('notFound.home')}
      </Link>
    </div>
  );
}
