import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { requestReset } from '../auth/passwordReset';
import { useAuth } from '../auth/useAuth';
import { fieldClass } from '../components/PasswordField';
import { useT, type MessageKey } from '../i18n';
import { cloudConfigured } from '../lib/neon';

/** Step 1 of a password reset: ask for the email with the link. Public. */
export default function ForgotPassword() {
  const { t } = useT();
  const { state } = useLocation();
  const signedIn = useAuth((s) => s.status === 'in');
  const [email, setEmail] = useState<string>(state?.email ?? '');
  const [error, setError] = useState<MessageKey | null>(null);
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const sentText = useRef<HTMLParagraphElement>(null);

  // The form is gone: keep the focus, and read the answer out.
  useEffect(() => {
    if (sent) sentText.current?.focus();
  }, [sent]);

  if (!cloudConfigured) return <Navigate to="/" replace />;

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setError(null);
    if (!/@[^@\s]+\.[^@\s]+$/.test(email.trim())) {
      setError('reset.errEmail');
      return;
    }
    setBusy(true);
    const failed = await requestReset(email.trim());
    setBusy(false);
    if (failed) setError(failed);
    else setSent(true);
  }

  return (
    <div className="flex min-h-full flex-col justify-center px-6 pb-10 pt-16">
      <h1 className="break-words text-center text-3xl font-extrabold text-brand-700">{t('reset.forgotTitle')}</h1>
      {sent ? (
        <p ref={sentText} tabIndex={-1} className="mt-4 rounded-2xl bg-white p-4 text-center text-slate-800 shadow-sm">{t('reset.sent')}</p>
      ) : (
        <>
          <p className="mb-6 mt-1 text-center text-slate-700">{t('reset.forgotSub')}</p>
          <form onSubmit={submit} className="space-y-4">
            <div>
              <label htmlFor="email" className="mb-1 block font-medium">{t('login.email')}</label>
              <input id="email" type="email" dir="ltr" className={`${fieldClass} text-start`} autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
            </div>
            <div aria-live="assertive" role="alert" className="min-h-[1.5rem] text-sm font-medium text-coral-700">{error && t(error)}</div>
            <button type="submit" aria-disabled={busy} className="min-h-[48px] w-full rounded-2xl bg-brand-700 py-3 font-bold text-white aria-disabled:opacity-60">
              {busy ? t('login.busy') : t('reset.send')}
            </button>
          </form>
        </>
      )}
      <p className="mt-6 text-center">
        <Link to={signedIn ? '/' : '/login'} className="inline-block py-2 font-bold text-brand-700 underline">{signedIn ? t('reset.toApp') : t('reset.backToLogin')}</Link>
      </p>
    </div>
  );
}
