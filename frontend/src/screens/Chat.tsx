import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { useMotionOff } from '../a11y/useA11y';
import { Avatar, GapItem } from '../components/ui';
import { buildInsights } from '../matching/insights';
import { matchScore } from '../matching/score';
import { getProfile, isRealUser, randomReply, useApp } from '../store/useApp';
import { CHAT_POLL_MS, refreshChat } from '../store/sync';
import type { Message } from '../types';

const EMPTY: Message[] = [];

export default function Chat() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const me = useApp((s) => s.me)!;
  const isMatch = useApp((s) => s.matches.some((m) => m.profileId === id));
  const thread = useApp((s) => s.messages[id] ?? EMPTY);
  const sendMessage = useApp((s) => s.sendMessage);
  const [text, setText] = useState('');
  const [typing, setTyping] = useState(false);
  const [showGaps, setShowGaps] = useState(true);
  const endRef = useRef<HTMLDivElement>(null);
  const motionOff = useMotionOff();
  const other = getProfile(id);
  const insights = useMemo(() => (other ? buildInsights(me, other) : null), [me, other]);

  // Real users: poll for new messages while the chat is open (no realtime). Demo profiles reply from a canned list.
  const real = isRealUser(id);
  useEffect(() => {
    if (!real || !isMatch) return;
    void refreshChat(id);
    const t = window.setInterval(() => void refreshChat(id), CHAT_POLL_MS);
    return () => window.clearInterval(t);
  }, [id, real, isMatch]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: motionOff ? 'auto' : 'smooth' });
  }, [thread.length, typing, motionOff]);

  if (!other || !isMatch || !insights) return <Navigate to="/matches" replace />;
  const hasGaps = insights.gaps.length > 0;

  function send(msg: string) {
    const t = msg.trim();
    if (!t) return;
    sendMessage(id, t);
    setText('');
    if (real) return;
    // Demo: the other side replies after a short pause.
    setTyping(true);
    setTimeout(() => {
      sendMessage(id, randomReply(hasGaps), id);
      setTyping(false);
    }, 1400);
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    send(text);
  }

  const time = (ts: number) => new Date(ts).toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' });

  return (
    <div className="flex h-[calc(100dvh-var(--save-banner,0px))] flex-col">
      <header className="flex items-center gap-3 border-b border-slate-200 bg-white py-3 ps-16 pe-14">
        <button type="button" onClick={() => navigate('/matches')} className="px-1 text-xl text-slate-600" aria-label="חזרה להתאמות">
          <span aria-hidden="true">→</span>
        </button>
        <Link to={`/profile/${id}`} className="flex flex-1 items-center gap-3">
          <Avatar photo={other.photo} id={other.id} className="h-10 w-10" />
          <div>
            <h1 className="font-bold">{other.name}</h1>
            <div className="text-xs text-slate-600">{matchScore(me, other).total}% התאמה · לפרופיל</div>
          </div>
        </Link>
      </header>

      {insights.gaps.length > 0 && (
        <div className="border-b border-amber-100 bg-amber-50 px-4 py-2.5">
          <button
            type="button"
            aria-expanded={showGaps}
            aria-controls="chat-gaps"
            onClick={() => setShowGaps(!showGaps)}
            className="flex w-full items-center justify-between text-sm font-bold text-amber-800"
          >
            <span>
              <span aria-hidden="true">⚡ </span>כדאי לתאם ציפיות לגבי {insights.gaps.length} נושאים
            </span>
            <span aria-hidden="true">{showGaps ? '▲' : '▼'}</span>
          </button>
          {showGaps && (
            <div id="chat-gaps">
              <ul className="mt-2 space-y-1 text-amber-900">
                {insights.gaps.map((g) => (
                  <GapItem key={g.topic} gap={g} otherName={other.name} />
                ))}
              </ul>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {insights.gaps.map((g) => (
                  <button
                    key={g.topic}
                    type="button"
                    onClick={() => send(`היי! ראיתי שיש בינינו פער ב${g.topic}. איך את/ה רואה את זה?`)}
                    className="rounded-full border border-amber-300 bg-white px-2.5 py-1 text-xs text-amber-800"
                  >
                    לשאול על {g.topic}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      <div role="log" aria-live="polite" aria-label={`הודעות בשיחה עם ${other.name}`} className="flex-1 space-y-2 overflow-y-auto px-4 py-4">
        {thread.length === 0 && (
          <p className="py-8 text-center text-sm text-slate-600">
            זו תחילת השיחה שלכם.{' '}
            {insights.gaps.length > 0 ? 'אפשר לפתוח באחד הנושאים למעלה.' : 'אין ביניכם פערים משמעותיים, אז אפשר פשוט להגיד שלום 👋'}
          </p>
        )}
        {thread.map((m) => {
          const mine = m.from === 'me';
          return (
            <div key={m.id} className={`flex ${mine ? 'justify-start' : 'justify-end'}`}>
              <div className={`max-w-[78%] rounded-2xl px-3.5 py-2 text-sm ${mine ? 'rounded-es-md bg-brand-500 text-white' : 'rounded-ee-md bg-white text-slate-800 shadow-sm'}`}>
                <span className="sr-only">{mine ? 'את/ה: ' : `${other.name}: `}</span>
                {m.text}
                <div className={`mt-0.5 text-[0.625rem] ${mine ? 'text-white' : 'text-slate-500'}`}>{time(m.ts)}</div>
              </div>
            </div>
          );
        })}
        {typing && (
          <div className="flex justify-end">
            <div className="rounded-2xl bg-white px-3.5 py-2 text-sm text-slate-600 shadow-sm">{other.name} מקליד/ה…</div>
          </div>
        )}
        <div ref={endRef} />
      </div>

      <form onSubmit={onSubmit} className="flex gap-2 border-t border-slate-200 bg-white p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={4000}
          aria-label="כתיבת הודעה"
          placeholder="כתיבת הודעה…"
          className="min-w-0 flex-1 rounded-full border border-slate-300 bg-slate-50 px-4 py-2.5 placeholder:text-slate-500 focus:border-brand-400"
        />
        <button type="submit" disabled={!text.trim()} className="rounded-full bg-brand-500 px-5 font-bold text-white disabled:opacity-40">
          שליחה
        </button>
      </form>
    </div>
  );
}
