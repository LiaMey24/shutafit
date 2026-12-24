import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Avatar } from '../components/ui';
import { useT } from '../i18n';
import { buildChatList, dayBucket } from '../matching/chatList';
import { getProfile, useApp } from '../store/useApp';

/**
 * Chats tab (Stitch "Final UI" chat list, individual chats only): avatar, name, last message and
 * time, newest conversation first. Unread counts are not shown: the app has no read state yet
 * (see docs/integration-gaps.md). Group chats do not exist yet.
 */
export default function Chats() {
  const { t, locale } = useT();
  const matches = useApp((s) => s.matches);
  const messages = useApp((s) => s.messages);
  const rows = useMemo(() => buildChatList(matches, messages), [matches, messages]);
  const now = Date.now();

  function when(ts: number): string {
    switch (dayBucket(ts, now)) {
      case 'today':
        return new Date(ts).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' });
      case 'yesterday':
        return t('chats.yesterday');
      case 'week':
        return new Date(ts).toLocaleDateString(locale, { weekday: 'short' });
      default:
        return new Date(ts).toLocaleDateString(locale, { day: 'numeric', month: 'short' });
    }
  }

  return (
    <div className="pt-5 pb-2">
      <h1 className="mb-3 px-4 ps-16 pe-14 text-2xl font-extrabold">{t('chats.title')}</h1>
      {rows.length === 0 ? (
        <div className="mx-4 rounded-3xl bg-white p-8 text-center shadow-sm ring-1 ring-slate-200">
          <div aria-hidden="true" className="text-5xl">💬</div>
          <h2 className="mt-3 font-bold">{t('chats.emptyTitle')}</h2>
          <p className="mt-1 text-sm text-slate-600">{t('chats.emptyBody')}</p>
          <Link to="/matches" className="mt-4 inline-block min-h-[44px] font-bold text-brand-600">
            {t('chats.toMatches')} <span aria-hidden="true" className="inline-block ltr:rotate-180">←</span>
          </Link>
        </div>
      ) : (
        <ul aria-label={t('chats.listLabel')} className="divide-y divide-slate-200 border-y border-slate-200 bg-white">
          {rows.map(({ profileId, last }) => {
            const p = getProfile(profileId);
            if (!p) return null;
            return (
              <li key={profileId}>
                <Link to={`/chat/${profileId}`} aria-label={t('chats.open', { name: p.name })} className="flex min-h-[72px] items-center gap-3 px-4 py-3">
                  <Avatar name={p.name} photo={p.photo} id={p.id} className="h-14 w-14 text-xl" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="truncate font-bold">{p.name}</span>
                      <time dateTime={new Date(last.ts).toISOString()} className="shrink-0 text-xs text-slate-600">{when(last.ts)}</time>
                    </div>
                    <div className="truncate text-sm text-slate-700">{last.from === 'me' ? t('chats.youPrefix') : ''}{last.text}</div>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
