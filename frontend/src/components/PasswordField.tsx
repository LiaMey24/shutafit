import { useState } from 'react';
import { MIN_PASSWORD } from '../auth/passwordRules';
import { useT } from '../i18n';
import { EyeIcon, EyeOffIcon } from './icons';

export const fieldClass = 'w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 placeholder:text-slate-500 focus:border-brand-400';

interface Props {
  label: string;
  value: string;
  onChange: (v: string) => void;
  isNew: boolean;
  /** Set on the second copy of a new password; `error` is its mismatch message, or empty. */
  confirm?: { error: string; onLeave: () => void };
}

/** A password input with a show/hide button. `isNew` is a password being chosen: the length rule and its hint apply. */
export default function PasswordField({ label, value, onChange, isNew, confirm }: Props) {
  const { t } = useT();
  const [show, setShow] = useState(false);
  const id = confirm ? 'password-confirm' : 'password';
  const hint = isNew && !confirm;
  return (
    // Leaving means leaving the input and its button both. When the whole window loses focus, the field keeps it.
    <div onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget) && !e.currentTarget.contains(document.activeElement)) confirm?.onLeave(); }}>
      <label htmlFor={id} className="mb-1 block font-medium">{label}</label>
      {/* LTR like the field, so the button sits after the text in both languages. */}
      <div dir="ltr" className="relative">
        <input
          id={id}
          type={show ? 'text' : 'password'}
          className={`${fieldClass} pe-12 text-start`}
          autoCapitalize="none"
          spellCheck={false}
          autoComplete={isNew ? 'new-password' : 'current-password'}
          minLength={hint ? MIN_PASSWORD : undefined}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-describedby={hint ? 'pw-hint' : confirm?.error ? 'pw-mismatch' : undefined}
          aria-invalid={confirm?.error ? true : undefined}
          required
        />
        <button
          type="button"
          // Keeps the focus in the input: Safari would otherwise blur it, as if the person had left the field.
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => setShow(!show)}
          aria-label={t(show ? (confirm ? 'login.hideConfirm' : 'login.hidePassword') : confirm ? 'login.showConfirm' : 'login.showPassword')}
          aria-controls={id}
          className="absolute inset-y-0 end-0 flex w-12 items-center justify-center rounded-xl text-slate-600"
        >
          {show ? <EyeOffIcon size={20} /> : <EyeIcon size={20} />}
        </button>
      </div>
      {hint && <p id="pw-hint" className="mt-1 text-sm text-slate-700">{t('login.passwordHint')}</p>}
      {/* Always mounted so that screen readers announce the message; its height is kept so nothing jumps. */}
      {confirm && <p id="pw-mismatch" aria-live="polite" className="mt-1 min-h-[1.25rem] text-sm font-medium text-coral-700">{confirm.error}</p>}
    </div>
  );
}
