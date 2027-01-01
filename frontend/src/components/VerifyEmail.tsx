import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { confirmCode, sendCode } from '../auth/emailVerification';
import { useAuth } from '../auth/useAuth';
import { useT, type MessageKey } from '../i18n';
import { fieldClass } from './PasswordField';

/** How long before another code can be asked for, so that taps don't use up the shared sender's limit. */
const RESEND_SECONDS = 60;

interface Props {
  email: string;
  /** Signing up: the address may already have an account, and then no code was sent to it. */
  isNew: boolean;
  /** Why the code could not be sent just now, or null when it was sent. */
  sendFailed: MessageKey | null;
  /** The password typed on the form, used to sign in once the code is accepted. Kept in memory only. */
  password: string;
  onBack: () => void;
  onSignIn: () => void;
  onDone: (result: 'in' | 'signInAgain' | 'otherPassword') => void;
}

const link = 'inline-block py-2 font-bold text-brand-700 underline';

/** The step of the login screen that asks for the code from the verification email. */
export default function VerifyEmail({ email, isNew, sendFailed, password, onBack, onSignIn, onDone }: Props) {
  const { t, tp } = useT();
  const finishVerification = useAuth((s) => s.finishVerification);
  const [code, setCode] = useState('');
  const [error, setError] = useState<MessageKey | null>(null);
  /** Why the last try to send a code failed; shown by the resend button. */
  const [sendError, setSendError] = useState<MessageKey | null>(sendFailed);
  /** A code was sent at least once, so the text may say so. */
  const [sent, setSent] = useState(!sendFailed);
  const [resent, setResent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [resendAt, setResendAt] = useState(() => (!sendFailed || sendFailed === 'reset.errRate' ? Date.now() + RESEND_SECONDS * 1000 : 0));
  const input = useRef<HTMLInputElement>(null);
  const wait = Math.max(0, Math.ceil((resendAt - now) / 1000));

  // The form was replaced: put the focus where the person goes on, which also reads out where the code went.
  useEffect(() => {
    input.current?.focus();
  }, []);

  useEffect(() => {
    if (!wait) return;
    const timer = setTimeout(() => setNow(Date.now()), 1000);
    return () => clearTimeout(timer);
  }, [wait, now]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setResent(false);
    setError(null);
    setSendError(null);
    if (!code) {
      setError('verify.errEmpty');
      input.current?.focus();
      return;
    }
    setBusy(true);
    const failed = await confirmCode(email, code);
    if (failed) {
      setError(failed);
      setBusy(false);
      input.current?.focus();
      return;
    }
    onDone(await finishVerification(email, password));
  }

  async function resend() {
    if (busy || wait) return;
    setResent(false);
    setError(null);
    setSendError(null);
    setBusy(true);
    const failed = await sendCode(email);
    setBusy(false);
    setSendError(failed);
    if (!failed) {
      setSent(true);
      setResent(true);
    }
    // A refusal for too many requests waits as well; a lost connection can be tried again at once.
    if (!failed || failed === 'reset.errRate') {
      setNow(Date.now());
      setResendAt(Date.now() + RESEND_SECONDS * 1000);
    }
  }

  // Leaving during a check would not stop it, and it could still sign the person in afterwards.
  const unlessBusy = (go: () => void) => () => {
    if (!busy) go();
  };

  const codeError = error === 'verify.errEmpty' || error === 'verify.errCode' || error === 'verify.errExpired' || error === 'verify.errAttempts';

  return (
    <div className="flex min-h-full flex-col justify-center px-6 pb-10 pt-16">
      <h1 className="break-words text-center text-3xl font-extrabold text-brand-700">{t('verify.title')}</h1>
      <p id="verify-sent" className="mb-6 mt-1 text-center text-slate-700">
        {t(!sent ? 'verify.introNotSent' : isNew ? 'verify.introUp' : 'verify.introIn')}
        <bdi dir="ltr" className="block break-all font-bold">{email}</bdi>
      </p>

      <form onSubmit={submit} className="space-y-4" noValidate>
        <div>
          <label htmlFor="code" className="mb-1 block font-medium">{t('verify.code')}</label>
          <input
            ref={input}
            id="code"
            dir="ltr"
            inputMode="numeric"
            autoComplete="one-time-code"
            className={`${fieldClass} text-center text-xl tracking-wide`}
            value={code}
            // Digits only, so that a code pasted with spaces still works.
            onChange={(e) => { setError(null); setCode(e.target.value.replace(/\D/g, '')); }}
            aria-describedby={['verify-sent', error && 'verify-error', sendError && 'verify-send-error'].filter(Boolean).join(' ')}
            aria-invalid={codeError || undefined}
            required
          />
        </div>

        <div id="verify-error" aria-live="assertive" role="alert" className="min-h-[1.5rem] text-sm font-medium text-coral-700">{error && t(error)}</div>

        <button type="submit" aria-disabled={busy} className="min-h-[48px] w-full rounded-2xl bg-brand-700 py-3 font-bold text-white aria-disabled:opacity-60">
          {busy ? t('login.busy') : t('verify.submit')}
        </button>
        <p role="status" className="sr-only">{busy && t('login.busy')}</p>
      </form>

      <p className="mt-6 text-center text-sm text-slate-700">{t('verify.help')}</p>
      <p className="text-center">
        <button type="button" onClick={resend} aria-disabled={busy || wait > 0} className={`${link} aria-disabled:text-slate-600 aria-disabled:no-underline`}>
          {wait ? (
            <>
              {/* The seconds tick on screen only: a name that changes every second is read again and again. */}
              <span aria-hidden="true">{tp('verify.resendWait', wait)}</span>
              <span className="sr-only">{t('verify.resendLater')}</span>
            </>
          ) : (
            t('verify.resend')
          )}
        </button>
      </p>
      <p id="verify-send-error" role="alert" className="text-center text-sm font-medium text-coral-700">{sendError && t(sendError)}</p>
      <p role="status" className="min-h-[1.25rem] text-center text-sm font-medium text-slate-800">{resent && t('verify.resent')}</p>

      {isNew && (
        <div className="mt-2 text-center text-sm text-slate-700">
          <p>{t('verify.haveAccount')}</p>
          <p className="flex flex-wrap justify-center gap-x-6">
            <button type="button" onClick={unlessBusy(onSignIn)} aria-disabled={busy} className={link}>{t('login.toSignIn')}</button>
            <Link to="/forgot-password" state={{ email }} onClick={(e) => busy && e.preventDefault()} aria-disabled={busy} className={link}>{t('verify.reset')}</Link>
          </p>
        </div>
      )}
      <p className="mt-2 text-center">
        <button type="button" onClick={unlessBusy(onBack)} aria-disabled={busy} className={link}>{t('verify.back')}</button>
      </p>
    </div>
  );
}
