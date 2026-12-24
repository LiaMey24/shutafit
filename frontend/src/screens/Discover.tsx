import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useT } from '../i18n';
import SwipeCard, { type SwipeCardHandle } from '../components/SwipeCard';
import MatchModal from '../components/MatchModal';
import { PrimaryButton, scoreLevel } from '../components/ui';
import FilterSheet from '../components/FilterSheet';
import SearchBar from '../components/SearchBar';
import { isEmptyFilters, matchesSearch } from '../matching/searchFilters';
import { refreshSocial } from '../store/sync';
import { useFilters } from '../store/useFilters';
import { buildDeck, FREE_SWIPES_PER_DAY, getProfile, useApp } from '../store/useApp';
import { SEED_PROFILES } from '../data/seedProfiles';
import type { SwipeDir } from '../types';

const SEED_PROFILES_COUNT = SEED_PROFILES.length;

export default function Discover() {
  const { t } = useT();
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
  const deck = useMemo(() => fullDeck.filter((c) => matchesSearch(c.profile, filters)), [fullDeck, filters]);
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
  if (left <= 0) announcement = `נגמרו ההחלקות להיום. בגרסה החינמית יש ${FREE_SWIPES_PER_DAY} החלקות ביום.`;
  else if (lastDir && top) announcement = `${lastDir === 'like' ? 'סומן: מתאים לי' : 'סומן: לא הפעם'}. הבא/ה בתור: ${top.profile.name}, ${top.score}% ${scoreLevel(top.score)}.`;
  else if (lastDir && !top) announcement = 'עברת על כל המועמדים.';

  return (
    <div className="flex h-[calc(100dvh-58px)] flex-col px-4 pt-4 pb-3">
      <header className="mb-3 flex items-center justify-between ps-12 pe-12">
        <h1 className="text-xl font-extrabold text-brand-600">
          Shutafit<span className="sr-only"> · גילוי שותפים</span>
        </h1>
        <span className="rounded-full bg-white px-3 py-1 text-xs text-slate-600 shadow-sm">
          {premium ? '⭐ Premium · ללא הגבלה' : `נותרו ${left}/${FREE_SWIPES_PER_DAY} החלקות היום`}
        </span>
      </header>

      <p aria-live="polite" className="sr-only">
        {announcement}
      </p>

      <div className="mb-3">
        <SearchBar onOpenFilters={() => setSheetOpen(true)} />
      </div>

      <div className="relative flex-1">
        {left <= 0 ? (
          <div className="flex h-full flex-col items-center justify-center rounded-3xl bg-white p-6 text-center shadow-xl">
            <div aria-hidden="true" className="text-5xl">⭐</div>
            <h2 ref={stateHeading} tabIndex={-1} className="mt-3 text-xl font-extrabold">נגמרו ההחלקות להיום</h2>
            <p className="mt-1 text-sm text-slate-600">בגרסה החינמית יש {FREE_SWIPES_PER_DAY} החלקות ביום. Premium נותן החלקות ללא הגבלה, בלי פרסומות וחשיפה מוגברת.</p>
            <PrimaryButton className="mt-5" onClick={() => setPremium(true)}>
              לנסות Premium (הדמיה)
            </PrimaryButton>
          </div>
        ) : top ? (
          <>
            {deck[1] && <div aria-hidden="true" className="absolute inset-x-3 top-3 bottom-0 rounded-3xl bg-white/70 shadow" />}
            <SwipeCard key={top.profile.id} ref={cardRef} me={me} profile={top.profile} score={top.score} onSwiped={onSwiped} />
          </>
        ) : searching && fullDeck.length > 0 ? (
          <div className="flex h-full flex-col items-center justify-center rounded-3xl bg-white p-6 text-center shadow-xl">
            <div aria-hidden="true" className="text-5xl">🔍</div>
            <h2 ref={stateHeading} tabIndex={-1} className="mt-3 text-xl font-extrabold">אין מועמדים בסינון הזה</h2>
            <p className="mt-1 text-sm text-slate-600">נסו להרחיב את הסינון או לאפס אותו.</p>
            <PrimaryButton className="mt-5" onClick={resetFilters}>
              איפוס סינון
            </PrimaryButton>
          </div>
        ) : (
          <div className="flex h-full flex-col items-center justify-center rounded-3xl bg-white p-6 text-center shadow-xl">
            <div aria-hidden="true" className="text-5xl">🏁</div>
            <h2 ref={stateHeading} tabIndex={-1} className="mt-3 text-xl font-extrabold">אין עוד מועמדים כרגע</h2>
            <p className="mt-1 text-sm text-slate-600">
              {filteredOut > 0 && `${filteredOut} פרופילים הוסתרו בגלל תנאי הסף שלך. `}
              משתמשים חדשים מצטרפים כל הזמן, כדאי לחזור מאוחר יותר. אפשר גם לעדכן תנאי סף בפרופיל.
            </p>
            <p className="mt-4">
              <button type="button" onClick={() => void refreshSocial()} className="rounded-full border border-brand-500 px-4 py-2 text-sm font-bold text-brand-600">
                רענון הרשימה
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
            className="flex h-16 w-16 items-center justify-center rounded-full bg-white text-3xl text-coral-700 shadow-lg transition hover:scale-105"
          >
            <span aria-hidden="true">✕</span>
          </button>
          <button
            type="button"
            aria-label={t('discover.likeAction', { name: top.profile.name })}
            onClick={() => cardRef.current?.fly('like')}
            className="flex h-16 w-16 items-center justify-center rounded-full bg-brand-500 text-3xl text-white shadow-lg shadow-brand-500/30 transition hover:scale-105"
          >
            <span aria-hidden="true">♥</span>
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
