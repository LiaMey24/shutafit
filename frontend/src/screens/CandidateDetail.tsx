import { useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import MatchModal from '../components/MatchModal';
import HabitScale, { HabitScaleLegend } from '../components/HabitScale';
import { ConditionSubsections, hasConditions, LifestyleTags } from '../components/ConditionUI';
import { Hero, ScoreRing, Section } from '../components/ui';
import { ALL_HOBBIES, HABIT_QUESTIONS } from '../data/questions';
import { areaText } from '../data/areaText';
import { petSummary } from '../data/petSummary';
import { useT, type MessageKey } from '../i18n';
import { languageLabel, optionLabel } from '../i18n/labels';
import { passesHardFilters } from '../matching/hardFilters';
import { cardConditions, cardLifestyle, categoryScores, type CategoryKey } from '../matching/cardData';
import { monthLabel } from '../data/moveIn';
import { matchScore } from '../matching/score';
import { getProfile, useApp } from '../store/useApp';
import type { SwipeDir } from '../types';
import { ArrowIcon, CalendarIcon, CloseIcon, LikeIcon, MapPinIcon, MessageIcon, PetsIcon, WalletIcon } from '../components/icons';
import { formatShekel } from '../data/format';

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

const CAT_LABEL: Record<CategoryKey, MessageKey> = { budget: 'card.catBudget', area: 'card.catArea', conditions: 'card.catConditions', lifestyle: 'card.catLifestyle', moveIn: 'card.catMoveIn' };

/** The matching engine reports deal-breaker reasons as Hebrew words (not changed); map them to dictionary keys. */
const REASON_KEYS: Record<string, MessageKey> = {
  'עישון': 'detail.reasonSmoking',
  'חיית מחמד': 'detail.reasonPets',
  'כשרות': 'detail.reasonKosher',
  'שמירת שבת': 'detail.reasonShabbat',
  'תקציב': 'detail.reasonBudget',
  'אזור': 'detail.reasonArea',
};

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
  const categories = categoryScores(me, other);
  // Hobbies under the bio, as plain text tags (full profile only: not on the Discover card or the card preview).
  const hobbyNames = (other.personality.hobbies ?? []).map((id) => optionLabel(lang, ALL_HOBBIES, id));
  const conditions = cardConditions(other);
  const traits = cardLifestyle(other);
  const spoken = other.languages ?? [];
  const filter = passesHardFilters(me.filters, other.filters);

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
          <ScoreRing score={score.total} size={76} />
        </div>
      </div>

      <div className="space-y-4 px-4 pt-4">
        <div>
          <h1 className="text-2xl font-extrabold"><bdi>{other.name}</bdi>, {other.age}</h1>
          <div className="text-slate-600"><bdi>{other.occupation}</bdi></div>
          <p className="mt-2 text-sm text-slate-700"><bdi>{other.bio}</bdi></p>
          {hobbyNames.length > 0 && (
            <div className="mt-3">
              <h2 className="mb-1.5 text-xs font-medium text-slate-600">{t('card.hobbies')}</h2>
              <ul className="flex flex-wrap gap-2">
                {hobbyNames.map((name) => (
                  <li key={name} className="rounded-full border border-brand-200 bg-brand-50 px-3.5 py-1.5 text-sm">{name}</li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <Section title={t('detail.breakdown')}>
          <div className="space-y-3">
            {categories.map((c) => <Bar key={c.key} label={t(CAT_LABEL[c.key])} value={c.percent} />)}
          </div>
          <div className="mt-4 border-t border-slate-100 pt-3">
            <h3 className="mb-2 text-sm font-bold text-slate-600">{t('habitScale.title')}</h3>
            <HabitScaleLegend otherName={other.name} />
            <div className="space-y-4">
              {HABIT_QUESTIONS.map((q) => (
                <HabitScale key={q.key} habit={q.key} compare mine={me.habits[q.key]} theirs={other.habits[q.key]} />
              ))}
            </div>
            <p className="mt-3 text-xs text-slate-500">{t('habitScale.scoreNote')}</p>
          </div>
          {filter.ok ? (
            <p className="mt-3 text-xs text-emerald-700">{t('detail.passesAll')}</p>
          ) : (
            <p className="mt-3 text-xs font-medium text-coral-700">{t('detail.failsSome', { reasons: filter.reasons.map((r) => (REASON_KEYS[r] ? t(REASON_KEYS[r]) : r)).join(', ') })}</p>
          )}
        </Section>

        <Section title={t('detail.logistics')}>
          <div className="space-y-3 text-sm">
            <div className="space-y-1">
              <div className="flex items-center gap-2"><WalletIcon size={18} className="shrink-0 text-brand-600" />{t('detail.upTo', { amount: formatShekel(other.filters.maxBudget, locale) })}</div>
              <div className="flex items-center gap-2"><MapPinIcon size={18} className="shrink-0 text-brand-600" />{other.filters.areas.map((a) => areaText(lang, a)).join(', ')}</div>
              {other.filters.hasPet && petSummary(other.filters, lang) && <div className="flex items-center gap-2"><PetsIcon size={18} className="shrink-0 text-brand-600" /><bdi>{petSummary(other.filters, lang)}</bdi></div>}
              {other.moveIn && <div className="flex items-center gap-2"><CalendarIcon size={18} className="shrink-0 text-brand-600" />{monthLabel(other.moveIn, locale)}</div>}
            </div>
            {spoken.length > 0 && (
              <div>
                <h3 className="mb-1.5 text-xs font-medium text-slate-600">{t('card.spokenLanguages')}</h3>
                <ul className="flex flex-wrap gap-2">
                  {spoken.map((id) => (
                    <li key={id} className="rounded-full border border-brand-200 bg-brand-50 px-3 py-1 text-xs">{languageLabel(id, lang)}</li>
                  ))}
                </ul>
              </div>
            )}
            {hasConditions(conditions) && (
              <div>
                <h3 className="mb-2 text-xs font-medium text-slate-600">{t('card.conditionsTitle')}</h3>
                <ConditionSubsections required={conditions.required} excluded={conditions.excluded} withIcons />
              </div>
            )}
            {traits.length > 0 && (
              <div>
                <h3 className="mb-1.5 text-xs font-medium text-slate-600">{t('card.lifestyleTitle')}</h3>
                <LifestyleTags ids={traits} />
              </div>
            )}
          </div>
        </Section>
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
        ) : left > 0 && filter.ok ? (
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

      {showMatch && <MatchModal me={me} other={other} onClose={() => navigate('/discover')} />}
    </div>
  );
}
