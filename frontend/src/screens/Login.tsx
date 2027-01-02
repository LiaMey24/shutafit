import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { authErrorKey, useAuth } from '../auth/useAuth';
import { useT, type MessageKey } from '../i18n';
import PrivacyLink from '../components/PrivacyLink';
import PasswordField, { fieldClass as input } from '../components/PasswordField';
import { isValidPassword } from '../auth/passwordRules';
import { useConfirmPassword } from '../components/useConfirmPassword';
import VerifyEmail from '../components/VerifyEmail';
import { sendCode } from '../auth/emailVerification';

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
  /** Set while the email address waits for its code. */
  const [pending, setPending] = useState<{ email: string; isNew: boolean; sendFailed: MessageKey | null } | null>(null);
  /** What to say on the form after the code was accepted but did not sign the person in. */
  const [notice, setNotice] = useState<'signInAgain' | 'otherPassword' | null>(null);
  const noticeText = useRef<HTMLParagraphElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const leftCodeStep = useRef(false);

  useEffect(() => {
    if (notice) noticeText.current?.focus();
  }, [notice]);

  // The button that was pressed on the code step is gone: keep the focus, and say that the form is back.
  useEffect(() => {
    if (pending || !leftCodeStep.current) return;
    leftCodeStep.current = false;
    heading.current?.focus();
  }, [pending]);

  // "failed" too: "/" offers to load again.
  if (status === 'in' || status === 'failed') return <Navigate to="/" replace />;

  const signup = mode === 'up';

  function changeMode(next: 'in' | 'up') {
    setMode(next);
    setError('');
    setNotice(null);
    again.reset();
  }

  if (pending) {
    return (
      <VerifyEmail
        {...pending}
        password={password}
        onBack={() => {
          leftCodeStep.current = true;
          setPending(null);
        }}
        onSignIn={() => {
          leftCodeStep.current = true;
          setPending(null);
          changeMode('in');
        }}
        onDone={(result) => {
          // "in" leaves this screen by itself.
          if (result === 'in') return;
          setPending(null);
          changeMode('in');
          setPassword('');
          setNotice(result);
        }}
      />
    );
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setNotice(null);
    if (signup && !isValidPassword(password)) {
      setError(t('login.errPasswordRules'));
      document.getElementById('password')?.focus();
      return;
    }
    if (signup && !again.check()) return;
    setBusy(true);
    try {
      const address = email.trim();
      if (signup) {
        const entry = await signUp(name.trim() || email.split('@')[0], address, password);
        if (entry === 'verify') setPending({ email: address, isNew: true, sendFailed: null });
      } else if ((await signIn(address, password)) === 'verify') {
        // The service sends a code by itself at sign-up only.
        setPending({ email: address, isNew: false, sendFailed: await sendCode(address) });
      }
    } catch (err) {
      setError(t(authErrorKey(err)));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-full flex-col justify-center px-6 pb-10 pt-16">
      <h1 ref={heading} tabIndex={-1} className="text-center text-3xl font-extrabold text-brand-700">{signup ? t('login.signUpTitle') : t('login.signInTitle')}</h1>
      <p className="mb-6 mt-1 text-center text-slate-700">
        {signup ? t('login.signUpSub') : t('login.signInSub')}
      </p>

      {notice && (
        <div className="mb-4 rounded-2xl bg-white p-4 text-center text-slate-800 shadow-sm">
          <p ref={noticeText} tabIndex={-1}>{t(notice === 'otherPassword' ? 'verify.otherPassword' : 'verify.done')}</p>
          {notice === 'otherPassword' && (
            <Link to="/forgot-password" state={{ email: email.trim() }} className="inline-block py-2 font-bold text-brand-700 underline">{t('verify.reset')}</Link>
          )}
        </div>
      )}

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
          onClick={() => changeMode(signup ? 'in' : 'up')}
          className="font-bold text-brand-700 underline"
        >
          {signup ? t('login.toSignIn') : t('login.toSignUp')}
        </button>
      </p>
      {signup && <PrivacyLink newTab />}
    </div>
  );
}
