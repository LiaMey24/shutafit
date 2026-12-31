import { useEffect, useRef, useState } from 'react';
import { useDialog } from '../a11y/useDialog';
import { useAuth } from '../auth/useAuth';
import { REPORT_NOTE_MAX, REPORT_REASONS, type ReportReason } from '../data/reports';
import { useT } from '../i18n';
import { api } from '../lib/api';
import { cloudConfigured } from '../lib/neon';

/**
 * "Report" on another person's profile. Only for a signed-in account: the offline demo has no server to tell.
 * Demo profiles can be reported like anyone else. The app cannot read reports back (018_reports.sql).
 */
export default function ReportUser({ id, name }: { id: string; name: string }) {
  const { t } = useT();
  const myId = useAuth((s) => s.user?.id);
  const [open, setOpen] = useState(false);
  if (!cloudConfigured || !myId || myId === id) return null;
  // One element around both: a parent's spacing classes must not push the full-screen dialog down.
  return (
    <div>
      <button type="button" onClick={() => setOpen(true)} className="min-h-[44px] w-full py-2 text-sm font-medium text-slate-600 underline">
        {t('report.button')}
      </button>
      {open && <ReportDialog id={id} name={name} onClose={() => setOpen(false)} />}
    </div>
  );
}

function ReportDialog({ id, name, onClose }: { id: string; name: string; onClose: () => void }) {
  const { t } = useT();
  const ref = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const [step, setStep] = useState<'form' | 'confirm' | 'sent'>('form');
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  useDialog(ref, onClose);
  // Each step replaces the buttons, so focus moves to its heading.
  useEffect(() => heading.current?.focus(), [step]);

  async function send() {
    if (busy) return;
    setBusy(true);
    setFailed(false);
    try {
      await api('POST', '/reports', { reportedId: id, reason, note });
      setStep('sent');
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  // Isolation marks keep a Latin name from reordering inside a Hebrew sentence, and the reverse.
  const who = `\u2068${name}\u2069`;
  const title = step === 'form' ? t('report.title', { name: who }) : step === 'confirm' ? t('report.confirmTitle') : t('report.sentTitle');
  const secondary = 'min-h-[44px] flex-1 rounded-xl bg-slate-100 px-3 py-2 font-semibold';
  const primary = 'min-h-[44px] flex-1 rounded-xl bg-brand-500 px-3 py-2 font-semibold text-white';

  return (
    <div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="report-title" className="fixed inset-0 z-[65] flex items-center justify-center bg-black/40 p-4">
      <div className="max-h-full w-full max-w-sm space-y-3 overflow-y-auto break-words rounded-3xl bg-white p-5 text-sm shadow-xl">
        <h2 id="report-title" ref={heading} tabIndex={-1} aria-describedby={step === 'form' ? undefined : 'report-body'} className="text-base font-bold">{title}</h2>
        <p role="status" className="sr-only">{busy ? t('report.sending') : ''}</p>

        {step === 'form' && (
          <>
            <fieldset className="space-y-1">
              <legend className="font-medium">{t('report.reason')}</legend>
              {REPORT_REASONS.map((r) => (
                <label key={r} className="flex min-h-[44px] items-center gap-2">
                  <input type="radio" name="report-reason" className="h-4 w-4 shrink-0 accent-brand-500 dark:accent-brand-400" checked={reason === r} onChange={() => setReason(r)} />
                  <span className="min-w-0">{t(`report.reason_${r}`)}</span>
                </label>
              ))}
            </fieldset>
            <label className="block space-y-1">
              <span className="font-medium">{t('report.note')}</span>
              <textarea dir="auto" rows={3} maxLength={REPORT_NOTE_MAX} value={note} onChange={(e) => setNote(e.target.value)} aria-describedby="report-count" className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2" />
            </label>
            <p id="report-count" className="text-xs text-slate-600">{t('report.count', { used: note.length, max: REPORT_NOTE_MAX })}</p>
            {!reason && <p id="report-hint" className="text-xs text-slate-600">{t('report.chooseReason')}</p>}
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={onClose} className={secondary}>{t('report.cancel')}</button>
              <button type="button" disabled={!reason} aria-describedby={reason ? undefined : 'report-hint'} onClick={() => setStep('confirm')} className={`${primary} disabled:opacity-50`}>
                {t('report.continue')}
              </button>
            </div>
          </>
        )}

        {step === 'confirm' && reason && (
          <>
            <p id="report-body">{t('report.confirmBody', { name: who })}</p>
            <p className="font-medium">{t(`report.reason_${reason}`)}</p>
            {note.trim() && <p className="whitespace-pre-wrap text-slate-700" dir="auto">{note.trim()}</p>}
            {failed && <p role="alert" className="font-medium text-coral-700">{t('report.error')}</p>}
            <div className="flex flex-wrap gap-2">
              <button type="button" aria-disabled={busy} onClick={() => { if (busy) return; setFailed(false); setStep('form'); }} className={`${secondary} aria-disabled:opacity-50`}>{t('report.back')}</button>
              <button type="button" aria-disabled={busy} onClick={send} className={`${primary} aria-disabled:opacity-50`}>
                {busy ? t('report.sending') : t('report.send')}
              </button>
            </div>
          </>
        )}

        {step === 'sent' && (
          <>
            <p id="report-body">{t('report.sentBody')}</p>
            <div className="flex">
              <button type="button" onClick={onClose} className={primary}>{t('report.close')}</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
