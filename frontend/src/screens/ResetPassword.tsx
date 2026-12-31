import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { isValidPassword } from '../auth/passwordRules';
import { setNewPassword } from '../auth/passwordReset';
import { clearResetToken, resetToken } from '../auth/resetLink';
import { useAuth } from '../auth/useAuth';
import PasswordField from '../components/PasswordField';
import { useConfirmPassword } from '../components/useConfirmPassword';
import { useT, type MessageKey } from '../i18n';
import { cloudConfigured } from '../lib/neon';

/** Step 2 of a password reset: choose the new password, opened from the emailed link. Public. */
export default function ResetPassword() {
  const { t } = useT();
  const signedIn = useAuth((s) => s.status === 'in');
  const [token] = useState(resetToken);
  const [view, setView] = useState<'form' | 'badLink' | 'done'>(token ? 'form' : 'badLink');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<MessageKey | null>(null);
  const [busy, setBusy] = useState(false);
  const again = useConfirmPassword(setPassword, password);
  const message = useRef<HTMLParagraphElement>(null);
  const submitted = useRef(false);

  // The form is gone: keep the focus, and read the answer out. Not on arrival.
  useEffect(() => {
    if (submitted.current && view !== 'form') message.current?.focus();
  }, [view]);

  if (!cloudConfigured) return <Navigate to="/" replace />;

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setError(null);
    if (!isValidPassword(password)) {
      setError('login.errPasswordRules');
      document.getElementById('password')?.focus();
      return;
    }
    if (!again.check()) return;
    setBusy(true);
    const result = await setNewPassword(token!, password);
    setBusy(false);
    submitted.current = true;
    if (result.ok || result.badLink) {
      clearResetToken();
      setView(result.ok ? 'done' : 'badLink');
    } else setError(result.error);
  }

  const action = 'flex min-h-[48px] w-full items-center justify-center rounded-2xl bg-brand-700 py-3 text-center font-bold text-white';

  return (
    <div className="flex min-h-full flex-col justify-center px-6 pb-10 pt-16">
      <h1 className="break-words text-center text-3xl font-extrabold text-brand-700">{t('reset.newTitle')}</h1>
      {view === 'form' ? (
        <form onSubmit={submit} className="mt-6 space-y-4">
          <PasswordField label={t('reset.newPassword')} value={password} onChange={(v) => { setError(null); again.changePassword(v); }} isNew invalid={error === 'login.errPasswordRules'} />
          <PasswordField label={t('login.confirmPassword')} isNew {...again.field} />
          <div aria-live="assertive" role="alert" className="min-h-[1.5rem] text-sm font-medium text-coral-700">{error && t(error)}</div>
          <button type="submit" aria-disabled={busy} className="min-h-[48px] w-full rounded-2xl bg-brand-700 py-3 font-bold text-white aria-disabled:opacity-60">
            {busy ? t('login.busy') : t('reset.save')}
          </button>
        </form>
      ) : (
        <>
          <p ref={message} tabIndex={-1} className="my-4 rounded-2xl bg-white p-4 text-center text-slate-800 shadow-sm">
            {view === 'done' ? t('reset.done') : t('reset.badLinkBody')}
          </p>
          {view === 'done' ? (
            <Link to={signedIn ? '/' : '/login'} className={action}>{signedIn ? t('reset.toApp') : t('login.signInButton')}</Link>
          ) : (
            <>
              <Link to="/forgot-password" className={action}>{t('reset.askAgain')}</Link>
              <p className="mt-4 text-center">
                <Link to={signedIn ? '/' : '/login'} className="inline-block py-2 font-bold text-brand-700 underline">{signedIn ? t('reset.toApp') : t('reset.backToLogin')}</Link>
              </p>
            </>
          )}
        </>
      )}
    </div>
  );
}
