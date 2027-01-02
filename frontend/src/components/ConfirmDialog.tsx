import { useId, useRef } from 'react';
import { useDialog } from '../a11y/useDialog';

/**
 * In-page confirmation (native confirm() is blocked in some browsers, including the in-app preview, where it
 * silently answers "cancel"). Focus is trapped, Escape cancels, focus returns to the opener.
 */
export default function ConfirmDialog({
  title,
  body,
  confirmLabel,
  cancelLabel,
  danger = false,
  onCancel,
  onConfirm,
}: {
  title: string;
  body?: string;
  confirmLabel: string;
  cancelLabel: string;
  danger?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useDialog(ref, onCancel);
  const about = useId();
  return (
    <div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-label={title} aria-describedby={body ? about : undefined} className="fixed inset-0 z-[80] flex overflow-y-auto bg-black/40 p-[12px]">
      {/* Auto margins centre it and keep its top reachable when large text makes it taller than the screen. */}
      <div className="m-auto w-full max-w-xs rounded-3xl bg-white p-[16px] text-center shadow-xl">
        <p className="font-bold">{title}</p>
        {body && <p id={about} className="mt-1 text-sm text-slate-600">{body}</p>}
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" onClick={onCancel} className="min-h-[44px] min-w-0 flex-[1_1_7rem] rounded-xl bg-slate-100 py-2 font-semibold">
            {cancelLabel}
          </button>
          <button type="button" onClick={onConfirm} className={`min-h-[44px] min-w-0 flex-[1_1_7rem] rounded-xl py-2 font-semibold text-white ${danger ? 'bg-coral-700' : 'bg-brand-500'}`}>
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
