import { MIN_PASSWORD, PASSWORD_RULES } from '../auth/passwordRules';
import { useT } from '../i18n';
import { CheckIcon } from './icons';

/** The rules under a new password, each marked as met or not by its icon and a word for screen readers. */
export default function PasswordRules({ password }: { password: string }) {
  const { t } = useT();
  const done = PASSWORD_RULES.filter((rule) => rule.met(password)).length;
  return (
    <>
      <ul id="pw-rules" aria-label={t('login.rules')} className="mt-2 space-y-1 text-sm">
        {PASSWORD_RULES.map((rule) => {
          const met = rule.met(password);
          return (
            <li key={rule.id} data-met={met} className={`flex items-start gap-2 ${met ? 'font-medium text-ok-800 dark:text-ok-200' : 'text-slate-700'}`}>
              <span aria-hidden="true" className="flex h-5 w-4 shrink-0 items-center justify-center">
                {met ? <CheckIcon size={16} strokeWidth={3} /> : '○'}
              </span>
              <span className="min-w-0">
                {t(`login.rule_${rule.id}`, { min: MIN_PASSWORD })}
                <span className="sr-only">, {t(met ? 'login.ruleMet' : 'login.ruleUnmet')}</span>
              </span>
            </li>
          );
        })}
      </ul>
      {/* Says how far along the person is, only when that changes. Silent while the field is empty. */}
      <p aria-live="polite" className="sr-only">
        {password && t('login.rulesProgress', { done, total: PASSWORD_RULES.length })}
      </p>
    </>
  );
}
