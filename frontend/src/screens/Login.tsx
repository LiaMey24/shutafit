import { useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { authErrorKey, useAuth } from '../auth/useAuth';
import { useT } from '../i18n';
import PrivacyLink from '../components/PrivacyLink';
import PasswordField, { fieldClass as input } from '../components/PasswordField';
import { isValidPassword } from '../auth/passwordRules';
import { useConfirmPassword } from '../components/useConfirmPassword';

export default function Login() {
  const { t } = useT();
  const status = useAuth((s) => s.status);
  const signIn = useAuth((s) => s.signIn);
  const signUp = useAuth((s) => s.signUp);
  const { state } = useLocation();
  const [mode, setMode] = useState<'in' | 'up'>(state?.signup ? 'up' : 'in');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const again = useConfirmPassword(setPassword, password);

  if (status === 'in') return <Navigate to="/" replace />;

  const signup = mode === 'up';

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError('');
    if (signup && !isValidPassword(password)) {
      setError(t('login.errPasswordRules'));
      document.getElementById('password')?.focus();
      return;
    }
    if (signup && !again.check()) return;
    setBusy(true);
    try {
      if (signup) await signUp(name.trim() || email.split('@')[0], email.trim(), password);
      else await signIn(email.trim(), password);
    } catch (err) {
      setError(t(authErrorKey(err)));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-full flex-col justify-center px-6 pb-10 pt-16">
      <h1 className="text-center text-3xl font-extrabold text-brand-700">{signup ? t('login.signUpTitle') : t('login.signInTitle')}</h1>
      <p className="mb-6 mt-1 text-center text-slate-700">
        {signup ? t('login.signUpSub') : t('login.signInSub')}
      </p>

      <form onSubmit={submit} className="space-y-4" noValidate={false}>
        {signup && (
          <div>
            <label htmlFor="name" className="mb-1 block font-medium">{t('login.name')}</label>
            <input id="name" className={input} autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} required />
          </div>
        )}
        <div>
          <label htmlFor="email" className="mb-1 block font-medium">{t('login.email')}</label>
          <input id="email" type="email" dir="ltr" className={`${input} text-start`} autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </div>
        <PasswordField key={mode} label={t('login.password')} value={password} onChange={(v) => { setError(''); again.changePassword(v); }} isNew={signup} invalid={error === t('login.errPasswordRules')} />
        {signup && <PasswordField label={t('login.confirmPassword')} isNew {...again.field} />}
        {!signup && (
          <p>
            <Link to="/forgot-password" state={{ email: email.trim() }} className="inline-block py-1 text-sm font-medium text-brand-700 underline">{t('login.forgot')}</Link>
          </p>
        )}

        <div aria-live="assertive" role="alert" className="min-h-[1.5rem] text-sm font-medium text-coral-700">
          {error}
        </div>

        <button
          type="submit"
          disabled={busy || status === 'loading'}
          className="min-h-[48px] w-full rounded-2xl bg-brand-700 py-3 font-bold text-white disabled:opacity-60"
        >
          {busy ? t('login.busy') : signup ? t('login.signUpButton') : t('login.signInButton')}
        </button>
      </form>

      <p className="mt-6 text-center">
        {signup ? t('login.haveAccount') : t('login.noAccount')}{' '}
        <button
          type="button"
          onClick={() => {
            setMode(signup ? 'in' : 'up');
            setError('');
            again.reset();
          }}
          className="font-bold text-brand-700 underline"
        >
          {signup ? t('login.toSignIn') : t('login.toSignUp')}
        </button>
      </p>
      {signup && <PrivacyLink newTab />}
    </div>
  );
}
