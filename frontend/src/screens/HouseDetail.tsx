import { Link, Navigate, useParams } from 'react-router-dom';
import HabitScale from '../components/HabitScale';
import { Avatar, PrimaryButton, ScoreRing, Section } from '../components/ui';
import { AREAS } from '../data/questions';
import { DEMO_HOUSES } from '../data/demoHouses';
import { HABIT_QUESTIONS } from '../data/questions';
import { useT } from '../i18n';
import { optionLabel } from '../i18n/labels';
import { houseClashes, houseHabits, houseScore } from '../matching/house';
import { getProfile, useApp } from '../store/useApp';
import { useHouses } from '../store/useHouses';

export default function HouseDetail() {
  const { t, lang, locale } = useT();
  const { id } = useParams();
  const me = useApp((s) => s.me)!;
  const house = DEMO_HOUSES.find((h) => h.id === id);
  const request = useHouses((s) => (house ? s.requests[house.id] : undefined));
  const requestToJoin = useHouses((s) => s.requestToJoin);
  const members = house?.memberIds.flatMap((m) => getProfile(m) ?? []) ?? [];
  if (!house || houseClashes(me, house, members).length > 0) return <Navigate to="/groups" replace />;
  const average = houseHabits(members);

  return (
    <div className="space-y-4 px-4 pt-16 pb-8">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <Link to="/groups" className="text-sm font-bold text-brand-700">
            <span aria-hidden="true" className="inline-block ltr:-scale-x-100">→ </span>{t('houses.back')}
          </Link>
          <h1 className="mt-1 text-2xl font-extrabold">{members.map((m) => m.name).join(', ')}</h1>
          <p className="text-sm text-slate-600">{t('houses.perMonth', { area: optionLabel(lang, AREAS, house.area), rent: house.rent.toLocaleString(locale) })}</p>
        </div>
        <ScoreRing score={houseScore(me, members)} />
      </div>
      <p className="text-slate-700">{house.about}</p>

      <Section title={t('houses.who_lives')}>
        <ul className="space-y-2">
          {members.map((m) => (
            <li key={m.id}>
              <Link to={`/profile/${m.id}`} className="flex items-center gap-3">
                <Avatar name={m.name} photo={m.photo} id={m.id} className="h-11 w-11" />
                <span>
                  <b className="block">{m.name}, {m.age}</b>
                  <span className="block text-xs text-slate-600">{m.occupation}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </Section>

      <Section title={t('houses.compare')}>
        <div className="space-y-4">
          {HABIT_QUESTIONS.map((q) => (
            <HabitScale key={q.key} habit={q.key} mine={me.habits[q.key]} theirs={Math.round(average[q.key])} compare otherLabel={t('houses.average')} />
          ))}
        </div>
      </Section>

      <p role="status" className="text-center text-sm font-bold text-brand-700 empty:hidden">
        {request === 'accepted' ? t('houses.okSim') : request === 'pending' ? t('houses.pending') : ''}
      </p>
      {!request && (
        <PrimaryButton className="w-full" onClick={() => requestToJoin(house.id)}>
          {t('houses.request')}
        </PrimaryButton>
      )}
    </div>
  );
}
