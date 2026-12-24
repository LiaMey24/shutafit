import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AREAS } from '../data/questions';
import { Avatar } from '../components/ui';
import { ChatIcon } from '../components/icons';
import ConfirmUnmatch from '../components/ConfirmUnmatch';
import OptionsMenu from '../components/OptionsMenu';
import { useT } from '../i18n';
import { optionLabel } from '../i18n/labels';
import { buildInsights } from '../matching/insights';
import { filterMatches, sortMatches, type MatchFilter, type MatchSort, type MatchRow } from '../matching/matchList';
import { matchScore } from '../matching/score';
import FilterSheet from '../components/FilterSheet';
import SearchBar from '../components/SearchBar';
import { matchesSearch } from '../matching/searchFilters';
import { useFilters } from '../store/useFilters';
import { getProfile, useApp } from '../store/useApp';

const chip = (active: boolean) =>
  `min-h-[36px] rounded-full border px-3.5 py-1 text-xs font-semibold transition ${active ? 'border-brand-500 bg-brand-500 text-white' : 'border-slate-300 bg-slate-100 text-slate-700'}`;

/**
 * Matches (Stitch "Final UI" matches screen, individual matches only): photo, name and age, match
 * percentage, area and budget, a chat button and an options menu per match. The existing search,
 * filters, "new / chatting" chips, sorting and unmatch are kept. Groups, the Three-way FIT
 * suggestion and "create group" are not built (no group data yet, see docs/integration-gaps.md).
 */
export default function Matches() {
  const { t, lang, locale } = useT();
  const navigate = useNavigate();
  const me = useApp((s) => s.me)!;
  const matches = useApp((s) => s.matches);
  const messages = useApp((s) => s.messages);
  const unmatch = useApp((s) => s.unmatch);
  const [sort, setSort] = useState<MatchSort>('newest');
  const [filter, setFilter] = useState<MatchFilter>('all');
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const filters = useFilters((s) => s.filters);
  const setFilters = useFilters((s) => s.set);
  const [sheetOpen, setSheetOpen] = useState(false);

  const SORTS: { id: MatchSort; label: string }[] = [
    { id: 'newest', label: t('matches.sortNewest') },
    { id: 'score', label: t('matches.sortScore') },
  ];
  const FILTERS: { id: MatchFilter; label: string }[] = [
    { id: 'all', label: t('matches.filterAll') },
    { id: 'new', label: t('matches.filterNew') },
    { id: 'chatting', label: t('matches.filterChatting') },
  ];

  const rows: MatchRow[] = matches.flatMap((match) => {
    const p = getProfile(match.profileId);
    return p ? [{ match, score: matchScore(me, p).total, messages: messages[p.id] ?? [] }] : [];
  });
  const visible = sortMatches(filterMatches(rows, filter), sort).filter((r) => matchesSearch(getProfile(r.match.profileId)!, filters));
  const confirming = confirmId ? getProfile(confirmId) : undefined;

  return (
    <div className="px-4 pt-5 pb-4">
      <h1 className="mb-1 ps-12 pe-12 text-2xl font-extrabold">{t('matches.title')}</h1>
      <p className="mb-4 text-sm text-slate-600">{t('matches.subtitle')}</p>

      {matches.length === 0 ? (
        <div className="rounded-3xl bg-white p-8 text-center shadow-sm ring-1 ring-slate-200">
          <div aria-hidden="true" className="text-5xl">💞</div>
          <p className="mt-3 text-slate-600">{t('matches.emptyText')}</p>
          <Link to="/discover" className="mt-4 inline-flex min-h-[44px] items-center font-bold text-brand-600">
            {t('matches.discover')} <span aria-hidden="true" className="inline-block ltr:rotate-180">←</span>
          </Link>
        </div>
      ) : (
        <>
          <div className="mb-2">
            <SearchBar onOpenFilters={() => setSheetOpen(true)} />
          </div>
          <div role="group" aria-label={t('matches.title')} className="mb-2 flex flex-wrap gap-2">
            {FILTERS.map((f) => (
              <button key={f.id} type="button" onClick={() => setFilter(f.id)} className={chip(filter === f.id)} aria-pressed={filter === f.id}>
                {f.label}
              </button>
            ))}
          </div>
          <div className="mb-3 flex flex-wrap items-center gap-2 text-xs text-slate-600">
            {t('matches.sortLabel')}
            {SORTS.map((s) => (
              <button key={s.id} type="button" onClick={() => setSort(s.id)} className={chip(sort === s.id)} aria-pressed={sort === s.id}>
                {s.label}
              </button>
            ))}
          </div>

          {visible.length === 0 && <p role="status" className="py-6 text-center text-sm text-slate-600">{t('matches.noneInFilter')}</p>}

          <ul className="space-y-3">
            {visible.map(({ match, score, messages: thread }) => {
              const p = getProfile(match.profileId)!;
              const last = thread[thread.length - 1];
              const { shared, gaps } = buildInsights(me, p, lang);
              const area = optionLabel(lang, AREAS, p.filters.areas[0] ?? '');
              return (
                <li key={p.id} className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
                  <div className="flex items-center gap-3">
                    <Link to={`/profile/${p.id}`} aria-label={`${t('matches.fullProfile')}: ${p.name}`} className="shrink-0">
                      <Avatar name={p.name} photo={p.photo} id={p.id} className="h-16 w-16 text-2xl" />
                    </Link>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <h2 className="font-bold">{p.name}, {p.age}</h2>
                        <span className="rounded-full border border-brand-200 bg-brand-100 px-2 py-0.5 text-xs font-bold text-brand-700">
                          <span aria-hidden="true">{score}%</span>
                          <span className="sr-only">{t('matches.matchPercent', { n: score })}</span>
                        </span>
                        {!last && <span className="rounded-full bg-coral-700 px-2 text-[11px] font-bold text-white">{t('matches.newBadge')}</span>}
                      </div>
                      <div className="text-xs text-slate-600">
                        {area} · {t('matches.upTo', { amount: `₪${p.filters.maxBudget.toLocaleString(locale)}` })}
                      </div>
                      <div className="truncate text-sm text-slate-700">{last ? `${last.from === 'me' ? t('matches.you') : ''}${last.text}` : t('matches.sayHi')}</div>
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
                  {(shared[0] || gaps.length > 0) && (
                    <div className="mt-2 flex flex-wrap gap-1.5 text-[11px]">
                      {shared[0] && <span className="rounded-full bg-ok-50 px-2 py-0.5 text-ok-800"><span aria-hidden="true">✓ </span>{shared[0]}</span>}
                      {gaps.length > 0 && (
                        <span className="rounded-full bg-life-50 px-2 py-0.5 text-life-800">
                          <span aria-hidden="true">⚠ </span>{gaps.length === 1 ? t('matches.gapOne') : gaps.length === 2 ? t('matches.gapTwo') : t('matches.gapMany', { n: gaps.length })}
                        </span>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </>
      )}

      {sheetOpen && <FilterSheet filters={filters} onChange={setFilters} count={visible.length} onClose={() => setSheetOpen(false)} />}

      {confirming && (
        <ConfirmUnmatch name={confirming.name} onCancel={() => setConfirmId(null)} onConfirm={() => { unmatch(confirming.id); setConfirmId(null); }} />
      )}
    </div>
  );
}
