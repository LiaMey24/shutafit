import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router-dom';
import ConfirmDialog from '../components/ConfirmDialog';
import { ArrowIcon, MessageIcon } from '../components/icons';
import { Avatar, ScoreRing, Section } from '../components/ui';
import { useT } from '../i18n';
import { GROUP_MIN_SCORE, groupCompatibility, MAX_GROUP_SIZE, START_GROUP_SIZE } from '../matching/group';
import { matchPercent } from '../matching/preferences';
import { getProfile, useApp } from '../store/useApp';
import { useNamedGroups } from '../store/useNamedGroups';
import { groupUser, inviteMember, leaveGroup, useGroups } from '../store/useGroups';
import type { Profile } from '../types';

export default function GroupDetail() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const { t, lang } = useT();
  // Back to the screen this group was opened from; opened directly, to the group chats tab.
  const openedDirectly = useLocation().key === 'default';
  const goBack = () => (openedDirectly ? navigate('/chats', { state: { tab: 'group' } }) : navigate(-1));
  const me = useApp((s) => s.me)!;
  const matches = useApp((s) => s.matches);
  const loaded = useGroups((s) => s.loaded);
  const group = useNamedGroups().find((g) => g.id === id);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const uid = groupUser();
  const joined = group?.members.some((m) => m.profileId === uid && m.status === 'accepted') ?? false;

  const chatOpen = joined && !!group?.chatOpen;

  if (!loaded) return <p role="status" className="p-8 text-center text-slate-700">{t('common.loading')}</p>;
  if (!group || !joined) return <Navigate to="/groups" replace />;

  const profileOf = (pid: string): Profile | undefined => (pid === uid ? me : getProfile(pid));
  const accepted = group.members.filter((m) => m.status === 'accepted').flatMap((m) => profileOf(m.profileId) ?? []);
  const { score, house } = groupCompatibility(accepted, lang);
  // Score and match come from the server, which decides whether the chat opens; gaps and clashes are computed here.
  const pairs = group.pairs
    .flatMap((pair) => {
      // Me last, so a pair reads "name + you".
      const [first, second] = pair.a === uid ? [pair.b, pair.a] : [pair.a, pair.b];
      const a = profileOf(first);
      const b = profileOf(second);
      if (!a || !b) return [];
      const { clashes, gapTopics } = groupCompatibility([a, b], lang).pairs[0];
      return { ...pair, a, b, clashes, gapTopics };
    })
    .sort((x, y) => x.score - y.score);
  const nameOf = (p: Profile) => (p === me ? t('groups.you') : p.name);
  // The first three are anyone I matched with; the fourth only someone the server says qualifies.
  const choosingFourth = group.members.length === START_GROUP_SIZE;
  const invitable = matches
    .map((m) => m.profileId)
    .filter((pid) => !group.members.some((m) => m.profileId === pid))
    .filter((pid) => !choosingFourth || group.fourth.includes(pid))
    .flatMap((pid) => getProfile(pid) ?? []);

  async function run(action: () => Promise<unknown>) {
    // One action at a time: a double tap must not send a message or an invitation twice.
    if (busy) return;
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
    <div className="space-y-4 px-4 pt-16 pb-6">
      <div className="flex items-center gap-3">
        <button type="button" onClick={goBack} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-slate-600" aria-label={t('chat.back')}>
          <ArrowIcon className="h-6 w-6 ltr:rotate-180" />
        </button>
        <h1 className="min-w-0 flex-1 break-words text-2xl font-extrabold"><bdi>{group.name}</bdi></h1>
        {score !== null && <ScoreRing score={score} />}
      </div>
      <p role="alert" className="text-sm font-semibold text-coral-700 empty:hidden">{error}</p>

      <Section title={t('groups.memberList')}>
        <ul className="space-y-2">
          {group.members.map((m) => {
            const p = profileOf(m.profileId);
            const who = (
              <>
                <Avatar photo={p?.photo} id={m.profileId} className="h-9 w-9" />
                <bdi className="font-medium">{p ? p.name : t('groups.someone')}</bdi>
              </>
            );
            return (
              <li key={m.profileId} className="flex items-center gap-2 text-sm">
                {/* My own row shows my card as others see it; a person whose profile isn't loaded has nowhere to go. */}
                {p ? (
                  <Link to={m.profileId === uid ? '/me/card' : `/profile/${m.profileId}`} state={m.profileId === uid ? { fromGroup: true } : undefined} aria-label={t('groups.openProfile', { name: p.name })} className="flex min-h-[44px] items-center gap-2">{who}</Link>
                ) : who}
                {m.status === 'invited' && <span className="rounded-full bg-amber-50 px-2 text-xs text-amber-800">{t('groups.pending')}</span>}
              </li>
            );
          })}
        </ul>
        {/* Only when it is true: the chat is open exactly when every pair has it. */}
        {group.chatOpen && <p className="mt-3 text-sm font-semibold text-brand-700">{t('groups.allMatched')}</p>}
        {choosingFourth && !(accepted.length === START_GROUP_SIZE && invitable.length) && (
          <p className="mt-3 text-sm text-slate-700">
            {t(accepted.length < START_GROUP_SIZE ? 'groups.fourthLater' : 'groups.fourthNone')}
          </p>
        )}
        {invitable.length > 0 && group.members.length < MAX_GROUP_SIZE && (
          <>
          <ul className="mt-3 space-y-1 text-xs">
            {invitable.map((p) => {
              const lowest = Math.min(...accepted.map((m) => matchPercent(m, p)));
              return (
                <li key={p.id} className={lowest < GROUP_MIN_SCORE ? 'text-coral-700' : 'text-slate-600'}>
                  <bdi>{t('groups.lowest', { name: p.name, score: lowest })}</bdi>
                </li>
              );
            })}
          </ul>
          <div className="mt-2 flex flex-wrap gap-2">
            {invitable.map((p) => (
              <button key={p.id} type="button" disabled={busy} onClick={() => void run(() => inviteMember(id, p.id))} className="min-h-[44px] rounded-full border border-brand-500 px-4 py-1 text-xs font-semibold text-brand-600">
                {t('groups.invite', { name: p.name })}
              </button>
            ))}
          </div>
          </>
        )}
      </Section>

      {pairs.length > 0 && (
        <Section title={t('groups.pairs')}>
          <ul className="space-y-2 text-sm">
            {pairs.map((p) => (
              <li key={`${p.a.id}-${p.b.id}`}>
                <b className="font-medium"><bdi>{nameOf(p.a)}</bdi> + <bdi>{nameOf(p.b)}</bdi>: {p.score}%</b>
                {p.matched && p.score >= GROUP_MIN_SCORE ? (
                  <div className="text-slate-600">✓ {t('groups.pairOk')}</div>
                ) : (
                  <div className="font-semibold text-coral-700">
                    ✕ {[!p.matched && t('groups.pairNoMatch'), p.score < GROUP_MIN_SCORE && t('groups.pairLow', { min: GROUP_MIN_SCORE })].filter(Boolean).join(' · ')}
                    {!p.matched && p.b === me && (
                      <Link to={`/profile/${p.a.id}`} className="ms-2 inline-block min-h-[44px] py-2 underline">
                        {t('groups.openProfile', { name: p.a.name })}
                      </Link>
                    )}
                  </div>
                )}
                {p.clashes && <div className="text-coral-700">{t('groups.clashes', { list: p.clashes })}</div>}
                {p.gapTopics.length > 0 && <div className="text-amber-800">{t('groups.gaps', { list: p.gapTopics.join(', ') })}</div>}
              </li>
            ))}
          </ul>
        </Section>
      )}

      <Section title={t('groups.house')}>
        <ul className="space-y-1 text-sm">
          {house.map((h) => (
            <li key={h.key}>
              <b className="font-medium">{h.topic}:</b> {h.level}
            </li>
          ))}
        </ul>
      </Section>

      {!chatOpen && (
        <Section title={t('groups.chat')}>
          <p className="text-sm text-slate-700">{t(accepted.length < 2 ? 'groups.chatNeedsMembers' : 'groups.chatLocked', { min: GROUP_MIN_SCORE })}</p>
        </Section>
      )}

      <button type="button" onClick={() => setLeaving(true)} className="min-h-[44px] w-full rounded-xl bg-slate-100 py-2 text-sm font-semibold text-coral-700">
        {t('groups.leave')}
      </button>
      <p className="text-center text-xs text-slate-500">
        <Link to="/matches" className="underline">{t('groups.toMatches')}</Link>
      </p>
      {/* The same button as on a match's profile, staying at the bottom, above the navigation bar. */}
      {chatOpen && (
        <div className="sticky bottom-[calc(3.75rem+env(safe-area-inset-bottom))] z-10 -mx-4 flex bg-gradient-to-t from-slate-50 via-slate-50 to-transparent px-4 pt-6 pb-4 dark:from-[#12141f] dark:via-[#12141f]">
          <Link to={`/groups/${id}/chat`} className="flex-1 rounded-2xl bg-brand-500 py-3 text-center font-bold text-white">
            <span className="inline-flex items-center justify-center gap-2"><MessageIcon size={20} />{t('groups.openChat')}</span>
          </Link>
        </div>
      )}
      {leaving && (
        <ConfirmDialog
          danger
          title={t('groups.leaveConfirm', { name: group.name })}
          confirmLabel={t('groups.leaveYes')}
          cancelLabel={t('profile.confirmNo')}
          onCancel={() => setLeaving(false)}
          onConfirm={() => {
            setLeaving(false);
            void run(() => leaveGroup(id));
          }}
        />
      )}
    </div>
  );
}
