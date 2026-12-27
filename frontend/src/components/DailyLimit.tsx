import { useNavigate } from 'react-router-dom';
import { forwardRef } from 'react';
import { useT } from '../i18n';
import { PrimaryButton } from './ui';
import { CrownIcon, MoonIcon } from './icons';

/**
 * Shown by Discover when the free daily swipes are used up (Stitch "Final UI" daily-limit screen).
 * Likes and skips both count (see `swipe()` in useApp). The reset note says "tomorrow", not
 * "midnight": the counter's day comes from the UTC date, so it renews at 02:00/03:00 Israel time.
 */
const DailyLimit = forwardRef<HTMLHeadingElement, { used: number; max: number; onTryPremium: () => void }>(function DailyLimit({ used, max, onTryPremium }, headingRef) {
  const { t } = useT();
  const navigate = useNavigate();
  return (
    <div className="flex h-full flex-col items-center justify-center overflow-y-auto rounded-3xl bg-white p-6 text-center shadow-xl ring-1 ring-slate-200">
      <div role="img" aria-label={`${t('limit.ring', { used, max })} ${t('limit.ringCaption')}`} className="flex h-36 w-36 shrink-0 flex-col items-center justify-center rounded-full border-[10px] border-brand-500 bg-brand-50">
        <span aria-hidden="true" dir="ltr" className="text-3xl font-extrabold text-brand-600">{t('limit.ring', { used, max })}</span>
        <span aria-hidden="true" className="text-xs text-slate-700">{t('limit.ringCaption')}</span>
      </div>
      <h2 ref={headingRef} tabIndex={-1} className="mt-5 text-2xl font-extrabold">{t('limit.title')}</h2>
      <p className="mt-2 text-sm text-slate-700">{t('limit.body', { max })}</p>
      <p className="mt-3 rounded-full border border-slate-200 bg-brand-50 px-4 py-2 text-sm font-medium">
        <span className="inline-flex items-center gap-2"><MoonIcon size={18} className="text-brand-600" />{t('limit.renews')}</span>
      </p>
      <PrimaryButton className="mt-5 w-full" onClick={() => navigate('/matches')}>
        {t('limit.toMatches')}
      </PrimaryButton>
      <button type="button" onClick={onTryPremium} className="mt-3 min-h-[48px] w-full rounded-xl border border-brand-200 bg-brand-100 font-bold text-brand-700">
        <span className="inline-flex items-center justify-center gap-2"><CrownIcon size={18} />{t('limit.tryPremium')}</span>
      </button>
      <p className="mt-3 text-xs text-slate-600">{t('limit.note')}</p>
    </div>
  );
});

export default DailyLimit;
