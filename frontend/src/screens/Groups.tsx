import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowIcon } from '../components/icons';
import { PageTitle, PrimaryButton, Section } from '../components/ui';
import { useT } from '../i18n';
import { cloudConfigured } from '../lib/neon';
import { GROUP_MIN_SCORE, groupCompatibility, START_GROUP_SIZE } from '../matching/group';
import { cloudUser } from '../store/cloud';
import { getProfile, useApp } from '../store/useApp';
import { acceptInvite, createGroup, leaveGroup, useGroups } from '../store/useGroups';

export default function Groups() {
  const navigate = useNavigate();
  const { t, tp, lang } = useT();
  const me = useApp((s) => s.me)!;
  const matches = useApp((s) => s.matches);
  const groups = useGroups((s) => s.groups);
  const [name, setName] = useState('');
  const [picked, setPicked] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const myStatus = (g: (typeof groups)[number]) => g.members.find((m) => m.profileId === cloudUser())?.status;
  const invites = groups.filter((g) => myStatus(g) === 'invited');
  const mine = groups.filter((g) => myStatus(g) === 'accepted');
  const candidates = matches.flatMap((m) => getProfile(m.profileId) ?? []);

  const chosen = candidates.filter((p) => picked.includes(p.id));
  // Before anything is created: every pair of me and the people picked, weakest first.
  const preview = groupCompatibility([...chosen, me], lang).pairs;
  const nameOf = (p: typeof me) => (p === me ? t('groups.you') : p.name);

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

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    void run(async () => navigate(`/groups/${await createGroup(name.trim(), picked)}`));
  }

  if (!cloudConfigured) {
    return (
      <div className="pb-4">
        <PageTitle>{t('groups.title')}</PageTitle>
        <p className="px-4 text-slate-600">{t('groups.loginOnly')}</p>
      </div>
    );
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
              const inviter = g.members.find((m) => m.profileId === cloudUser())!.invitedBy;
              return (
                <li key={g.id}>
                  <p className="text-sm">
                    <bdi className="font-bold">{g.name}</bdi> · <bdi>{t('groups.invitedBy', { name: getProfile(inviter)?.name ?? t('groups.someone') })}</bdi>
                  </p>
                  <div className="mt-2 flex gap-2">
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

      <Section title={t('groups.newGroup')}>
        {candidates.length === 0 ? (
          <p className="text-sm text-slate-600">
            {t('groups.needMatch')} <Link to="/discover" className="font-bold text-brand-600">{t('groups.discover')}</Link>
          </p>
        ) : (
          <form onSubmit={onSubmit} className="space-y-3">
            <label className="block text-sm font-medium">
              {t('groups.name')}
              <input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} className="mt-1 block w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2" />
            </label>
            <fieldset>
              <legend className="mb-1 text-sm font-medium">{t('groups.who', { n: START_GROUP_SIZE - 1 })}</legend>
              {candidates.map((p) => (
                <label key={p.id} className="flex min-h-[44px] items-center gap-2 py-1 text-sm">
                  <input
                    type="checkbox"
                    checked={picked.includes(p.id)}
                    disabled={!picked.includes(p.id) && picked.length >= START_GROUP_SIZE - 1}
                    onChange={(e) => setPicked(e.target.checked ? [...picked, p.id] : picked.filter((x) => x !== p.id))}
                  />
                  <bdi>{p.name}</bdi>
                </label>
              ))}
            </fieldset>
            {preview.length > 0 && (
              <div aria-live="polite">
                <p className="mb-1 text-sm font-medium">{t('groups.preview')}</p>
                <ul className="space-y-1 text-sm">
                  {preview.map((p) => (
                    <li key={`${p.a.id}-${p.b.id}`} className={p.score < GROUP_MIN_SCORE ? 'text-coral-700' : ''}>
                      <bdi>{nameOf(p.a)}</bdi> + <bdi>{nameOf(p.b)}</bdi>: {p.score}%
                      {p.score < GROUP_MIN_SCORE && ` · ${t('groups.pairLow', { min: GROUP_MIN_SCORE })}`}
                    </li>
                  ))}
                </ul>
                <p className="mt-1 text-xs text-slate-600">{t('groups.previewNote', { min: GROUP_MIN_SCORE })}</p>
              </div>
            )}
            <PrimaryButton type="submit" disabled={busy || !name.trim() || picked.length === 0} className="w-full">
              {t('groups.create')}
            </PrimaryButton>
          </form>
        )}
      </Section>
      </div>
    </div>
  );
}
