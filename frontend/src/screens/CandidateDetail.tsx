import { roommateCountText } from '../data/housing';
import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import MatchModal from '../components/MatchModal';
import HabitScale, { HabitScaleLegend } from '../components/HabitScale';
import { HobbyTags } from '../components/Personality';
import { ConditionSubsections, hasConditions, PracticeTags } from '../components/ConditionUI';
import { Hero, InsightsView, ScoreRing, Section } from '../components/ui';
import ConfirmUnmatch from '../components/ConfirmUnmatch';
import ReportUser from '../components/ReportUser';
import { areaLabel } from '../data/areas';
import { HABIT_QUESTIONS, scaleValue } from '../data/questions';
import { useT, type MessageKey } from '../i18n';
import { languageLabel, reasonLabels } from '../i18n/labels';
import { matchPercent, passesDealBreakers } from '../matching/preferences';
import { cardConditions, categoryScores, type CategoryKey } from '../matching/cardData';
import { monthLabel } from '../data/moveIn';
import { buildInsights } from '../matching/insights';
import { SHOW_PERSONALITY_SCORE, personalityCompat } from '../matching/score';
import { getProfile, useApp } from '../store/useApp';
import { cloudUser } from '../store/cloud';
import type { SwipeDir } from '../types';
import { ArrowIcon, CalendarIcon, CloseIcon, HouseIcon, LikeIcon, MapPinIcon, MessageIcon, PersonIcon, WalletIcon } from '../components/icons';
import { formatShekel } from '../data/format';
import GenderBadge from '../components/GenderBadge';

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

