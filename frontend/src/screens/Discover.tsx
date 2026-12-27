import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useT } from '../i18n';
import SwipeCard, { type SwipeCardHandle } from '../components/SwipeCard';
import MatchModal from '../components/MatchModal';
import { PrimaryButton, scoreLevelKey } from '../components/ui';
import FilterSheet from '../components/FilterSheet';
import DailyLimit from '../components/DailyLimit';
import SearchBar from '../components/SearchBar';
import { isEmptyFilters, lowerMinimumTarget, matchesSearch, meetsMinScore } from '../matching/searchFilters';
import { refreshSocial } from '../store/sync';
import { useFilters } from '../store/useFilters';
import PersonalityPrompt from '../components/PersonalityPrompt';
import { buildDeck, FREE_SWIPES_PER_DAY, getProfile, useApp } from '../store/useApp';
import { SEED_PROFILES } from '../data/seedProfiles';
import type { SwipeDir } from '../types';
import { CloseIcon, CrownIcon, FiltersIcon as SlidersIcon, FinishIcon, LikeIcon, NoResultsIcon } from '../components/icons';

const SEED_PROFILES_COUNT = SEED_PROFILES.length;

export default function Discover() {
  const { t, tp } = useT();
  const me = useApp((s) => s.me)!;
  const swipes = useApp((s) => s.swipes);
  const swipe = useApp((s) => s.swipe);
  const others = useApp((s) => s.others);
  const pendingMatchId = useApp((s) => s.pendingMatchId);
  const clearPendingMatch = useApp((s) => s.clearPendingMatch);
  const left = useApp((s) => s.swipesLeft());
  const premium = useApp((s) => s.premium);
  const setPremium = useApp((s) => s.setPremium);
  const [matchedId, setMatchedId] = useState<string | null>(null);
  const [lastDir, setLastDir] = useState<SwipeDir | null>(null);
  const cardRef = useRef<SwipeCardHandle>(null);
  const stateHeading = useRef<HTMLHeadingElement>(null);
  const { key } = useLocation();
  const lastKey = useRef(key);

  // Tapping the global Home button while on /discover (new location key) dismisses the match overlay.
  useEffect(() => {
    if (lastKey.current === key) return;
    lastKey.current = key;
    setMatchedId(null);
    clearPendingMatch();
  }, [key, clearPendingMatch]);

  const filters = useFilters((s) => s.filters);
  const setFilters = useFilters((s) => s.set);
  const resetFilters = useFilters((s) => s.reset);
  const [sheetOpen, setSheetOpen] = useState(false);

  const fullDeck = useMemo(() => buildDeck(me, swipes, others), [me, swipes, others]);
  // fullDeck already applies the hard filters and the descending compatibility sort; the minimum below only hides, never reorders.
  const searched = useMemo(() => fullDeck.filter((c) => matchesSearch(c.profile, filters)), [fullDeck, filters]);
  const deck = useMemo(() => searched.filter((c) => meetsMinScore(c.score, filters)), [searched, filters]);
  const lowerTo = useMemo(() => lowerMinimumTarget(searched.map((c) => c.score), filters), [searched, filters]);
  const bestHidden = useMemo(() => Math.max(0, ...searched.filter((c) => !meetsMinScore(c.score, filters)).map((c) => c.score)), [searched, filters]);
  const searching = !isEmptyFilters(filters);
  const poolSize = SEED_PROFILES_COUNT + others.length;
  const filteredOut = Math.max(0, poolSize - Object.keys(swipes).length - fullDeck.length);
  const top = deck[0];
  const shownMatchId = matchedId ?? pendingMatchId;
  const matched = shownMatchId ? getProfile(shownMatchId) : undefined;

  // Fresh list of real users every time Discover opens.
  useEffect(() => {
    void refreshSocial();
  }, []);
  const canSwipe = !!top && left > 0;

  // When the like/pass buttons disappear (limit reached or deck empty), keep keyboard focus on the page.
  useEffect(() => {
    if (!canSwipe && (document.activeElement === document.body || !document.activeElement)) stateHeading.current?.focus();
  }, [canSwipe]);

  function onSwiped(dir: SwipeDir) {
    if (!top) return;
    setLastDir(dir);
    if (swipe(top.profile.id, dir)) setMatchedId(top.profile.id);
  }

  // Screen-reader announcement after each swipe and when the daily limit is reached.
  let announcement = '';
  if (left <= 0) announcement = t('discover.announceLimit', { max: FREE_SWIPES_PER_DAY });
  else if (lastDir && top) announcement = `${lastDir === 'like' ? t('discover.announceLiked') : t('discover.announcePassed')}. ${t('discover.announceNext', { name: top.profile.name, score: top.score, level: t(scoreLevelKey(top.score)) })}`;
  else if (lastDir && !top) announcement = t('discover.announceDone');

  return (
    <div className="flex h-[calc(100dvh-58px)] flex-col px-4 pt-5 pb-3">
      <header className="mb-3 flex min-h-[2.5rem] flex-wrap items-center justify-between gap-1.5 ps-12 pe-36">
        <h1 className="shrink-0 text-xl font-extrabold text-brand-600">
          {t('common.appName')}<span className="sr-only"> · {t('discover.title')}</span>
        </h1>
        <span className="min-w-0 rounded-full border border-brand-200 bg-brand-100 px-2 py-1 text-center text-[11px] font-medium leading-tight text-brand-700">
          {premium ? <span className="inline-flex items-center gap-1"><CrownIcon size={14} />{t('discover.premiumUnlimited')}</span> : t('discover.usage', { left, max: FREE_SWIPES_PER_DAY })}
        </span>
      </header>
      <PersonalityPrompt bar />

      <p aria-live="polite" className="sr-only">
        {announcement}
      </p>

      <div className="mb-3">
        <SearchBar onOpenFilters={() => setSheetOpen(true)} />
      </div>

      <div className="relative flex-1">
        {left <= 0 ? (
          <DailyLimit ref={stateHeading} used={FREE_SWIPES_PER_DAY} max={FREE_SWIPES_PER_DAY} onTryPremium={() => setPremium(true)} />
        ) : top ? (
          <>
            {deck[1] && <div aria-hidden="true" className="absolute inset-x-3 top-3 bottom-0 rounded-3xl bg-white/70 shadow" />}
            <SwipeCard key={top.profile.id} ref={cardRef} me={me} profile={top.profile} score={top.score} onSwiped={onSwiped} />
          </>
        ) : searched.length > 0 && lowerTo !== null ? (
          <div className="flex h-full flex-col items-center justify-center rounded-3xl bg-white p-6 text-center shadow-xl">
            <SlidersIcon size={44} className="text-brand-500" />
            <h2 ref={stateHeading} tabIndex={-1} className="mt-3 text-xl font-extrabold">{t('discover.belowMinTitle')}</h2>
            <p className="mt-1 text-sm text-slate-600">{t('discover.belowMinBody', { min: filters.minScore, best: bestHidden })}</p>
            <PrimaryButton className="mt-5" onClick={() => setFilters({ ...filters, minScore: lowerTo })}>
              {t('discover.lowerMinimum', { n: lowerTo })}
            </PrimaryButton>
            <button type="button" onClick={() => setSheetOpen(true)} className="mt-3 min-h-[44px] font-bold text-brand-600">
              {t('discover.openFilters')}
            </button>
          </div>
        ) : searching && fullDeck.length > 0 ? (
          <div className="flex h-full flex-col items-center justify-center rounded-3xl bg-white p-6 text-center shadow-xl">
            <NoResultsIcon size={44} className="text-brand-500" />
            <h2 ref={stateHeading} tabIndex={-1} className="mt-3 text-xl font-extrabold">{t('discover.noResultsTitle')}</h2>
            <p className="mt-1 text-sm text-slate-600">{t('discover.noResultsBody')}</p>
            <PrimaryButton className="mt-5" onClick={resetFilters}>
              {t('discover.resetFilters')}
            </PrimaryButton>
          </div>
        ) : (
          <div className="flex h-full flex-col items-center justify-center rounded-3xl bg-white p-6 text-center shadow-xl">
            <FinishIcon size={44} className="text-brand-500" />
            <h2 ref={stateHeading} tabIndex={-1} className="mt-3 text-xl font-extrabold">{t('discover.emptyTitle')}</h2>
            <p className="mt-1 text-sm text-slate-600">
              {filteredOut > 0 && tp('discover.hiddenByFilters', filteredOut)}
              {t('discover.emptyBody')}
            </p>
            <p className="mt-4">
              <button type="button" onClick={() => void refreshSocial()} className="rounded-full border border-brand-500 px-4 py-2 text-sm font-bold text-brand-600">
                {t('discover.refresh')}
              </button>
            </p>
          </div>
        )}
      </div>

      {canSwipe && (
        <div className="pt-3">
          <p className="mb-2 text-center text-xs text-slate-600">{t('discover.swipeHint')}</p>
          {/* Physical order, not mirrored: Skip is always on the LEFT and Like on the RIGHT (matches the swipe directions), in Hebrew and English. */}
          <div dir="ltr" className="flex items-center justify-center gap-8">
          <button
            type="button"
            aria-label={t('discover.skipAction', { name: top.profile.name })}
            onClick={() => cardRef.current?.fly('pass')}
            className="flex h-16 w-16 items-center justify-center rounded-full bg-white text-coral-700 shadow-lg transition hover:scale-105"
          >
            <CloseIcon size={30} />
          </button>
          <button
            type="button"
            aria-label={t('discover.likeAction', { name: top.profile.name })}
            onClick={() => cardRef.current?.fly('like')}
            className="flex h-16 w-16 items-center justify-center rounded-full bg-brand-500 text-white shadow-lg shadow-brand-500/30 transition hover:scale-105"
          >
            <LikeIcon size={28} fill="currentColor" />
          </button>
          </div>
        </div>
      )}

      {sheetOpen && <FilterSheet filters={filters} onChange={setFilters} count={deck.length} onClose={() => setSheetOpen(false)} />}
      {matched && <MatchModal me={me} other={matched} onClose={() => {
        setMatchedId(null);
        clearPendingMatch();
      }} />}
    </div>
  );
}
