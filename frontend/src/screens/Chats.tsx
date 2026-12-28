import { useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { GroupMatchList, useGroupMatches, type GroupMatch } from '../components/GroupCards';
import { Avatar, PageTitle } from '../components/ui';
import { createGroup, groupUser, type Group } from '../store/useGroups';
import { buildGroupChatList, pendingInvites, searchGroupChats } from '../matching/groupChats';
import { useT } from '../i18n';
import { buildChatList, dayBucket, searchChats } from '../matching/chatList';
import { getProfile, useApp } from '../store/useApp';
import { useNamedGroups } from '../store/useNamedGroups';
import { ArrowIcon, MessageIcon, NoResultsIcon, GroupIcon } from '../components/icons';

type Tab = 'private' | 'group';

// Same pill style as the filter tabs on Matches.
const chip = (active: boolean) =>
  `min-h-[36px] rounded-full border px-3.5 py-1 text-xs font-semibold transition ${active ? 'border-brand-500 bg-brand-500 text-white' : 'border-slate-300 bg-slate-100 text-slate-700'}`;

/** Group matches that have no group yet, each with a button that opens one and invites everyone in it. */
function StartGroupChats() {
  const { t } = useT();
  const navigate = useNavigate();
  const items = useGroupMatches().filter((i) => !i.group);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function start({ members }: GroupMatch) {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      // A chat that is still locked sends on to the group screen, which says why.
      navigate(`/groups/${await createGroup(members.map((p) => p.id))}/chat`);
    } catch {
      setError(t('groups.error'));
      setBusy(false);
    }
  }

  return (
    <>
      <p role="alert" className="px-4 text-sm font-semibold text-coral-700 empty:hidden">{error}</p>
      {items.length > 0 && (
        <section className="mb-4 px-4">
          <h2 className="mb-2 font-bold">{t('chats.startGroupTitle')}</h2>
          <GroupMatchList
            items={items}
            action={(item, names) => (
              <button type="button" disabled={busy} onClick={() => void start(item)} aria-label={t('chats.startGroupWith', { names })} className="min-h-[44px] w-full rounded-xl bg-brand-600 px-3 text-sm font-bold text-white disabled:opacity-40">
                {t('chats.startGroup')}
              </button>
            )}
          />
        </section>
      )}
    </>
  );
}

