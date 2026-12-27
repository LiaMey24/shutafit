import { useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import MatchModal from '../components/MatchModal';
import { Hero, InsightsView, ScoreRing, Section } from '../components/ui';
import { areaLabel } from '../data/areas';
import { petSummary } from '../data/petSummary';
import { HABIT_QUESTIONS, HOBBIES, MUSIC, SHOWS, SOCIAL_QUESTION, labelOf, weekendLabels } from '../data/questions';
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
  return (
    <div className="flex flex-wrap gap-1.5">
      {ids.map((id) => (
        <span key={id} className="rounded-full bg-brand-50 px-2.5 py-1 text-xs text-brand-700">
          {labelOf(list, id)}
        </span>
      ))}
    </div>
  );
}

function filterSummary(p: Profile) {
  const f = p.filters;
  return [
    f.smokes ? '🚬 מעשן/ת' : '🚭 לא מעשן/ת',
    f.hasPet ? `🐾 ${petSummary(f)}` : null,
    !f.okWithPet ? '🙅 בלי חיות מחמד' : null,
    f.okWithPet && f.petAttitude === 'preferNot' ? '🐾 מעדיף/ה בלי חיות מחמד' : null,
    f.keepsKosher ? '✡️ שומר/ת כשרות' : null,
    f.keepsShabbat ? '🕯️ שומר/ת שבת' : null,
  ].filter(Boolean) as string[];
}

export default function CandidateDetail() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const me = useApp((s) => s.me)!;
  const swiped = useApp((s) => s.swipes[id]);
  const isMatch = useApp((s) => s.matches.some((m) => m.profileId === id));
  const swipe = useApp((s) => s.swipe);
  const left = useApp((s) => s.swipesLeft());
  const [showMatch, setShowMatch] = useState(false);
  const other = getProfile(id);
  if (!other) return <Navigate to="/discover" replace />;

  const score = matchScore(me, other);
  const insights = buildInsights(me, other);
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
        <button type="button" onClick={() => navigate(-1)} className="absolute top-4 start-16 rounded-full bg-white/90 px-3 py-1.5 text-sm font-medium shadow">
          <span aria-hidden="true">→</span> חזרה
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

        <Section title="פירוט ההתאמה">
          <div className="space-y-3">
            <Bar label="הרגלי מגורים (60%)" value={score.habits} />
            <Bar label="אישיות ותחומי עניין (40%)" value={score.personality} />
          </div>
          {filter.ok ? (
            <p className="mt-3 text-xs text-emerald-700">✓ עומד/ת בכל תנאי הסף שלך</p>
          ) : (
            <p className="mt-3 text-xs font-medium text-coral-700">✕ לא עומד/ת בתנאי הסף: {filter.reasons.join(', ')}</p>
          )}
        </Section>

        <Section title="חפיפה ופערים">
          <InsightsView insights={insights} otherName={other.name} />
        </Section>

        <Section title="השוואת הרגלים">
          <div role="table" aria-label={`השוואת הרגלים ביניך לבין ${other.name}`} className="divide-y divide-slate-100 text-sm">
            <div role="row" className="grid grid-cols-3 pb-1.5 text-xs font-bold text-slate-600">
              <span role="columnheader">נושא</span>
              <span role="columnheader">את/ה</span>
              <span role="columnheader">{other.name}</span>
            </div>
            {scaleRows.map(({ q, mine, theirs }) => {
              const gap = Math.abs(mine - theirs);
              return (
                <div key={q.key} role="row" className="grid grid-cols-3 py-2">
                  <span role="rowheader" className="font-medium">{q.topic}</span>
                  <span role="cell">{q.levels[mine - 1]}</span>
                  <span role="cell" className={gap >= 2 ? 'font-semibold text-amber-700' : gap === 0 ? 'text-emerald-700' : ''}>
                    {gap >= 2 && <span aria-hidden="true">⚡ </span>}
                    {gap === 0 && <span aria-hidden="true">✓ </span>}
                    {q.levels[theirs - 1]}
                    {gap >= 2 && <span className="sr-only"> (פער)</span>}
                    {gap === 0 && <span className="sr-only"> (זהה)</span>}
                  </span>
                </div>
              );
            })}
          </div>
          <p className="mt-2 text-xs text-slate-600">⚡ פער של 2 נקודות ומעלה · ✓ זהה לשלך</p>
        </Section>

        <Section title="תנאים ולוגיסטיקה">
          <div className="space-y-1 text-sm">
            <div><span aria-hidden="true">💰 </span>עד ₪{other.filters.maxBudget.toLocaleString('he-IL')} לחודש</div>
            <div><span aria-hidden="true">📍 </span>{other.filters.areas.map(areaLabel).join(', ')}</div>
            <div className="flex flex-wrap gap-x-3">{filterSummary(other).map((t) => <span key={t}>{t}</span>)}</div>
          </div>
        </Section>

        <Section title="אישיות ו-Vibe">
          <div className="space-y-3 text-sm">
            {other.personality.weekend.length > 0 && <div>סופ״ש: {weekendLabels(other.personality.weekend)}</div>}
            <Tags ids={other.personality.hobbies} list={HOBBIES} />
            {/* "Don't care" answers our question; on someone's profile it would have no context. */}
            <Tags ids={other.personality.shows.filter((s) => s !== 'any')} list={SHOWS} />
            <Tags ids={other.personality.music} list={MUSIC} />
          </div>
        </Section>
      </div>

      <div className="fixed inset-x-0 bottom-0 mx-auto flex max-w-[430px] gap-3 bg-gradient-to-t from-slate-50 via-slate-50 to-transparent dark:from-[#12141f] dark:via-[#12141f] px-4 pt-6 pb-4">
        {isMatch ? (
          <Link to={`/chat/${id}`} className="flex-1 rounded-2xl bg-brand-500 py-3 text-center font-bold text-white">
            <span aria-hidden="true">💬 </span>לצ׳אט עם {other.name}
          </Link>
        ) : swiped ? (
          <div className="flex-1 rounded-2xl bg-white py-3 text-center text-sm text-slate-600 shadow-sm">
            {swiped === 'like' ? 'סימנת שמתאים לך, עדיין אין התאמה הדדית' : 'סימנת „לא הפעם”'}
          </div>
        ) : left > 0 && filter.ok ? (
          <>
            <button type="button" onClick={() => act('pass')} className="flex-1 rounded-2xl bg-white py-3 font-bold text-coral-700 shadow">
              <span aria-hidden="true">✕ </span>לא הפעם
            </button>
            <button type="button" onClick={() => act('like')} className="flex-1 rounded-2xl bg-brand-500 py-3 font-bold text-white shadow-lg shadow-brand-500/30">
              <span aria-hidden="true">♥ </span>מתאים לי
            </button>
          </>
        ) : null}
      </div>

      {showMatch && <MatchModal me={me} other={other} onClose={() => navigate('/discover')} />}
    </div>
  );
}
