import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useMotionOff } from '../a11y/useA11y';
import { ArrowIcon, GroupIcon, SendIcon } from '../components/icons';
import { useKeyboardViewport } from '../components/useKeyboardViewport';
import { useT } from '../i18n';
import { chatDayLabel, outgoingText, withDaySeparators } from '../matching/chatList';
import { getProfile } from '../store/useApp';
import { useNamedGroups } from '../store/useNamedGroups';
import { groupUser, refreshGroupChat, sendGroupMessage, useGroups, type GroupMessage } from '../store/useGroups';
import { CHAT_POLL_MS } from '../store/sync';

const EMPTY: GroupMessage[] = [];

/** The conversation of one group, laid out like the private chat. Members, scores and leaving are on the group screen. */
export default function GroupChat() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const { t, locale } = useT();
  const loaded = useGroups((s) => s.loaded);
  const group = useNamedGroups().find((g) => g.id === id);
  const thread = useGroups((s) => s.messages[id] ?? EMPTY);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const motionOff = useMotionOff();
  const { viewportH, setComposing } = useKeyboardViewport(endRef);
  const openedDirectly = useLocation().key === 'default';
  const goBack = () => (openedDirectly ? navigate('/chats', { state: { tab: 'group' } }) : navigate(-1));
  const uid = groupUser();
  const joined = group?.members.some((m) => m.profileId === uid && m.status === 'accepted') ?? false;
  const chatOpen = joined && !!group?.chatOpen;

  useEffect(() => {
    if (!chatOpen) return;
    void refreshGroupChat(id);
    const timer = window.setInterval(() => void refreshGroupChat(id), CHAT_POLL_MS);
    return () => window.clearInterval(timer);
  }, [id, chatOpen]);

  // Open at the latest message (instantly), then follow new messages smoothly.
  const firstScroll = useRef(true);
  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: motionOff || firstScroll.current ? 'auto' : 'smooth' });
    if (thread.length) firstScroll.current = false;
  }, [thread.length, motionOff]);

  if (!loaded) return <p role="status" className="p-8 text-center text-slate-700">{t('common.loading')}</p>;
  if (!group || !joined) return <Navigate to="/groups" replace />;
  // A locked chat is explained on the group screen.
  if (!group.chatOpen) return <Navigate to={`/groups/${id}`} replace />;

  const nameOf = (pid: string) => (pid === uid ? t('groups.you') : (getProfile(pid)?.name ?? t('groups.someone')));
  const time = (ts: number) => new Date(ts).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' });

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const body = outgoingText(text);
    // One at a time: a double tap must not send a message twice.
    if (!body || busy) return;
    setBusy(true);
    setError('');
    try {
      await sendGroupMessage(id, body);
      setText('');
    } catch {
      setError(t('groups.error'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex h-dvh flex-col bg-slate-50" style={viewportH ? { height: viewportH } : undefined}>
      <header className="flex items-center gap-2 border-b border-slate-200 bg-white px-2 pt-16 pb-2">
        <button type="button" onClick={goBack} className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full text-slate-700 hover:bg-slate-100" aria-label={t('chat.back')}>
          <ArrowIcon className="ltr:rotate-180" />
        </button>
        <div className="min-w-0 flex-1">
          <h1 className="truncate font-bold"><bdi>{group.name}</bdi></h1>
        </div>
        <Link to={`/groups/${id}`} className="flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-full border border-brand-200 bg-brand-50 px-3.5 text-xs font-bold text-brand-700">
          <GroupIcon size={18} /> {t('groups.info')}
        </Link>
      </header>

      <div role="log" aria-live="polite" aria-label={t('groups.log', { name: group.name })} className="relative flex-1 space-y-2 overflow-y-auto px-4 py-4">
        {thread.length === 0 && <p className="py-8 text-center text-sm text-slate-600">{t('groups.noMessages')}</p>}
        {withDaySeparators(thread.map((m) => ({ id: m.id, from: m.senderId, text: m.text, ts: m.ts }))).map((item) => {
          if (item.kind === 'day') {
            return (
              <div key={item.key} className="flex justify-center py-1">
                <span className="rounded-full border border-slate-300 px-3 py-0.5 text-[0.6875rem] text-slate-600">{chatDayLabel(item.ts, Date.now(), locale)}</span>
              </div>
            );
          }
          const m = item.message;
          const mine = m.from === uid;
          return (
            <div key={m.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-sm ${mine ? 'rounded-ee-md bg-brand-500 text-white' : 'rounded-es-md border border-slate-200 bg-white text-slate-800'}`}>
                <bdi className="block text-xs font-bold">{nameOf(m.from)}</bdi>
                <span dir="auto" className="block whitespace-pre-wrap [overflow-wrap:anywhere]">{m.text}</span>
                <div className={`mt-0.5 text-[0.625rem] ${mine ? 'text-white' : 'text-slate-600'}`}>{time(m.ts)}</div>
              </div>
            </div>
          );
        })}
        <div ref={endRef} />
      </div>

      <p role="alert" className="px-4 text-sm font-semibold text-coral-700 empty:hidden">{error}</p>
      <form onSubmit={onSubmit} className="flex items-center gap-2 border-t border-slate-200 bg-white p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          onFocus={() => setComposing(true)}
          onBlur={() => setComposing(false)}
          maxLength={4000}
          dir="auto"
          aria-label={t('groups.write')}
          placeholder={t('groups.write')}
          className="min-h-[48px] min-w-0 flex-1 rounded-full border border-slate-300 bg-slate-50 px-4 placeholder:text-slate-500 focus:border-brand-400"
        />
        <button type="submit" disabled={busy || !text.trim()} aria-label={t('chat.send')} className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-brand-500 text-white disabled:opacity-40">
          <SendIcon className="rtl:-scale-x-100" />
        </button>
      </form>
    </div>
  );
}
