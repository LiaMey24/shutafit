import { useState } from 'react';
import { MIN_PASSWORD } from '../auth/passwordRules';
import { useT } from '../i18n';
import { EyeIcon, EyeOffIcon } from './icons';

export const fieldClass = 'w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 placeholder:text-slate-500 focus:border-brand-400';

/** A password input with a show/hide button. `isNew` is a password being chosen: the length rule and its hint apply. */
export default function PasswordField({ label, value, onChange, isNew }: { label: string; value: string; onChange: (v: string) => void; isNew: boolean }) {
  const { t } = useT();
  const [show, setShow] = useState(false);
  return (
    <div>
      <label htmlFor="password" className="mb-1 block font-medium">{label}</label>
      {/* LTR like the field, so the button sits after the text in both languages. */}
      <div dir="ltr" className="relative">
        <input
          id="password"
          type={show ? 'text' : 'password'}
          className={`${fieldClass} pe-12 text-start`}
          autoCapitalize="none"
          spellCheck={false}
          autoComplete={isNew ? 'new-password' : 'current-password'}
          minLength={isNew ? MIN_PASSWORD : undefined}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-describedby={isNew ? 'pw-hint' : undefined}
          required
        />
        <button
          type="button"
          onClick={() => setShow(!show)}
          aria-label={show ? t('login.hidePassword') : t('login.showPassword')}
          aria-controls="password"
          className="absolute inset-y-0 end-0 flex w-12 items-center justify-center rounded-xl text-slate-600"
        >
          {show ? <EyeOffIcon size={20} /> : <EyeIcon size={20} />}
        </button>
      </div>
      {isNew && <p id="pw-hint" className="mt-1 text-sm text-slate-700">{t('login.passwordHint')}</p>}
    </div>
  );
}
