import { useEffect, useRef, useState, type FormEvent } from 'react';
import { changePassword } from '../auth/changePassword';
import { isValidPassword } from '../auth/passwordRules';
import { useT, type MessageKey } from '../i18n';
import PasswordField from './PasswordField';
import { useConfirmPassword } from './useConfirmPassword';

const secondary = 'min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-bold text-slate-800';

/** "Change password" in the account section of My Profile. The fields exist, and hold text, only while open. */
export default function ChangePassword({ email }: { email?: string }) {
  const { t } = useT();
  const [view, setView] = useState<'closed' | 'open' | 'done'>('closed');
  const opener = useRef<HTMLButtonElement>(null);
  const done = useRef<HTMLParagraphElement>(null);
  const cancelled = useRef(false);

  useEffect(() => {
    if (view === 'done') done.current?.focus();
    if (view === 'closed' && cancelled.current) opener.current?.focus();
  }, [view]);

  if (view === 'open')
    return (
      <Form
        email={email}
        onDone={() => setView('done')}
        onCancel={() => {
          cancelled.current = true;
          setView('closed');
        }}
      />
    );
  return (
    <div className="mb-3">
      {view === 'done' && (
        <p ref={done} tabIndex={-1} role="status" className="mb-2 rounded-xl bg-ok-50 p-3 text-sm font-medium text-ok-800">
          {t('changePassword.done')}
        </p>
      )}
      <button ref={opener} type="button" onClick={() => setView('open')} className={secondary}>
        {t('changePassword.open')}
      </button>
    </div>
  );
}

function Form({ email, onDone, onCancel }: { email?: string; onDone: () => void; onCancel: () => void }) {
  const { t } = useT();
  const [current, setCurrent] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<MessageKey | null>(null);
  const [busy, setBusy] = useState(false);
  // A new node for every attempt, so the same message is announced again.
  const [attempt, setAttempt] = useState(0);
  const again = useConfirmPassword(setPassword, password);
  const focus = (id: string) => document.getElementById(id)?.focus();

  useEffect(() => focus('password-current'), []);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setError(null);
    setAttempt((n) => n + 1);
    if (!isValidPassword(password)) {
      setError('login.errPasswordRules');
      focus('password');
      return;
    }
    if (!again.check()) return;
    setBusy(true);
    const result = await changePassword(current, password);
    setBusy(false);
    if (result.ok) return onDone();
    setError(result.error);
    if (result.wrongCurrent) focus('password-current');
  }

  return (
    <form onSubmit={submit} aria-label={t('changePassword.open')} className="mb-3 space-y-3 border-b border-slate-200 pb-4">
      {/* Tells a password manager which account this password belongs to. */}
      <input type="email" autoComplete="username" value={email ?? ''} readOnly hidden />
      <PasswordField
        label={t('changePassword.current')}
        value={current}
        onChange={(v) => {
          setError(null);
          setCurrent(v);
        }}
        isNew={false}
        current
        invalid={error === 'changePassword.errWrongCurrent'}
        errorId="change-password-error"
      />
      <PasswordField
        label={t('reset.newPassword')}
        value={password}
        onChange={(v) => {
          setError(null);
          again.changePassword(v);
        }}
        isNew
        invalid={error === 'login.errPasswordRules'}
        errorId="change-password-error"
      />
      <PasswordField label={t('login.confirmPassword')} isNew {...again.field} />
      <p id="change-password-note" className="text-sm text-slate-700">{t('changePassword.signsOut')}</p>
      <div id="change-password-error" role="alert" className="text-sm font-medium text-coral-700">{error && <span key={attempt}>{t(error)}</span>}</div>
      <p role="status" className="sr-only">{busy && t('login.busy')}</p>
      <button type="submit" aria-disabled={busy} aria-describedby="change-password-note" className="min-h-[48px] w-full rounded-xl bg-brand-700 px-3 py-2 font-bold text-white aria-disabled:opacity-60">
        {busy ? t('login.busy') : t('reset.save')}
      </button>
      <button type="button" onClick={onCancel} disabled={busy} className={secondary}>
        {t('changePassword.cancel')}
      </button>
    </form>
  );
}
