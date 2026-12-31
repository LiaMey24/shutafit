import { useState } from 'react';
import { useT } from '../i18n';

/**
 * The second copy of a new password. The mismatch message shows only after the person left the field
 * or tried to send the form, and goes away as soon as they type in either field.
 */
export function useConfirmPassword(setPassword: (v: string) => void, password: string) {
  const { t } = useT();
  const [value, setValue] = useState('');
  const [checked, setChecked] = useState(false);
  return {
    /** For the first field, in place of `setPassword`. */
    changePassword: (v: string) => {
      setPassword(v);
      setChecked(false);
    },
    /** For the second `PasswordField`. */
    field: {
      value,
      onChange: (v: string) => {
        setValue(v);
        setChecked(false);
      },
      confirm: {
        error: checked && value !== password ? t('login.errPasswordMismatch') : '',
        onLeave: () => setChecked(value !== ''),
      },
    },
    /** On send: false (with the message shown and the field focused) when the two differ. */
    check: () => {
      if (value === password) return true;
      setChecked(true);
      document.getElementById('password-confirm')?.focus();
      return false;
    },
    reset: () => {
      setValue('');
      setChecked(false);
    },
  };
}
