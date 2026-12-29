import { useRef } from 'react';
import { useDialog } from '../a11y/useDialog';
import { useT } from '../i18n';

/** Confirmation dialog for cancelling a match (used from a match's profile and from the chat menu). */
export default function ConfirmUnmatch({ name, onCancel, onConfirm }: { name: string; onCancel: () => void; onConfirm: () => void }) {
  const { t } = useT();
  const ref = useRef<HTMLDivElement>(null);
  useDialog(ref, onCancel);
  return (
    <div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-label={t('matches.confirmLabel')} className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-6">
      <div className="w-full max-w-xs rounded-3xl bg-white p-5 text-center shadow-xl">
        <p className="font-bold">{t('matches.confirmTitle', { name })}</p>
        <p className="mt-1 text-sm text-slate-600">{t('matches.confirmBody')}</p>
        <div className="mt-4 flex gap-2">
          <button type="button" onClick={onCancel} className="min-h-[44px] flex-1 rounded-xl bg-slate-100 py-2 font-semibold">
            {t('matches.confirmBack')}
          </button>
          <button type="button" onClick={onConfirm} className="min-h-[44px] flex-1 rounded-xl bg-coral-700 py-2 font-semibold text-white">
            {t('matches.unmatch')}
          </button>
        </div>
      </div>
    </div>
  );
}
