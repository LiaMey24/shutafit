import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowIcon } from '../components/icons';
import { PageTitle, Section } from '../components/ui';
import { useT } from '../i18n';
import { getProfile } from '../store/useApp';
import { useNamedGroups } from '../store/useNamedGroups';
import { acceptInvite, groupUser, leaveGroup } from '../store/useGroups';

export default function Groups() {
  const { t, tp } = useT();
  const groups = useNamedGroups();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const myStatus = (g: (typeof groups)[number]) => g.members.find((m) => m.profileId === groupUser())?.status;
  const invites = groups.filter((g) => myStatus(g) === 'invited');
  const mine = groups.filter((g) => myStatus(g) === 'accepted');
  async function run(action: () => Promise<unknown>) {
    setBusy(true);
    setError('');
    try {
      await action();
    } catch {
      setError(t('groups.error'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="pb-4">
      <PageTitle>{t('groups.title')}</PageTitle>
      <div className="space-y-4 px-4">
      <p role="alert" className="text-sm font-semibold text-coral-700 empty:hidden">{error}</p>

      {invites.length > 0 && (
        <Section title={t('groups.invites')}>
          <ul className="space-y-3">
            {invites.map((g) => {
              const inviter = g.members.find((m) => m.profileId === groupUser())!.invitedBy;
              return (
                <li key={g.id}>
                  <p className="text-sm">
                    <bdi className="font-bold">{g.name}</bdi> · <bdi>{t('groups.invitedBy', { name: getProfile(inviter)?.name ?? t('groups.someone') })}</bdi>
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <button type="button" disabled={busy} onClick={() => void run(() => acceptInvite(g.id))} className="rounded-xl min-h-[44px] bg-brand-600 px-4 py-1.5 text-sm font-semibold text-white" aria-label={t('groups.joinLabel', { name: g.name })}>
                      {t('groups.join')}
                    </button>
                    <button type="button" disabled={busy} onClick={() => void run(() => leaveGroup(g.id))} className="rounded-xl min-h-[44px] bg-slate-100 px-4 py-1.5 text-sm font-semibold" aria-label={t('groups.declineLabel', { name: g.name })}>
                      {t('groups.decline')}
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </Section>
      )}

      {mine.length === 0 ? (
        <p className="text-sm text-slate-600">{t('groups.empty')}</p>
      ) : (
        <ul className="space-y-2">
          {mine.map((g) => (
            <li key={g.id}>
              <Link to={`/groups/${g.id}`} className="flex items-center gap-3 rounded-2xl bg-white p-3 shadow-sm">
                <span className="min-w-0 flex-1">
                  <bdi className="block truncate font-bold">{g.name}</bdi>
                  <span className="block text-xs text-slate-600">{tp('groups.members', g.members.filter((m) => m.status === 'accepted').length)}</span>
                </span>
                <ArrowIcon className="h-5 w-5 shrink-0 text-brand-600 rtl:rotate-180" />
              </Link>
            </li>
          ))}
        </ul>
      )}
      </div>
    </div>
  );
}
