import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router-dom';
import ConfirmDialog from '../components/ConfirmDialog';
import { ArrowIcon } from '../components/icons';
import { Avatar, ScoreRing, Section } from '../components/ui';
import { useT } from '../i18n';
import { GROUP_MIN_SCORE, groupCompatibility, MAX_GROUP_SIZE, START_GROUP_SIZE } from '../matching/group';
import { matchPercent } from '../matching/preferences';
import { getProfile, useApp } from '../store/useApp';
import { useNamedGroups } from '../store/useNamedGroups';
import { groupUser, inviteMember, leaveGroup, refreshGroupChat, sendGroupMessage, useGroups, type GroupMessage } from '../store/useGroups';
import { CHAT_POLL_MS } from '../store/sync';
import type { Profile } from '../types';

const EMPTY: GroupMessage[] = [];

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
  const thread = useGroups((s) => s.messages[id] ?? EMPTY);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const logRef = useRef<HTMLDivElement>(null);
  const uid = groupUser();
  const joined = group?.members.some((m) => m.profileId === uid && m.status === 'accepted') ?? false;

  const chatOpen = joined && !!group?.chatOpen;

  useEffect(() => {
    if (!chatOpen) return;
    void refreshGroupChat(id);
    const timer = window.setInterval(() => void refreshGroupChat(id), CHAT_POLL_MS);
    return () => window.clearInterval(timer);
  }, [id, chatOpen]);

  useEffect(() => {
    // Scroll the chat box only: scrollIntoView would also move the page away from the members and scores.
    const log = logRef.current;
    if (log) log.scrollTop = log.scrollHeight;
  }, [thread.length]);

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

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    const body = text.trim();
    if (!body) return;
    void run(async () => {
      await sendGroupMessage(id, body);
      setText('');
    });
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
            return (
              <li key={m.profileId} className="flex items-center gap-2 text-sm">
                <Avatar photo={p?.photo} id={m.profileId} className="h-9 w-9" />
                <bdi className="font-medium">{p ? p.name : t('groups.someone')}</bdi>
                {m.status === 'invited' && <span className="rounded-full bg-amber-50 px-2 text-xs text-amber-800">{t('groups.pending')}</span>}
              </li>
            );
          })}
        </ul>
        {/* Only when it is true: the chat is open exactly when every pair has it. */}
        {group.chatOpen && <p className="mt-3 text-sm font-semibold text-brand-700">{t('groups.allMatched', { min: GROUP_MIN_SCORE })}</p>}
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

      <Section title={t('groups.chat')}>
        {chatOpen ? (
          <>
            <div ref={logRef} tabIndex={0} role="log" aria-live="polite" aria-label={t('groups.log', { name: group.name })} className="max-h-72 space-y-2 overflow-y-auto">
              {thread.length === 0 && <p className="text-sm text-slate-600">{t('groups.noMessages')}</p>}
              {thread.map((m) => (
                <div key={m.id} className={`rounded-2xl px-3 py-2 text-sm ${m.senderId === uid ? 'bg-brand-500 text-white' : 'bg-slate-100 text-slate-800'}`}>
                  <bdi className="block text-xs font-bold">{m.senderId === uid ? t('groups.you') : (getProfile(m.senderId)?.name ?? t('groups.someone'))}</bdi>
                  <span dir="auto" className="block whitespace-pre-wrap break-words">{m.text}</span>
                </div>
              ))}
            </div>
            <form onSubmit={onSubmit} className="mt-3 flex gap-2">
              <input value={text} onChange={(e) => setText(e.target.value)} maxLength={4000} dir="auto" aria-label={t('groups.write')} placeholder={t('groups.write')} className="min-w-0 flex-1 rounded-full border border-slate-300 bg-slate-50 px-4 py-2" />
              <button type="submit" disabled={busy || !text.trim()} className="min-h-[44px] rounded-full bg-brand-500 px-5 font-bold text-white disabled:opacity-40">
                {t('chat.send')}
              </button>
            </form>
          </>
        ) : (
          <p className="text-sm text-slate-700">{t(accepted.length < 2 ? 'groups.chatNeedsMembers' : 'groups.chatLocked', { min: GROUP_MIN_SCORE })}</p>
        )}
      </Section>

      <button type="button" onClick={() => setLeaving(true)} className="min-h-[44px] w-full rounded-xl bg-slate-100 py-2 text-sm font-semibold text-coral-700">
        {t('groups.leave')}
      </button>
      <p className="text-center text-xs text-slate-500">
        <Link to="/matches" className="underline">{t('groups.toMatches')}</Link>
      </p>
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
