import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ArrowIcon } from '../components/icons';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { Avatar, ScoreRing, Section } from '../components/ui';
import { cloudConfigured } from '../lib/neon';
import { groupCompatibility, MAX_GROUP_SIZE } from '../matching/group';
import { cloudUser } from '../store/cloud';
import { getProfile, useApp } from '../store/useApp';
import { inviteMember, leaveGroup, refreshGroupChat, sendGroupMessage, useGroups, type GroupMessage } from '../store/useGroups';
import { CHAT_POLL_MS } from '../store/sync';
import type { Profile } from '../types';

const EMPTY: GroupMessage[] = [];

export default function GroupDetail() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const me = useApp((s) => s.me)!;
  const matches = useApp((s) => s.matches);
  const loaded = useGroups((s) => s.loaded);
  const group = useGroups((s) => s.groups.find((g) => g.id === id));
  const thread = useGroups((s) => s.messages[id] ?? EMPTY);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const logRef = useRef<HTMLDivElement>(null);
  const uid = cloudUser();
  const joined = group?.members.some((m) => m.profileId === uid && m.status === 'accepted') ?? false;

  useEffect(() => {
    if (!joined) return;
    void refreshGroupChat(id);
    const t = window.setInterval(() => void refreshGroupChat(id), CHAT_POLL_MS);
    return () => window.clearInterval(t);
  }, [id, joined]);

  useEffect(() => {
    // Scroll the chat box only: scrollIntoView would also move the page away from the members and scores.
    const log = logRef.current;
    if (log) log.scrollTop = log.scrollHeight;
  }, [thread.length]);

  if (!cloudConfigured) return <Navigate to="/groups" replace />;
  if (!loaded) return <p role="status" className="p-8 text-center text-slate-700">טוען...</p>;
  if (!group || !joined) return <Navigate to="/groups" replace />;

  const profileOf = (pid: string): Profile | undefined => (pid === uid ? me : getProfile(pid));
  const accepted = group.members.filter((m) => m.status === 'accepted').flatMap((m) => profileOf(m.profileId) ?? []);
  const { score, pairs, house } = groupCompatibility(accepted);
  const nameOf = (p: Profile) => (p === me ? 'את/ה' : p.name);
  const invitable = matches
    .map((m) => m.profileId)
    .filter((pid) => !group.members.some((m) => m.profileId === pid))
    .flatMap((pid) => getProfile(pid) ?? []);

  async function run(action: () => Promise<unknown>) {
    // One action at a time: a double tap must not send a message or an invitation twice.
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await action();
    } catch {
      setError('הפעולה לא הצליחה. כדאי לנסות שוב.');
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
        <button type="button" onClick={() => navigate('/groups')} className="flex min-h-[44px] min-w-[44px] items-center justify-center text-slate-600" aria-label="חזרה לקבוצות">
          <ArrowIcon width={22} height={22} className="ltr:rotate-180" />
        </button>
        <h1 className="flex-1 text-2xl font-extrabold">{group.name}</h1>
        {score !== null && <ScoreRing score={score} />}
      </div>
      <p role="alert" className="text-sm font-semibold text-coral-700 empty:hidden">{error}</p>

      <Section title="חברי הקבוצה">
        <ul className="space-y-2">
          {group.members.map((m) => {
            const p = profileOf(m.profileId);
            return (
              <li key={m.profileId} className="flex items-center gap-2 text-sm">
                <Avatar photo={p?.photo} id={m.profileId} className="h-9 w-9" />
                <span className="font-medium">{p ? p.name : 'משתמש/ת'}</span>
                {m.status === 'invited' && <span className="rounded-full bg-amber-50 px-2 text-xs text-amber-800">ממתין/ה לאישור</span>}
              </li>
            );
          })}
        </ul>
        {invitable.length > 0 && group.members.length < MAX_GROUP_SIZE && (
          <div className="mt-3 flex flex-wrap gap-2">
            {invitable.map((p) => (
              <button key={p.id} type="button" disabled={busy} onClick={() => void run(() => inviteMember(id, p.id))} className="rounded-full border border-brand-500 px-3 py-1 text-xs font-semibold text-brand-600">
                הזמנת {p.name}
              </button>
            ))}
          </div>
        )}
      </Section>

      {pairs.length > 0 && (
        <Section title="התאמה בין כל החברים">
          <ul className="space-y-2 text-sm">
            {pairs.map((p) => (
              <li key={`${p.a.id}-${p.b.id}`}>
                <b className="font-medium">{nameOf(p.a)} + {nameOf(p.b)}: {p.score}%</b>
                {p.clashes.length > 0 && <div className="text-coral-700">תנאי סף מתנגשים: {p.clashes.join(', ')}</div>}
                {p.gapTopics.length > 0 && <div className="text-amber-800">לתאם: {p.gapTopics.join(', ')}</div>}
              </li>
            ))}
          </ul>
        </Section>
      )}

      <Section title="פרופיל הבית (ממוצע החברים)">
        <ul className="space-y-1 text-sm">
          {house.map((h) => (
            <li key={h.key}>
              <b className="font-medium">{h.topic}:</b> {h.level}
            </li>
          ))}
        </ul>
      </Section>

      <Section title="צ׳אט קבוצתי">
        <div ref={logRef} tabIndex={0} role="log" aria-live="polite" aria-label={`הודעות בקבוצה ${group.name}`} className="max-h-72 space-y-2 overflow-y-auto">
          {thread.length === 0 && <p className="text-sm text-slate-600">עוד אין הודעות.</p>}
          {thread.map((m) => (
            <div key={m.id} className={`rounded-2xl px-3 py-2 text-sm ${m.senderId === uid ? 'bg-brand-500 text-white' : 'bg-slate-100 text-slate-800'}`}>
              <b className="block text-xs">{m.senderId === uid ? 'את/ה' : (getProfile(m.senderId)?.name ?? 'משתמש/ת')}</b>
              {m.text}
            </div>
          ))}
        </div>
        <form onSubmit={onSubmit} className="mt-3 flex gap-2">
          <input value={text} onChange={(e) => setText(e.target.value)} maxLength={4000} aria-label="הודעה לקבוצה" placeholder="הודעה לקבוצה…" className="min-w-0 flex-1 rounded-full border border-slate-300 bg-slate-50 px-4 py-2" />
          <button type="submit" disabled={busy || !text.trim()} className="rounded-full bg-brand-500 px-5 font-bold text-white disabled:opacity-40">
            שליחה
          </button>
        </form>
      </Section>

      <button type="button" onClick={() => window.confirm(`לעזוב את הקבוצה ${group.name}?`) && void run(() => leaveGroup(id))} className="w-full rounded-xl bg-slate-100 py-2 text-sm font-semibold text-coral-700">
        עזיבת הקבוצה
      </button>
      <p className="text-center text-xs text-slate-500">
        <Link to="/matches" className="underline">להתאמות שלי</Link>
      </p>
    </div>
  );
}