const CAT_LABEL: Record<CategoryKey, MessageKey> = { budget: 'card.catBudget', conditions: 'card.catConditions', lifestyle: 'card.catLifestyle', moveIn: 'card.catMoveIn' };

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
  const unmatch = useApp((s) => s.unmatch);
  const [confirming, setConfirming] = useState(false);
  // The other side unmatched while this profile was open: say so, and move focus off the buttons that just changed.
  const [ended, setEnded] = useState(false);
  // My unmatch of them has not reached the database yet: a like now would be removed with it.
  const waiting = useApp((s) => s.unmatched.includes(id)) && !!cloudUser();
  const wasMatch = useRef(isMatch);
  const endedRef = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (wasMatch.current && !isMatch) setEnded(true);
    wasMatch.current = isMatch;
  }, [isMatch]);
  useEffect(() => {
    if (ended) endedRef.current?.focus();
  }, [ended]);
  const other = getProfile(id);
  if (!other) return <Navigate to="/discover" replace />;

  // The one score on this screen is LIVING compatibility (the living habits). The separate personality percentage stays hidden
  // (SHOW_PERSONALITY_SCORE) until the team agrees on the minimum number of comparable answers.
  const living = matchPercent(me, other);
  const personalityMatch = SHOW_PERSONALITY_SCORE ? personalityCompat(me.personality, other.personality) : null;
  const insights = buildInsights(me, other, lang);
  const categories = categoryScores(me, other);
  const conditions = cardConditions(other);
  const spoken = other.languages ?? [];
  const filter = passesDealBreakers(me, other);

  function act(dir: SwipeDir) {
    if (swipe(id, dir)) setShowMatch(true);
    else navigate('/discover');
  }

  return (
    <div className="pb-28">
      <div className="relative h-72">
        <Hero name={other.name} photo={other.photo} id={other.id} className="h-full w-full" />
        <button type="button" onClick={() => navigate(-1)} className="absolute top-4 start-16 inline-flex min-h-[44px] items-center rounded-full bg-white/90 px-3 text-sm font-medium shadow">
          <ArrowIcon width={16} height={16} className="me-1 inline-block ltr:rotate-180" />{t('detail.back')}
        </button>
        <div className="absolute top-16 end-4 rounded-full bg-white p-1 shadow-lg">
          <ScoreRing score={living} size={76} />
        </div>
      </div>

      <div className="space-y-4 px-4 pt-4">
        <div>
          <h1 className="text-2xl font-extrabold"><bdi>{other.name}</bdi>, {other.age}<GenderBadge gender={other.gender} /></h1>
          <div className="text-slate-600"><bdi>{other.occupation}</bdi></div>
          <p className="mt-2 text-sm text-slate-700"><bdi>{other.bio}</bdi></p>
          {/* Hobbies the person chose, as plain tags under the bio (full profile only, not on cards). */}
          <div className="mt-3 empty:hidden"><HobbyTags profile={other} /></div>
        </div>

        <Section title={t('detail.breakdown')}>
          <div className="mb-3 space-y-3 border-b border-slate-100 pb-3">
            <Bar label={t('detail.habitsShare')} value={living} />
            {personalityMatch?.percent != null && <Bar label={t('detail.personalityShare')} value={personalityMatch.percent} />}
          </div>
          <div className="space-y-3">
            {categories.filter((c) => c.key !== 'lifestyle').map((c) => <Bar key={c.key} label={t(CAT_LABEL[c.key])} value={c.percent} />)}
          </div>
          <div className="mt-4 border-t border-slate-100 pt-3">
            <h3 className="mb-2 text-sm font-bold text-slate-600">{t('habitScale.title')}</h3>
            <HabitScaleLegend otherName={other.name} />
            <div className="space-y-4">
              {HABIT_QUESTIONS.map((q) => (
                <HabitScale key={q.key} habit={q.key} compare mine={scaleValue(me, q.key)} theirs={scaleValue(other, q.key)} />
              ))}
            </div>
            <p className="mt-3 text-xs text-slate-500">{t('habitScale.scoreNote')}</p>
          </div>
          {filter.ok ? (
            <p className="mt-3 text-xs text-emerald-700">{t('detail.passesAll')}</p>
          ) : (
            <p className="mt-3 text-xs font-medium text-coral-700">{t('detail.failsSome', { reasons: reasonLabels(lang, filter.reasons) })}</p>
          )}
        </Section>

        <Section title={t('detail.insights')}>
          <InsightsView insights={insights} otherName={other.name} />
        </Section>

        {spoken.length > 0 && (
          <Section title={t('languages.title')}>
            <ul className="flex flex-wrap gap-2">
              {spoken.map((id) => (
                <li key={id} className="rounded-full border border-brand-200 bg-brand-50 px-3 py-1 text-xs">{languageLabel(id, lang)}</li>
              ))}
            </ul>
          </Section>
        )}

        <Section title={t('practice.title')}>
          <PracticeTags profile={other} full />
        </Section>

        <Section title={t('profile.housing')}>
          <div className="space-y-1 text-sm">
            <div className="flex items-center gap-2"><WalletIcon size={18} className="shrink-0 text-brand-600" />{t('detail.upTo', { amount: formatShekel(other.filters.maxBudget, locale) })}</div>
            <div className="flex items-center gap-2"><MapPinIcon size={18} className="shrink-0 text-brand-600" />{other.filters.areas.map((a) => areaLabel(a, lang)).join(', ')}</div>
            {other.moveIn && <div className="flex items-center gap-2"><CalendarIcon size={18} className="shrink-0 text-brand-600" />{monthLabel(other.moveIn, locale)}</div>}
            {other.roommateCount && <div className="flex items-center gap-2"><PersonIcon width={18} height={18} className="shrink-0 text-brand-600" />{t('homePrefs.count')}: {roommateCountText(other.roommateCount, t('homePrefs.any'))}</div>}
            {other.housingType && <div className="flex items-center gap-2"><HouseIcon size={18} className="shrink-0 text-brand-600" />{t('homePrefs.type')}: {t(`homePrefs.${other.housingType}`)}</div>}
          </div>
        </Section>

        {hasConditions(conditions) && (
          <Section title={t('card.conditionsTitle')}>
            <ConditionSubsections required={conditions.required} excluded={conditions.excluded} withIcons />
          </Section>
        )}

        <p ref={endedRef} tabIndex={-1} role="status" className="rounded-2xl bg-white p-4 text-center text-sm font-semibold text-slate-800 shadow-sm empty:hidden">
          {ended && !isMatch ? t('detail.matchEnded') : ''}
        </p>
        {isMatch && (
          <button type="button" onClick={() => setConfirming(true)} className="min-h-[44px] w-full rounded-xl bg-slate-100 py-2 text-sm font-semibold text-coral-700">
            {t('matches.unmatch')}
          </button>
        )}
        <ReportUser id={id} name={other.name} />
      </div>

      <div className="fixed inset-x-0 bottom-0 mx-auto flex max-w-[430px] gap-3 bg-gradient-to-t from-slate-50 via-slate-50 to-transparent dark:from-[#12141f] dark:via-[#12141f] px-4 pt-6 pb-4">
        {isMatch ? (
          <Link to={`/chat/${id}`} className="flex-1 rounded-2xl bg-brand-500 py-3 text-center font-bold text-white">
            <span className="inline-flex items-center justify-center gap-2"><MessageIcon size={20} />{t('detail.chatWith', { name: other.name })}</span>
          </Link>
        ) : swiped ? (
          <div className="flex-1 rounded-2xl bg-white py-3 text-center text-sm text-slate-600 shadow-sm">
            {swiped === 'like' ? t('detail.likedWaiting') : t('detail.passed')}
          </div>
        ) : left > 0 && filter.ok && !waiting ? (
          <>
            <button type="button" onClick={() => act('pass')} className="flex-1 rounded-2xl bg-white py-3 font-bold text-coral-700 shadow">
              <span className="inline-flex items-center justify-center gap-2"><CloseIcon size={20} />{t('detail.pass')}</span>
            </button>
            <button type="button" onClick={() => act('like')} className="flex-1 rounded-2xl bg-brand-500 py-3 font-bold text-white shadow-lg shadow-brand-500/30">
              <span className="inline-flex items-center justify-center gap-2"><LikeIcon size={20} fill="currentColor" />{t('detail.like')}</span>
            </button>
          </>
        ) : null}
      </div>

      {confirming && (
        <ConfirmUnmatch name={other.name} onCancel={() => setConfirming(false)} onConfirm={() => { unmatch(id); navigate('/matches', { replace: true }); }} />
      )}

      {showMatch && <MatchModal me={me} other={other} onClose={() => navigate('/discover')} />}
    </div>
  );
}
