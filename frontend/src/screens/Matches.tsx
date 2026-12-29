import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { areaLabel } from '../data/areas';
import { Avatar, PageTitle, ScoreRing } from '../components/ui';
import { ArrowIcon, ChatIcon, MatchesIcon, NoResultsIcon } from '../components/icons';
import { GroupMatchList, useGroupMatches, type GroupMatch } from '../components/GroupCards';
import ConfirmUnmatch from '../components/ConfirmUnmatch';
import OptionsMenu from '../components/OptionsMenu';
import GenderBadge from '../components/GenderBadge';
import { useT } from '../i18n';
import { filterGroupMatches, filterMatches, isNewMatch, matchDateLabel, sortMatches, type MatchFilter, type MatchSort, type MatchRow } from '../matching/matchList';
import { matchPercent } from '../matching/preferences';
import FilterSheet from '../components/FilterSheet';
import SearchBar from '../components/SearchBar';
import SortMenu, { type SortOption } from '../components/SortMenu';
import { EMPTY_FILTERS, isEmptyFilters, matchesSearch, type SearchFilters } from '../matching/searchFilters';
import { getProfile, useApp } from '../store/useApp';
import { createGroup, refreshGroups } from '../store/useGroups';
import { formatShekel } from '../data/format';

const chip = (active: boolean) =>
  `min-h-[36px] rounded-full border px-3.5 py-1 text-xs font-semibold transition ${active ? 'border-brand-500 bg-brand-500 text-white' : 'border-slate-300 bg-slate-100 text-slate-700'}`;

/**
 * Matches (Stitch "Final UI" matches screen, individual matches only): photo, name and age, match
 * percentage, area and budget, a chat button and an options menu per match, plus search, filters,
 * "new / no chat yet" tabs, sorting and unmatch. Groups have their own tab (Groups.tsx).
 */
