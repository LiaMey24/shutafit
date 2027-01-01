import { useId, useRef } from 'react';
import { useDialog } from '../a11y/useDialog';
import { useT } from '../i18n';

/** Confirmation dialog for cancelling a match (used from a match's profile and from the chat menu). */
export default function ConfirmUnmatch({ name, onCancel, onConfirm }: { name: string; onCancel: () => void; onConfirm: () => void }) {
  const { t } = useT();
  const ref = useRef<HTMLDivElement>(null);
  useDialog(ref, onCancel);
  const about = useId();
  return (
    <div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-label={t('matches.confirmLabel')} aria-describedby={about} className="fixed inset-0 z-[80] flex overflow-y-auto bg-black/40 p-[12px]">
      {/* Auto margins centre it and keep its top reachable when large text makes it taller than the screen. */}
      <div className="m-auto w-full max-w-xs rounded-3xl bg-white p-[16px] text-center shadow-xl">
        <div id={about}>
        <p className="font-bold">{t('matches.confirmTitle', { name })}</p>
        <p className="mt-1 text-sm text-slate-600">{t('matches.confirmBody')}</p>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" onClick={onCancel} className="min-h-[44px] min-w-0 flex-[1_1_7rem] rounded-xl bg-slate-100 py-2 font-semibold">
            {t('matches.confirmBack')}
          </button>
          <button type="button" onClick={onConfirm} className="min-h-[44px] min-w-0 flex-[1_1_7rem] rounded-xl bg-coral-700 py-2 font-semibold text-white">
            {t('matches.unmatch')}
          </button>
        </div>
      </div>
    </div>
  );
}
