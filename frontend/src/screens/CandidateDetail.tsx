import { useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import MatchModal from '../components/MatchModal';
import { Hero, InsightsView, ScoreRing, Section } from '../components/ui';
import { AREAS, HABIT_QUESTIONS, HOBBIES, MUSIC, SHOWS, SOCIAL_QUESTION, WEEKENDS } from '../data/questions';
import { useT, type MessageKey } from '../i18n';
import { habitLevel, habitTopic, optionLabel } from '../i18n/labels';
import { passesHardFilters } from '../matching/hardFilters';
import { buildInsights } from '../matching/insights';
import { matchScore } from '../matching/score';
import { getProfile, useApp } from '../store/useApp';
import type { Profile, SwipeDir } from '../types';

function Bar({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <div className="flex justify-between text-sm">
        <span>{label}</span>
        <b>{value}%</b>
      </div>
      <div aria-hidden="true" className="mt-1 h-2 rounded-full bg-slate-100">
        <div className="h-2 rounded-full bg-brand-500" style={{ width: `${value}%` }} />
      </div>
    </div>
  );
}

function Tags({ ids, list }: { ids: string[]; list: { id: string; label: string }[] }) {
  const { lang } = useT();
  return (
    <div className="flex flex-wrap gap-1.5">
      {ids.map((id) => (
        <span key={id} className="rounded-full bg-brand-50 px-2.5 py-1 text-xs text-brand-700">
          {optionLabel(lang, list, id)}
        </span>
      ))}
    </div>
  );
}

/** The matching engine reports deal-breaker reasons as Hebrew words (not changed); map them to dictionary keys. */
const REASON_KEYS: Record<string, MessageKey> = {
  'עישון': 'detail.reasonSmoking',
  'חיית מחמד': 'detail.reasonPets',
  'כשרות': 'detail.reasonKosher',
  'שמירת שבת': 'detail.reasonShabbat',
  'תקציב': 'detail.reasonBudget',
  'אזור': 'detail.reasonArea',
};

function filterSummary(p: Profile, t: (k: MessageKey) => string) {
  const f = p.filters;
  return [
    f.smokes ? t('detail.smokes') : t('detail.noSmoke'),
    f.hasPet ? t('detail.hasPet') : null,
    !f.okWithPet ? t('detail.noPets') : null,
    f.keepsKosher ? t('detail.kosher') : null,
    f.keepsShabbat ? t('detail.shabbat') : null,
  ].filter(Boolean) as string[];
}

export default function CandidateDetail() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const { t, lang, locale } = useT();
  const me = useApp((s) => s.me)!;
  const swiped = useApp((s) => s.swipes[id]);
  const isMatch = useApp((s) => s.matches.some((m) => m.profileId === id));
  const swipe = useApp((s) => s.swipe);
  const left = useApp((s) => s.swipesLeft());
  const [showMatch, setShowMatch] = useState(false);
  const other = getProfile(id);
  if (!other) return <Navigate to="/discover" replace />;

  const score = matchScore(me, other);
  const insights = buildInsights(me, other, lang);
  const filter = passesHardFilters(me.filters, other.filters);

  function act(dir: SwipeDir) {
    if (swipe(id, dir)) setShowMatch(true);
    else navigate('/discover');
  }

  const scaleRows = [
    ...HABIT_QUESTIONS.map((q) => ({ q, mine: me.habits[q.key], theirs: other.habits[q.key] })),
    { q: SOCIAL_QUESTION, mine: me.personality.socialBattery, theirs: other.personality.socialBattery },
  ];

  return (
    <div className="pb-28">
      <div className="relative h-72">
        <Hero name={other.name} photo={other.photo} id={other.id} className="h-full w-full" />
        <button type="button" onClick={() => navigate(-1)} className="absolute top-4 start-16 inline-flex min-h-[44px] items-center rounded-full bg-white/90 px-3 text-sm font-medium shadow">
          <span aria-hidden="true" className="inline-block ltr:rotate-180">→</span> {t('detail.back')}
        </button>
        <div className="absolute -bottom-8 end-5 rounded-full bg-white p-1 shadow-lg">
          <ScoreRing score={score.total} size={76} />
        </div>
      </div>

      <div className="space-y-4 px-4 pt-4">
        <div>
          <h1 className="text-2xl font-extrabold">{other.name}, {other.age}</h1>
          <div className="text-slate-600">{other.occupation}</div>
          <p className="mt-2 text-sm text-slate-700">{other.bio}</p>
        </div>

        <Section title={t('detail.breakdown')}>
          <div className="space-y-3">
            <Bar label={t('detail.habitsBar')} value={score.habits} />
            <Bar label={t('detail.personalityBar')} value={score.personality} />
          </div>
          {filter.ok ? (
            <p className="mt-3 text-xs text-emerald-700">{t('detail.passesAll')}</p>
          ) : (
            <p className="mt-3 text-xs font-medium text-coral-700">{t('detail.failsSome', { reasons: filter.reasons.map((r) => (REASON_KEYS[r] ? t(REASON_KEYS[r]) : r)).join(', ') })}</p>
          )}
        </Section>

        <Section title={t('detail.overlap')}>
          <InsightsView insights={insights} otherName={other.name} />
        </Section>

        <Section title={t('detail.compare')}>
          <div role="table" aria-label={t('detail.compareLabel', { name: other.name })} className="divide-y divide-slate-100 text-sm">
            <div role="row" className="grid grid-cols-3 pb-1.5 text-xs font-bold text-slate-600">
              <span role="columnheader">{t('detail.topic')}</span>
              <span role="columnheader">{t('detail.you')}</span>
              <span role="columnheader">{other.name}</span>
            </div>
            {scaleRows.map(({ q, mine, theirs }) => {
              const gap = Math.abs(mine - theirs);
              return (
                <div key={q.key} role="row" className="grid grid-cols-3 py-2">
                  <span role="rowheader" className="font-medium">{habitTopic(lang, q.key)}</span>
                  <span role="cell">{habitLevel(lang, q.key, mine)}</span>
                  <span role="cell" className={gap >= 2 ? 'font-semibold text-amber-700' : gap === 0 ? 'text-emerald-700' : ''}>
                    {gap >= 2 && <span aria-hidden="true">⚡ </span>}
                    {gap === 0 && <span aria-hidden="true">✓ </span>}
                    {habitLevel(lang, q.key, theirs)}
                    {gap >= 2 && <span className="sr-only"> {t('detail.gapSr')}</span>}
                    {gap === 0 && <span className="sr-only"> {t('detail.sameSr')}</span>}
                  </span>
                </div>
              );
            })}
          </div>
          <p className="mt-2 text-xs text-slate-600">{t('detail.legend')}</p>
        </Section>

        <Section title={t('detail.logistics')}>
          <div className="space-y-1 text-sm">
            <div><span aria-hidden="true">💰 </span>{t('detail.upTo', { amount: other.filters.maxBudget.toLocaleString(locale) })}</div>
            <div><span aria-hidden="true">📍 </span>{other.filters.areas.map((a) => optionLabel(lang, AREAS, a)).join(', ')}</div>
            <div className="flex flex-wrap gap-x-3">{filterSummary(other, t).map((t) => <span key={t}>{t}</span>)}</div>
          </div>
        </Section>

        <Section title={t('detail.vibe')}>
          <div className="space-y-3 text-sm">
            <div>{t('detail.weekend', { label: optionLabel(lang, WEEKENDS, other.personality.weekend) })}</div>
            <Tags ids={other.personality.hobbies} list={HOBBIES} />
            <Tags ids={other.personality.shows} list={SHOWS} />
            <Tags ids={other.personality.music} list={MUSIC} />
          </div>
        </Section>
      </div>

      <div className="fixed inset-x-0 bottom-0 mx-auto flex max-w-[430px] gap-3 bg-gradient-to-t from-slate-50 via-slate-50 to-transparent dark:from-[#12141f] dark:via-[#12141f] px-4 pt-6 pb-4">
        {isMatch ? (
          <Link to={`/chat/${id}`} className="flex-1 rounded-2xl bg-brand-500 py-3 text-center font-bold text-white">
            <span aria-hidden="true">💬 </span>{t('detail.chatWith', { name: other.name })}
          </Link>
        ) : swiped ? (
          <div className="flex-1 rounded-2xl bg-white py-3 text-center text-sm text-slate-600 shadow-sm">
            {swiped === 'like' ? t('detail.likedWaiting') : t('detail.passed')}
          </div>
        ) : left > 0 && filter.ok ? (
          <>
            <button type="button" onClick={() => act('pass')} className="flex-1 rounded-2xl bg-white py-3 font-bold text-coral-700 shadow">
              <span aria-hidden="true">✕ </span>{t('detail.pass')}
            </button>
            <button type="button" onClick={() => act('like')} className="flex-1 rounded-2xl bg-brand-500 py-3 font-bold text-white shadow-lg shadow-brand-500/30">
              <span aria-hidden="true">♥ </span>{t('detail.like')}
            </button>
          </>
        ) : null}
      </div>

      {showMatch && <MatchModal me={me} other={other} onClose={() => navigate('/discover')} />}
    </div>
  );
}
