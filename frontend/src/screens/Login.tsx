import { useState, type FormEvent } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { authErrorKey, useAuth } from '../auth/useAuth';
import { useT } from '../i18n';
import PrivacyLink from '../components/PrivacyLink';
import { EyeIcon, EyeOffIcon } from '../components/icons';

const input = 'w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 placeholder:text-slate-500 focus:border-brand-400';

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
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (status === 'in') return <Navigate to="/" replace />;

  const signup = mode === 'up';

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError('');
    if (signup && password.length < 8) {
      setError(t('login.errPasswordShort'));
      return;
    }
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
        <div>
          <label htmlFor="password" className="mb-1 block font-medium">{t('login.password')}</label>
          {/* LTR like the field, so the button sits after the text in both languages. */}
          <div dir="ltr" className="relative">
            <input
              id="password"
              type={showPassword ? 'text' : 'password'}
              className={`${input} pe-12 text-start`}
              autoCapitalize="none"
              spellCheck={false}
              autoComplete={signup ? 'new-password' : 'current-password'}
              minLength={signup ? 8 : undefined}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              aria-describedby={signup ? 'pw-hint' : undefined}
              required
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              aria-label={showPassword ? t('login.hidePassword') : t('login.showPassword')}
              aria-controls="password"
              className="absolute inset-y-0 end-0 flex w-12 items-center justify-center rounded-xl text-slate-600"
            >
              {showPassword ? <EyeOffIcon size={20} /> : <EyeIcon size={20} />}
            </button>
          </div>
          {signup && <p id="pw-hint" className="mt-1 text-sm text-slate-700">{t('login.passwordHint')}</p>}
        </div>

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
