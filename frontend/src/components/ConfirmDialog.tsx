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
  const bodyId = useId();
  return (
    <div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-label={title} aria-describedby={body ? bodyId : undefined} className="fixed inset-0 z-[80] flex items-center justify-center bg-black/40 p-6">
      <div className="w-full max-w-xs rounded-3xl bg-white p-5 text-center shadow-xl">
        <p className="font-bold">{title}</p>
        {body && <p id={bodyId} className="mt-1 text-sm text-slate-600">{body}</p>}
        <div className="mt-4 flex gap-2">
          <button type="button" onClick={onCancel} className="min-h-[44px] flex-1 rounded-xl bg-slate-100 py-2 font-semibold">
            {cancelLabel}
          </button>
          <button type="button" onClick={onConfirm} className={`min-h-[44px] flex-1 rounded-xl py-2 font-semibold text-white ${danger ? 'bg-coral-700' : 'bg-brand-500'}`}>
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
