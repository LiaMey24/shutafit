import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useAuth } from '../auth/useAuth';
import { useT } from '../i18n';
import { useApp } from '../store/useApp';
import { WarningIcon } from './icons';

/**
 * Says that the latest profile change is not in the database. In the page flow above every screen, below the
 * floating buttons. Onboarding has its own message for a save that failed there, and the chats fill the window exactly,
 * so a bar above them would push the message box off the screen: it shows again on leaving.
 */
export default function SaveStatus() {
  const { t } = useT();
  const { pathname } = useLocation();
  const signedIn = useAuth((s) => s.status === 'in');
  const problem = useApp((s) => (s.profileDirty ? s.saveProblem : null));
  const retry = useApp((s) => s.retryProfile);
  const dirty = useApp((s) => s.profileDirty);
  const [failed, setFailed] = useState(false);
  if (signedIn && problem && !failed) setFailed(true);
  if (!signedIn && failed) setFailed(false);
  // Said once: left in place it would be read again after every later save.
  useEffect(() => {
    if (!failed || dirty) return;
    const timer = setTimeout(() => setFailed(false), 5000);
    return () => clearTimeout(timer);
  }, [failed, dirty]);
  const shown = signedIn && problem && pathname !== '/onboarding' && !/^\/(chat\/|groups\/[^/]+\/chat$)/.test(pathname);
  return (
    // Always mounted, so screen readers hear the message when it appears.
    <div role="status">
      {failed && !dirty && <p className="sr-only">{t('save.saved')}</p>}
      {shown && (
        <div className="px-4 pt-16">
          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
            <p className="min-w-0 flex-1 basis-[12rem] break-words">
              <WarningIcon size={16} className="me-1.5 inline-block align-[-3px]" />
              {t(`save.${problem}`)}
            </p>
            <button type="button" onClick={retry} className="min-h-[44px] max-w-full rounded-xl border border-amber-400 bg-white px-3 font-bold text-amber-900">
              {t('save.retry')}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