export default function Matches() {
  const { t, lang, locale } = useT();
  const navigate = useNavigate();
  const me = useApp((s) => s.me)!;
  const matches = useApp((s) => s.matches);
  const messages = useApp((s) => s.messages);
  const unmatch = useApp((s) => s.unmatch);
  const markMatchesSeen = useApp((s) => s.markMatchesSeen);
  const [sort, setSort] = useState<MatchSort>('newest');
  const [filter, setFilter] = useState<MatchFilter>('all');
  const [confirmId, setConfirmId] = useState<string | null>(null);
  // Matches has its own search and filters. It never reads the Discover filters, so those cannot hide an existing match.
  const [filters, setFilters] = useState<SearchFilters>(EMPTY_FILTERS);
  const [sheetOpen, setSheetOpen] = useState(false);
  const groupItems = useGroupMatches();
  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState('');

  // A group match without a group yet: opens one, inviting everyone in it, and shows its screen.
  async function openNewGroup({ members }: GroupMatch) {
    if (starting) return;
    setStarting(true);
    setStartError('');
    try {
      navigate(`/groups/${await createGroup(members.map((p) => p.id))}`);
    } catch {
      setStartError(t('groups.error'));
      setStarting(false);
    }
  }
  // Coming from an empty chats window: only that kind of match, under its heading, without search, tabs or sorting
  // (group matches only if there are any). The Matches tab itself shows everything.
  const { showGroups, personalOnly } = (useLocation().state ?? {}) as { showGroups?: boolean; personalOnly?: boolean };
  const onlyGroups = !!showGroups && groupItems.length > 0;
  const focused = onlyGroups || !!personalOnly;

  // A new match can complete a group match: ask again when the list changes.
  useEffect(() => {
    void refreshGroups();
  }, [matches]);

  const SORTS: SortOption<MatchSort>[] = [
    { id: 'newest', label: t('matches.sortNewest') },
    { id: 'oldest', label: t('matches.sortOldest') },
    { id: 'score', label: t('matches.sortScore') },
    { id: 'name', label: t('matches.sortName') },
  ];
  const FILTERS: { id: MatchFilter; label: string }[] = [
    { id: 'all', label: t('matches.filterAll') },
    { id: 'new', label: t('matches.filterNew') },
    { id: 'noChat', label: t('matches.filterNoChat') },
  ];

  const rows: MatchRow[] = matches.flatMap((match) => {
    const p = getProfile(match.profileId);
    return p ? [{ match, score: matchPercent(me, p), messages: messages[p.id] ?? [], name: p.name }] : [];
  });
  const now = Date.now();
  const visible = sortMatches(filterMatches(rows, filter, now), sort, locale).filter((r) => matchesSearch(getProfile(r.match.profileId)!, filters));
  const confirming = confirmId ? getProfile(confirmId) : undefined;

  // Opening Matches marks the matches as seen (clears the bottom-nav counter). The 48 hour "New" label is unaffected.
  useEffect(() => {
    markMatchesSeen();
  }, [matches, markMatchesSeen]);

  const searching = !isEmptyFilters(filters, 'matches');
  // The search and its filters describe one person, so group matches step aside while they are on.
  const shownGroups = personalOnly ? [] : onlyGroups ? groupItems : searching ? [] : filterGroupMatches(groupItems, filter);
  const empty = searching
    ? { icon: <NoResultsIcon size={40} className="mx-auto text-brand-500" />, title: t('matches.emptySearchTitle'), body: t('matches.emptySearchBody'), action: t('matches.clearSearch'), run: () => setFilters(EMPTY_FILTERS) }
    : filter === 'new'
      ? { icon: <MatchesIcon size={40} className="mx-auto text-brand-500" />, title: t('matches.emptyNewTitle'), body: t('matches.emptyNewBody'), action: t('matches.showAll'), run: () => setFilter('all') }
      : { icon: <ChatIcon width={40} height={40} className="mx-auto text-brand-500" />, title: t('matches.emptyNoChatTitle'), body: t('matches.emptyNoChatBody'), action: t('matches.showAll'), run: () => setFilter('all') };

  return (
    <div className="pb-4">
      <PageTitle>{t('matches.title')}</PageTitle>
      <div className="px-4">
      <p className="mb-4 text-sm text-slate-600">{t('matches.subtitle')}</p>
      {focused && (
        // The same page without the state that narrows it.
        <Link to="/matches" className="mb-4 inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-brand-200 bg-brand-100 px-4 text-sm font-bold text-brand-700">
          <ArrowIcon width={16} height={16} className="ltr:rotate-180" /> {t('matches.allMatches')}
        </Link>
      )}

      {matches.length === 0 ? (
        <div className="rounded-3xl bg-white p-8 text-center shadow-sm ring-1 ring-slate-200">
          <MatchesIcon size={44} className="mx-auto text-brand-500" />
          <p className="mt-3 text-slate-600">{t('matches.emptyText')}</p>
          <Link to="/discover" className="mt-4 inline-flex min-h-[44px] items-center font-bold text-brand-600">
            {t('matches.discover')} <ArrowIcon width={16} height={16} className="inline-block align-[-3px] rtl:rotate-180" />
          </Link>
        </div>
      ) : (
        <>
          {!focused && (
            <>
              <div className="mb-2">
                <SearchBar scope="matches" filters={filters} onChange={setFilters} onOpenFilters={() => setSheetOpen(true)} />
              </div>
              <div role="group" aria-label={t('matches.title')} className="mb-2 flex flex-wrap gap-2">
                {FILTERS.map((f) => (
                  <button key={f.id} type="button" onClick={() => setFilter(f.id)} className={chip(filter === f.id)} aria-pressed={filter === f.id}>
                    {f.label}
                  </button>
                ))}
              </div>
              <div className="mb-3">
                <SortMenu label={t('matches.sortLabel')} options={SORTS} value={sort} onChange={setSort} />
              </div>
            </>
          )}

          {!focused && visible.length === 0 && shownGroups.length === 0 && (
            <div role="status" className="rounded-3xl bg-white p-6 text-center shadow-sm ring-1 ring-slate-200">
              {empty.icon}
              <p className="mt-3 font-bold">{empty.title}</p>
              <p className="mt-1 text-sm text-slate-600">{empty.body}</p>
              <button type="button" onClick={empty.run} className="mt-3 min-h-[44px] font-bold text-brand-600">{empty.action}</button>
            </div>
          )}

          {shownGroups.length > 0 && (
            <section className="mb-5">
              <h2 className="mb-2 font-bold">{t('matches.groupTitle')}</h2>
              <p role="alert" className="text-sm font-semibold text-coral-700 empty:hidden">{startError}</p>
              <GroupMatchList
                items={shownGroups}
                action={(item) => {
                  const style = 'flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl border border-brand-200 bg-brand-100 px-3 text-sm font-bold text-brand-700 disabled:opacity-40';
                  return item.group ? (
                    <Link to={`/groups/${item.group.id}`} className={style}>
                      <ChatIcon width={18} height={18} /> {t('matches.openGroup')}
                    </Link>
                  ) : (
                    <button type="button" disabled={starting} onClick={() => void openNewGroup(item)} className={style}>
                      <ChatIcon width={18} height={18} /> {t('matches.openGroup')}
                    </button>
                  );
                }}
              />
              {!onlyGroups && visible.length > 0 && <h2 className="mt-5 font-bold">{t('matches.personalTitle')}</h2>}
            </section>
          )}

          {personalOnly && <h2 className="mb-2 font-bold">{t('matches.personalTitle')}</h2>}
          <ul className="space-y-3">
            {!onlyGroups && (personalOnly ? sortMatches(rows, 'newest', locale) : visible).map(({ match, score, messages: thread }) => {
              const p = getProfile(match.profileId)!;
              const last = thread[thread.length - 1];
              const area = areaLabel(p.filters.areas[0] ?? '', lang);
              return (
                <li
                  key={p.id}
                  // The whole card opens the full profile; clicks on the chat link, the options menu and its items are left alone.
                  onClick={(e) => {
                    if (!(e.target as HTMLElement).closest('a, button, [role="menu"]')) navigate(`/profile/${p.id}`);
                  }}
                  className="cursor-pointer rounded-2xl border border-slate-200 bg-white p-3 shadow-sm"
                >
                  <div className="flex items-center gap-3">
                    <Link to={`/profile/${p.id}`} aria-label={`${t('matches.fullProfile')}: ${p.name}`} className="relative shrink-0">
                      <Avatar photo={p.photo} id={p.id} className="h-16 w-16" />
                      {/* Same ring and colour tiers as Discover (ScoreRing / scoreColor). */}
                      <span className="absolute -bottom-1.5 -end-1.5 rounded-full bg-white p-0.5 shadow dark:bg-[#1c1f30]">
                        <ScoreRing score={score} size={36} />
                      </span>
                    </Link>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <h2 className="font-bold">
                          <Link to={`/profile/${p.id}`} className="break-words"><bdi>{p.name}</bdi>, {p.age}<GenderBadge gender={p.gender} /></Link>
                        </h2>
                        {isNewMatch(match.createdAt, now) && <span className="rounded-full bg-brand-50 px-2 py-0.5 text-[11px] font-semibold text-brand-700">{t('matches.newBadge')}</span>}
                      </div>
                      <div className="text-xs text-slate-600">
                        {area} · {t('matches.upTo', { amount: formatShekel(p.filters.maxBudget, locale) })}
                      </div>
                      <time dateTime={new Date(match.createdAt).toISOString()} className="block text-[11px] text-slate-500">{matchDateLabel(match.createdAt, now, locale)}</time>
                      {last ? (
                        <div className="truncate text-sm text-slate-700">{last.from === 'me' ? t('matches.you') : ''}<bdi>{last.text}</bdi></div>
                      ) : (
                        <div className="text-sm font-medium text-brand-600">{t('matches.sayHi')}</div>
                      )}
                    </div>
                    <div className="flex shrink-0 flex-col items-center gap-1">
                      <Link
                        to={`/chat/${p.id}`}
                        aria-label={t('matches.chatWith', { name: p.name })}
                        className="flex min-h-[44px] items-center gap-1.5 rounded-xl border border-brand-200 bg-brand-100 px-3 text-sm font-bold text-brand-700"
                      >
                        <ChatIcon width={18} height={18} /> {t('matches.chat')}
                      </Link>
                      <OptionsMenu
                        label={t('matches.options', { name: p.name })}
                        items={[
                          { label: t('matches.fullProfile'), onSelect: () => navigate(`/profile/${p.id}`) },
                          { label: t('matches.unmatch'), danger: true, onSelect: () => setConfirmId(p.id) },
                        ]}
                      />
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}

      </div>

      {sheetOpen && <FilterSheet scope="matches" filters={filters} onChange={setFilters} count={visible.length} onClose={() => setSheetOpen(false)} />}

      {confirming && (
        <ConfirmUnmatch name={confirming.name} onCancel={() => setConfirmId(null)} onConfirm={() => { unmatch(confirming.id); setConfirmId(null); }} />
      )}
    </div>
  );
}
