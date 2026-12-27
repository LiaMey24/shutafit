import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { useMotionOff } from '../a11y/useA11y';
import ConfirmUnmatch from '../components/ConfirmUnmatch';
import { ArrowIcon, ChevronDownIcon, ChevronUpIcon, GapIcon, SendIcon } from '../components/icons';
import OptionsMenu from '../components/OptionsMenu';
import { Avatar } from '../components/ui';
import { useT } from '../i18n';
import { buildInsights } from '../matching/insights';
import { chatDayLabel, outgoingText, withDaySeparators } from '../matching/chatList';
import { matchScore } from '../matching/score';
import { getProfile, isRealUser, randomReply, useApp } from '../store/useApp';
import { CHAT_POLL_MS, refreshChat } from '../store/sync';
import type { Message } from '../types';

const EMPTY: Message[] = [];

/**
 * One-to-one conversation (Stitch "Final UI" conversation screen): back button, avatar and name,
 * options menu, incoming bubbles on the start side and outgoing purple bubbles on the end side,
 * message box with a round send button. Sender names and read ticks from the design are for group
 * chats / read state, which do not exist yet. The "points to align" banner is kept.
 */
export default function Chat() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const { t, tp, lang, locale } = useT();
  const me = useApp((s) => s.me)!;
  const isMatch = useApp((s) => s.matches.some((m) => m.profileId === id));
  const thread = useApp((s) => s.messages[id] ?? EMPTY);
  const sendMessage = useApp((s) => s.sendMessage);
  const unmatch = useApp((s) => s.unmatch);
  const [text, setText] = useState('');
  const [typing, setTyping] = useState(false);
  const [showGaps, setShowGaps] = useState(true);
  const [confirming, setConfirming] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const motionOff = useMotionOff();
  const other = getProfile(id);
  const insights = useMemo(() => (other ? buildInsights(me, other, lang) : null), [me, other, lang]);

  // Real users: poll for new messages while the chat is open (no realtime). Demo profiles reply from a canned list.
  const real = isRealUser(id);
  useEffect(() => {
    if (!real || !isMatch) return;
    void refreshChat(id);
    const timer = window.setInterval(() => void refreshChat(id), CHAT_POLL_MS);
    return () => window.clearInterval(timer);
  }, [id, real, isMatch]);

  // Open a conversation at its latest message (instantly), then follow new messages smoothly.
  const firstScroll = useRef(true);
  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: motionOff || firstScroll.current ? 'auto' : 'smooth' });
    firstScroll.current = false;
  }, [thread.length, typing, motionOff]);

  // (The log is `relative` on purpose: its screen-reader-only labels are absolutely positioned and would otherwise stretch the whole page
  // taller than the window as the conversation grows, leaving a blank gap under the composer after scrolling to the latest message.)
  // While the message box has focus (the on-screen keyboard is open) the chat follows the visual viewport, so the composer stays
  // visible. The height is only applied while focused and is dropped on blur: a stale value from an earlier resize (rotation, window
  // resize, browser toolbar) can never leave the composer floating above an empty gap.
  const [composing, setComposing] = useState(false);
  const [viewportH, setViewportH] = useState<number | null>(null);
  useEffect(() => {
    const vv = window.visualViewport;
    if (!composing || !vv) {
      setViewportH(null);
      return;
    }
    const update = () => {
      setViewportH(Math.round(vv.height));
      endRef.current?.scrollIntoView({ behavior: 'auto' });
    };
    update();
    vv.addEventListener('resize', update);
    return () => vv.removeEventListener('resize', update);
  }, [composing]);

  if (!other || !isMatch || !insights) return <Navigate to="/chats" replace />;
  const hasGaps = insights.gaps.length > 0;

  function send(msg: string) {
    const trimmed = outgoingText(msg);
    if (!trimmed) return; // empty and whitespace-only messages are never sent
    sendMessage(id, trimmed);
    setText('');
    if (real) return;
    // Demo: the other side replies after a short pause.
    setTyping(true);
    setTimeout(() => {
      sendMessage(id, randomReply(hasGaps, lang), id);
      setTyping(false);
    }, 1400);
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    send(text);
  }

  const time = (ts: number) => new Date(ts).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' });
  const goBack = () => (window.history.length > 1 ? navigate(-1) : navigate('/chats'));

  return (
    <div
      className="flex h-[calc(100dvh-var(--save-banner,0px))] flex-col bg-slate-50"
      style={viewportH ? { height: `calc(${viewportH}px - var(--save-banner, 0px))` } : undefined}
    >
      <header className="flex items-center gap-2 border-b border-slate-200 bg-white py-2 ps-16 pe-14">
        <button type="button" onClick={goBack} className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full text-slate-700 hover:bg-slate-100" aria-label={t('chat.back')}>
          <ArrowIcon className="ltr:rotate-180" />
        </button>
        <Link to={`/profile/${id}`} className="flex min-w-0 flex-1 items-center gap-3">
          <Avatar photo={other.photo} id={other.id} className="h-10 w-10" />
          <div className="min-w-0">
            <h1 className="truncate font-bold"><bdi>{other.name}</bdi></h1>
            <div className="text-xs text-slate-600">{t('chat.profileLink', { n: matchScore(me, other).total })}</div>
          </div>
        </Link>
        <OptionsMenu
          label={t('chat.options')}
          items={[
            { label: t('matches.fullProfile'), onSelect: () => navigate(`/profile/${id}`) },
            { label: t('matches.unmatch'), danger: true, onSelect: () => setConfirming(true) },
          ]}
        />
      </header>

      {insights.gaps.length > 0 && (
        <div className="border-b border-life-200 bg-life-50 px-4 py-2.5">
          <button
            type="button"
            aria-expanded={showGaps}
            aria-controls="chat-gaps"
            onClick={() => setShowGaps(!showGaps)}
            className="flex min-h-[40px] w-full items-center justify-between text-sm font-bold text-life-800"
          >
            <span>
              <span className="inline-flex items-center gap-1.5"><GapIcon size={16} />{tp('chat.gapsBanner', insights.gaps.length)}</span>
            </span>
            {showGaps ? <ChevronUpIcon size={18} /> : <ChevronDownIcon size={18} />}
          </button>
          {showGaps && (
            <div id="chat-gaps">
              <ul className="mt-2 space-y-1 text-life-800">
                {insights.gaps.map((g) => (
                  <li key={g.topic} className="flex items-start gap-2 text-sm">
                    <GapIcon size={16} className="mt-0.5 shrink-0" />
                    <span>
                      <span className="sr-only">{t('card.gap')}: </span>
                      <b className="font-semibold">{g.topic}:</b> {t('card.gapLine', { mine: g.mine, name: other.name, theirs: g.theirs })}
                    </span>
                  </li>
                ))}
              </ul>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {insights.gaps.map((g) => (
                  <button
                    key={g.topic}
                    type="button"
                    onClick={() => send(t('chat.askMessage', { topic: g.topic }))}
                    className="min-h-[36px] rounded-full border border-life-600 bg-white px-3 py-1 text-xs font-medium text-life-800"
                  >
                    {t('chat.askAbout', { topic: g.topic })}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      <div role="log" aria-live="polite" aria-label={t('chat.log', { name: other.name })} className="relative flex-1 space-y-2 overflow-y-auto px-4 py-4">
        {thread.length === 0 && (
          <p className="py-8 text-center text-sm text-slate-600">
            {t('chat.emptyStart')}
            {hasGaps ? t('chat.emptyWithGaps') : t('chat.emptyNoGaps')}
          </p>
        )}
        {withDaySeparators(thread).map((item) => {
          if (item.kind === 'day') {
            return (
              <div key={item.key} className="flex justify-center py-1">
                <span className="rounded-full border border-slate-300 px-3 py-0.5 text-[0.6875rem] text-slate-600">{chatDayLabel(item.ts, Date.now(), locale)}</span>
              </div>
            );
          }
          const m = item.message;
          const mine = m.from === 'me';
          return (
            <div key={m.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-sm ${mine ? 'rounded-ee-md bg-brand-500 text-white' : 'rounded-es-md border border-slate-200 bg-white text-slate-800'}`}>
                <span className="sr-only">{mine ? `${t('chat.you')}: ` : `${other.name}: `}</span>
                <span dir="auto" className="block whitespace-pre-wrap [overflow-wrap:anywhere]">{m.text}</span>
                <div className={`mt-0.5 text-[0.625rem] ${mine ? 'text-white' : 'text-slate-600'}`}>{time(m.ts)}</div>
              </div>
            </div>
          );
        })}
        {typing && (
          <div className="flex justify-start">
            <div className="rounded-2xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-600">{t('chat.typing', { name: other.name })}</div>
          </div>
        )}
        <div ref={endRef} />
      </div>

      <form onSubmit={onSubmit} className="flex items-center gap-2 border-t border-slate-200 bg-white p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={4000}
          onFocus={() => setComposing(true)}
          onBlur={() => setComposing(false)}
          aria-label={t('chat.write')}
          placeholder={t('chat.write')}
          className="min-h-[48px] min-w-0 flex-1 rounded-full border border-slate-300 bg-slate-50 px-4 placeholder:text-slate-500 focus:border-brand-400"
        />
        <button type="submit" disabled={!text.trim()} aria-label={t('chat.send')} className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-brand-500 text-white disabled:opacity-40">
          <SendIcon className="rtl:-scale-x-100" />
        </button>
      </form>

      {confirming && (
        <ConfirmUnmatch
          name={other.name}
          onCancel={() => setConfirming(false)}
          onConfirm={() => {
            unmatch(other.id);
            setConfirming(false);
            navigate('/matches', { replace: true });
          }}
        />
      )}
    </div>
  );
}