/** The Group chats tab: groups I have joined (membership and consent come from the database), latest activity first. */
export function GroupChats({ groups, myId, when }: { groups: Group[]; myId: string | null; when: (ts: number) => string }) {
  const { t, tp } = useT();
  const [groupQuery, setGroupQuery] = useState('');
  // Only conversations that have started, like the private tab.
  const allGroups = useMemo(() => buildGroupChatList(groups, myId).filter((r) => r.group.last), [groups, myId]);
  const groupRows = useMemo(() => searchGroupChats(allGroups, groupQuery), [allGroups, groupQuery]);
  const invites = pendingInvites(groups, myId);
  return (
    <>
          {invites > 0 && (
            <Link to="/groups" className="mx-4 mb-3 flex min-h-[44px] items-center justify-between gap-2 rounded-2xl border border-brand-200 bg-brand-50 px-4 py-2 text-sm font-semibold text-brand-700">
              <span>{tp('chats.invites', invites)}</span>
              <ArrowIcon width={16} height={16} className="shrink-0 rtl:rotate-180" />
            </Link>
          )}
          {allGroups.length > 0 && (
            <div className="mb-3 px-4">
              <input
                type="search"
                aria-label={t('chats.groupSearchLabel')}
                value={groupQuery}
                onChange={(e) => setGroupQuery(e.target.value)}
                placeholder={t('chats.groupSearchPlaceholder')}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
              />
            </div>
          )}
          {allGroups.length > 0 && groupRows.length === 0 ? (
            <div role="status" className="mx-4 rounded-3xl bg-white p-6 text-center shadow-sm ring-1 ring-slate-200">
              <NoResultsIcon size={40} className="mx-auto text-brand-500" />
              <p className="mt-3 font-bold">{t('chats.noGroupSearchTitle')}</p>
              <p className="mt-1 text-sm text-slate-600">{t('chats.noGroupSearchBody')}</p>
              <button type="button" onClick={() => setGroupQuery('')} className="mt-3 min-h-[44px] font-bold text-brand-600">{t('matches.clearSearch')}</button>
            </div>
          ) : (
            <>
              {/* The same window as the private tab, until a group conversation has a message. */}
              {allGroups.length === 0 && (
                <div className="mx-4 mb-3 rounded-3xl bg-white p-8 text-center shadow-sm ring-1 ring-slate-200">
                  <MessageIcon size={44} className="mx-auto text-brand-500" />
                  <h2 className="mt-3 font-bold">{t('chats.emptyTitle')}</h2>
                  <p className="mt-1 text-sm text-slate-600">{t('chats.emptyBody')}</p>
                  <Link to="/matches" state={{ showGroups: true }} className="mt-4 inline-block min-h-[44px] font-bold text-brand-600">
                    {t('chats.toMatches')} <ArrowIcon width={16} height={16} className="inline-block align-[-3px] rtl:rotate-180" />
                  </Link>
                </div>
              )}
              {groupRows.length > 0 && (
                <ul aria-label={t('chats.groupListLabel')} className="divide-y divide-slate-200 border-y border-slate-200 bg-white">
                  {groupRows.map(({ group, activity }) => {
                    const sender = group.last ? (group.last.senderId === myId ? t('chats.youPrefix') : `${getProfile(group.last.senderId)?.name ?? ''}: `) : '';
                    return (
                      <li key={group.id}>
                        <Link to={`/groups/${group.id}/chat`} aria-label={t('chats.openGroup', { name: group.name })} className="flex min-h-[72px] items-center gap-3 py-3 ps-4 pe-4">
                          <span aria-hidden="true" className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-brand-100 text-brand-600"><GroupIcon size={26} /></span>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-baseline justify-between gap-2">
                              <span className="truncate font-bold"><bdi>{group.name}</bdi></span>
                              <time dateTime={new Date(activity).toISOString()} className="shrink-0 text-xs text-slate-600">{when(activity)}</time>
                            </div>
                            <div className="truncate text-sm text-slate-700">
                              {sender}<bdi>{group.last?.text}</bdi>
                            </div>
                          </div>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}
              <Link to="/groups" className="mx-4 mt-3 inline-flex min-h-[44px] items-center gap-1 font-bold text-brand-600">
                {t('chats.manageGroups')} <ArrowIcon width={16} height={16} className="rtl:rotate-180" />
              </Link>
            </>
          )}
    </>
  );
}

/**
 * Chats tab (Stitch "Final UI" chat list, individual chats only): avatar, name, last message and
 * time, newest conversation first, with a search by participant name. Unread counts are NOT shown: the app has
 * no read state anywhere (no per-message or per-conversation read marker, locally or in the database), so any
 * counter would be invented. Needed backend work: docs/chats-unread-status.md.
 *
 * Two tabs under the heading: Private chats (default, the existing mutual-match conversations) and Group chats (only groups
 * I have joined; invitations are answered on /groups). Each tab has its own search, order (latest activity first) and empty state.
 */
export default function Chats({ initialTab = 'private' }: { initialTab?: Tab } = {}) {
  const { t, tp, locale } = useT();
  const matches = useApp((s) => s.matches);
  const messages = useApp((s) => s.messages);
  const all = useMemo(() => buildChatList(matches, messages), [matches, messages]);
  // The group match cards on Matches land straight on the group tab.
  const asked = (useLocation().state as { tab?: Tab } | null)?.tab;
  const [tab, setTab] = useState<Tab>(asked ?? initialTab);
  const navigate = useNavigate();
  // Also kept in the history entry, so the back arrow of a conversation returns to the tab it was opened from.
  function choose(next: Tab) {
    setTab(next);
    navigate('.', { replace: true, state: { tab: next } });
  }
  const [query, setQuery] = useState('');
  const rows = useMemo(() => searchChats(all, query, (id) => getProfile(id)?.name), [all, query]);
  const groups = useNamedGroups();
  const myId = groupUser();
  const invites = pendingInvites(groups, myId);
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
      <div role="group" aria-label={t('chats.tabsLabel')} className="mb-3 flex gap-2 px-4">
        <button type="button" onClick={() => choose('private')} aria-pressed={tab === 'private'} className={chip(tab === 'private')}>{t('chats.tabPrivate')}</button>
        <button type="button" onClick={() => choose('group')} aria-pressed={tab === 'group'} className={chip(tab === 'group')}>
          {t('chats.tabGroup')}
          {invites > 0 && <span className="ms-1.5 rounded-full bg-coral-700 px-1.5 text-[0.625rem] font-bold leading-4 text-white">{invites}<span className="sr-only"> {tp('chats.invites', invites)}</span></span>}
        </button>
      </div>
      {tab === 'private' ? (
      <>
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
          <Link to="/matches" state={{ personalOnly: true }} className="mt-4 inline-block min-h-[44px] font-bold text-brand-600">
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
                <Link to={`/chat/${profileId}`} aria-label={t('chats.open', { name: p.name })} className="flex min-h-[72px] items-center gap-3 py-3 ps-4 pe-4">
                  <Avatar photo={p.photo} id={p.id} className="h-14 w-14 text-xl" />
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
      </>
      ) : (
        <>
          <StartGroupChats />
          <GroupChats groups={groups} myId={myId} when={when} />
        </>
      )}
    </div>
  );
}
