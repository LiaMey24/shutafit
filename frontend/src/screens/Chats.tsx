import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Avatar, PageTitle } from '../components/ui';
import { useT } from '../i18n';
import { buildChatList, dayBucket, searchChats } from '../matching/chatList';
import { getProfile, useApp } from '../store/useApp';
import { ArrowIcon, MessageIcon, NoResultsIcon } from '../components/icons';

/**
 * Chats tab (Stitch "Final UI" chat list, individual chats only): avatar, name, last message and
 * time, newest conversation first, with a search by participant name. Unread counts are NOT shown: the app has
 * no read state anywhere (no per-message or per-conversation read marker, locally or in the database), so any
 * counter would be invented. Needed backend work: docs/chats-unread-status.md. Group chats do not exist yet.
 */
export default function Chats() {
  const { t, locale } = useT();
  const matches = useApp((s) => s.matches);
  const messages = useApp((s) => s.messages);
  const all = useMemo(() => buildChatList(matches, messages), [matches, messages]);
  const [query, setQuery] = useState('');
  const rows = useMemo(() => searchChats(all, query, (id) => getProfile(id)?.name), [all, query]);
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
    <div className="pb-2">
      <PageTitle>{t('chats.title')}</PageTitle>
      {all.length > 0 && (
        <div className="mb-3 px-4">
          <input
            type="search"
            aria-label={t('chats.searchLabel')}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('chats.searchPlaceholder')}
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
          />
        </div>
      )}
      {all.length > 0 && rows.length === 0 ? (
        <div role="status" className="mx-4 rounded-3xl bg-white p-6 text-center shadow-sm ring-1 ring-slate-200">
          <NoResultsIcon size={40} className="mx-auto text-brand-500" />
          <p className="mt-3 font-bold">{t('chats.noSearchTitle')}</p>
          <p className="mt-1 text-sm text-slate-600">{t('chats.noSearchBody')}</p>
          <button type="button" onClick={() => setQuery('')} className="mt-3 min-h-[44px] font-bold text-brand-600">{t('matches.clearSearch')}</button>
        </div>
      ) : rows.length === 0 ? (
        <div className="mx-4 rounded-3xl bg-white p-8 text-center shadow-sm ring-1 ring-slate-200">
          <MessageIcon size={44} className="mx-auto text-brand-500" />
          <h2 className="mt-3 font-bold">{t('chats.emptyTitle')}</h2>
          <p className="mt-1 text-sm text-slate-600">{t('chats.emptyBody')}</p>
          <Link to="/matches" className="mt-4 inline-block min-h-[44px] font-bold text-brand-600">
            {t('chats.toMatches')} <ArrowIcon width={16} height={16} className="inline-block align-[-3px] rtl:rotate-180" />
          </Link>
        </div>
      ) : (
        <ul aria-label={t('chats.listLabel')} className="divide-y divide-slate-200 border-y border-slate-200 bg-white">
          {rows.map(({ profileId, last }) => {
            const p = getProfile(profileId);
            if (!p) return null;
            return (
              <li key={profileId}>
                <Link to={`/chat/${profileId}`} aria-label={t('chats.open', { name: p.name })} className="flex min-h-[72px] items-center gap-3 py-3 ps-4">
                  <Avatar name={p.name} photo={p.photo} id={p.id} className="h-14 w-14 text-xl" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="truncate font-bold"><bdi>{p.name}</bdi></span>
                      <time dateTime={new Date(last.ts).toISOString()} className="shrink-0 text-xs text-slate-600">{when(last.ts)}</time>
                    </div>
                    <div className="truncate text-sm text-slate-700">{last.from === 'me' ? t('chats.youPrefix') : ''}<bdi>{last.text}</bdi></div>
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
