import { useId, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { buildInsights } from '../matching/insights';
import { cardConditions, cardTraits, categoryScores, type CategoryKey, type ConditionKey, type TraitKey } from '../matching/cardData';
import { useT, type MessageKey } from '../i18n';
import type { Profile } from '../types';
import { Tag } from './design';

type TabId = 'about' | 'conditions' | 'match';
const ALL_TABS: TabId[] = ['about', 'conditions', 'match'];
const TAB_LABEL: Record<TabId, MessageKey> = { about: 'card.tabAbout', conditions: 'card.tabConditions', match: 'card.tabMatch' };
const COND_LABEL: Record<ConditionKey, MessageKey> = { noSmoking: 'card.condNoSmoking', shabbat: 'card.condShabbat', kosher: 'card.condKosher', pets: 'card.condPets' };
const TRAIT_LABEL: Record<TraitKey, MessageKey> = {
  workFromHome: 'card.traitWorkFromHome',
  quiet: 'card.traitQuiet',
  earlyBird: 'card.traitEarlyBird',
  nightOwl: 'card.traitNightOwl',
  hostsFriends: 'card.traitHostsFriends',
};
const CAT_LABEL: Record<CategoryKey, MessageKey> = { budget: 'card.catBudget', area: 'card.catArea', conditions: 'card.catConditions', lifestyle: 'card.catLifestyle', moveIn: 'card.catMoveIn' };
const LANG_KEY = (id: string): MessageKey | null => (['he', 'en', 'ru', 'ar', 'fr', 'es'].includes(id) ? (`languages.${id}` as MessageKey) : null);

/** Horizontal movement (px) that counts as a tab swipe, and how much more horizontal than vertical it must be. */
const SWIPE_MIN = 48;
const SWIPE_RATIO = 1.5;

/**
 * Lower part of the Discover card (Stitch "Final UI" screens 07–09): three tabs (about me /
 * conditions and lifestyle / match details), page dots, and the panel.
 *
 * Moving between tabs (tap, arrow keys, or a sideways swipe inside this area) never counts as a
 * like or a skip: pointer-down is stopped here so the card's own drag gesture, which lives on the
 * photo area, is not started.
 */
export default function DiscoverCardBody({ me, profile }: { me?: Profile; profile: Profile }) {
  const { t, lang, dir } = useT();
  // Without a viewer (previewing my own card) there is nothing to compare, so the match tab is left out.
  const TABS = me ? ALL_TABS : ALL_TABS.filter((x) => x !== 'match');
  const [tab, setTab] = useState<TabId>('about');
  const uid = useId();
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const start = useRef<{ x: number; y: number } | null>(null);
  const index = TABS.indexOf(tab);

  const insights = useMemo(() => (me ? buildInsights(me, profile, lang) : { shared: [], gaps: [] }), [me, profile, lang]);
  const categories = useMemo(() => (me ? categoryScores(me, profile) : []), [me, profile]);
  const conditions = cardConditions(profile);
  const traits = cardTraits(profile);

  function go(i: number, focus = false) {
    const n = Math.min(TABS.length - 1, Math.max(0, i));
    setTab(TABS[n]);
    if (focus) refs.current[n]?.focus();
  }

  function onKey(e: KeyboardEvent<HTMLButtonElement>, i: number) {
    const forward = dir === 'rtl' ? 'ArrowLeft' : 'ArrowRight';
    const back = dir === 'rtl' ? 'ArrowRight' : 'ArrowLeft';
    if (e.key === forward) go(i + 1, true);
    else if (e.key === back) go(i - 1, true);
    else if (e.key === 'Home') go(0, true);
    else if (e.key === 'End') go(TABS.length - 1, true);
    else return;
    e.preventDefault();
  }

  function onPointerUp(e: PointerEvent<HTMLDivElement>) {
    const s = start.current;
    start.current = null;
    if (!s) return;
    const dx = e.clientX - s.x;
    const dy = e.clientY - s.y;
    if (Math.abs(dx) < SWIPE_MIN || Math.abs(dx) < SWIPE_RATIO * Math.abs(dy)) return;
    // Dragging the content to the right reveals what is on its left: the next tab in RTL, the previous in LTR.
    const step = (dx > 0) === (dir === 'rtl') ? 1 : -1;
    go(index + step);
  }

  const aboutLangs = (profile.languages ?? []).map((id) => ({ id, key: LANG_KEY(id) }));

  return (
    <div
      className="flex min-h-0 flex-1 flex-col border-t border-slate-200 bg-white"
      style={{ touchAction: 'pan-y' }}
      onPointerDownCapture={(e) => {
        e.stopPropagation(); // keep the card's like/skip drag from starting inside the lower card
        start.current = { x: e.clientX, y: e.clientY };
      }}
      onPointerUp={onPointerUp}
      onPointerCancel={() => (start.current = null)}
    >
      <div className="px-4 pt-3">
        <div aria-hidden="true" className="mb-2.5 flex items-center justify-center gap-1.5">
          {TABS.map((id, i) => (
            <span key={id} className={`h-1.5 rounded-full transition-all ${i === index ? 'w-6 bg-brand-500' : 'w-1.5 bg-slate-300'}`} />
          ))}
        </div>
        <div role="tablist" aria-label={t('card.tabsLabel')} className="flex gap-1 rounded-xl border border-slate-200 bg-brand-50 p-1">
          {TABS.map((id, i) => (
            <button
              key={id}
              ref={(el) => {
                refs.current[i] = el;
              }}
              type="button"
              role="tab"
              id={`${uid}-tab-${id}`}
              aria-selected={tab === id}
              aria-controls={`${uid}-panel-${id}`}
              tabIndex={tab === id ? 0 : -1}
              onClick={() => go(i)}
              onKeyDown={(e) => onKey(e, i)}
              className={`min-h-[44px] flex-1 rounded-lg px-1.5 py-1 text-xs leading-tight transition ${tab === id ? 'bg-brand-500 font-bold text-white' : 'text-slate-700'}`}
            >
              {t(TAB_LABEL[id])}
            </button>
          ))}
        </div>
      </div>

      <div
        role="tabpanel"
        id={`${uid}-panel-${tab}`}
        aria-labelledby={`${uid}-tab-${tab}`}
        tabIndex={0}
        className="min-h-0 flex-1 overflow-y-auto px-4 pt-3 pb-3"
      >
        {tab === 'about' && (
          <div className="space-y-3">
            <h3 className="font-bold">{t('card.aboutTitle')}</h3>
            <p className="text-sm leading-relaxed text-slate-700">{profile.bio || t('card.noBio')}</p>
            {aboutLangs.length > 0 && (
              <div>
                <h4 className="mb-1.5 text-xs font-medium text-slate-600">{t('card.spokenLanguages')}</h4>
                <ul className="flex flex-wrap gap-2">
                  {aboutLangs.map(({ id, key }) => (
                    <li key={id} className="rounded-full border border-brand-200 bg-brand-50 px-3.5 py-1.5 text-sm">
                      {key ? t(key) : id}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        {tab === 'conditions' && (
          <div className="space-y-4">
            <section>
              <h3 className="mb-2 font-bold">{t('card.conditionsTitle')}</h3>
              {conditions.required.length + conditions.excluded.length === 0 ? (
                <p className="text-sm text-slate-600">{t('card.noConditions')}</p>
              ) : (
                <ul className="flex flex-wrap gap-2">
                  {conditions.required.map((k) => (
                    <li key={`r-${k}`}>
                      <Tag variant="required" srLabel={t('card.required')}>{t(COND_LABEL[k])}</Tag>
                    </li>
                  ))}
                  {conditions.excluded.map((k) => (
                    <li key={`x-${k}`}>
                      <Tag variant="excluded" srLabel={t('card.excluded')}>{t(COND_LABEL[k])}</Tag>
                    </li>
                  ))}
                </ul>
              )}
            </section>
            <section>
              <h3 className="mb-2 font-bold">{t('card.lifestyleTitle')}</h3>
              {traits.length === 0 ? (
                <p className="text-sm text-slate-600">{t('card.noLifestyle')}</p>
              ) : (
                <ul className="flex flex-wrap gap-2">
                  {traits.map((k) => (
                    <li key={k}>
                      <Tag variant="lifestyle" srLabel={t('card.lifestyle')}>{t(TRAIT_LABEL[k])}</Tag>
                    </li>
                  ))}
                </ul>
              )}
            </section>
            <p aria-hidden="true" className="flex flex-wrap items-center justify-center gap-x-3 border-t border-slate-200 pt-2 text-[0.6875rem]">
              <span className="font-medium text-ok-800">✓ {t('card.required')}</span>
              <span className="font-medium text-no-800">✕ {t('card.excluded')}</span>
              <span className="font-medium text-life-800">○ {t('card.lifestyle')}</span>
            </p>
          </div>
        )}

        {tab === 'match' && (
          <div className="space-y-4">
            <p className="text-xs text-slate-600">{t('card.matchHint')}</p>
            <ul className="space-y-2.5">
              {categories.map((c) => (
                <li key={c.key}>
                  <div className="flex items-baseline justify-between text-sm">
                    <span className="font-medium">{t(CAT_LABEL[c.key])}</span>
                    <b dir="ltr" className="text-brand-600">{c.percent}%</b>
                  </div>
                  <div aria-hidden="true" className="mt-1 h-2 overflow-hidden rounded-full bg-brand-100">
                    <div className="h-full rounded-full bg-brand-500" style={{ width: `${c.percent}%` }} />
                  </div>
                </li>
              ))}
            </ul>
            {insights.shared.length > 0 && (
              <section className="border-t border-slate-200 pt-3">
                <h3 className="mb-2 font-bold">{t('card.shared')}</h3>
                <ul className="space-y-1.5">
                  {insights.shared.slice(0, 5).map((s) => (
                    <li key={s} className="flex items-start gap-2 text-sm">
                      <span aria-hidden="true" className="mt-0.5 text-ok-600">✓</span>
                      <span>{s}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            {insights.gaps.length > 0 && (
              <section>
                <h3 className="mb-2 font-bold">{t('card.gaps')}</h3>
                <ul className="space-y-1.5">
                  {insights.gaps.slice(0, 3).map((g) => (
                    <li key={g.topic} className="flex items-start gap-2 text-sm">
                      <span aria-hidden="true" className="mt-0.5">⚡</span>
                      <span>
                        <span className="sr-only">{t('card.gap')}: </span>
                        <b className="font-semibold">{g.topic}:</b> {t('card.gapLine', { mine: g.mine, name: profile.name, theirs: g.theirs })}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            {insights.shared.length === 0 && insights.gaps.length === 0 && <p className="text-sm text-slate-600">{t('card.nothingToShow')}</p>}
          </div>
        )}
      </div>
    </div>
  );
}
