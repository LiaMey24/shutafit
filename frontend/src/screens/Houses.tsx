import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Avatar, PageTitle, PrimaryButton, ScoreRing, Section } from '../components/ui';
import { AREAS } from '../data/questions';
import { DEMO_HOUSES } from '../data/demoHouses';
import { useT } from '../i18n';
import { optionLabel } from '../i18n/labels';
import { houseClashes, houseScore, type House } from '../matching/house';
import { getProfile, SEED_POOL, useApp } from '../store/useApp';
import { useHouses } from '../store/useHouses';

const membersOf = (ids: string[]) => ids.flatMap((id) => getProfile(id) ?? []);
const input = 'mt-1 block w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2';

/** Households looking for one more roommate: join one, or publish my own. Demo mode (no login). */
export default function Houses() {
  const { t } = useT();
  const [tab, setTab] = useState<'join' | 'mine'>(() => (useHouses.getState().mine ? 'mine' : 'join'));
  return (
    <div className="pb-6">
      <PageTitle>{t('houses.title')}</PageTitle>
      <div className="space-y-4 px-4">
        <div role="group" aria-label={t('houses.modeLabel')} className="flex rounded-2xl bg-white p-1 shadow-sm">
          {([['join', t('houses.tabJoin')], ['mine', t('houses.tabMine')]] as const).map(([id, label]) => (
            <button key={id} type="button" aria-pressed={tab === id} onClick={() => setTab(id)} className={`min-h-[44px] flex-1 rounded-xl text-sm font-bold ${tab === id ? 'bg-brand-500 text-white' : 'text-slate-600'}`}>
              {label}
            </button>
          ))}
        </div>
        {tab === 'join' ? <JoinList /> : <MyHouse />}
        <p className="text-center text-xs text-slate-600">{t('houses.demoNote')}</p>
      </div>
    </div>
  );
}

function JoinList() {
  const { t, lang, locale } = useT();
  const me = useApp((s) => s.me)!;
  const requests = useHouses((s) => s.requests);
  const rows = DEMO_HOUSES.map((house) => {
    const members = membersOf(house.memberIds);
    return { house, members, score: houseScore(me, members), ok: houseClashes(me, house, members).length === 0 };
  });
  const shown = rows.filter((r) => r.ok).sort((a, b) => b.score - a.score);
  const hidden = rows.length - shown.length;

  return (
    <>
      <p className="text-sm text-slate-600">{t('houses.joinIntro')}</p>
      <ul className="space-y-3">
        {shown.map(({ house, members, score }) => (
          <li key={house.id}>
            <Link to={`/houses/${house.id}`} className="block rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="flex items-start gap-3">
                <div className="min-w-0 flex-1">
                  <h2 className="font-bold">{members.map((m) => m.name).join(', ')}</h2>
                  <p className="text-xs text-slate-600">{t('houses.perMonth', { area: optionLabel(lang, AREAS, house.area), rent: house.rent.toLocaleString(locale) })}</p>
                </div>
                <ScoreRing score={score} size={48} />
              </div>
              <p className="mt-2 text-sm text-slate-700">{house.about}</p>
              <div className="mt-3 flex items-center gap-2">
                <div className="flex">
                  {members.map((m) => (
                    <Avatar key={m.id} name={m.name} photo={m.photo} id={m.id} className="-me-2 h-9 w-9 border-2 border-white" />
                  ))}
                </div>
                {requests[house.id] && (
                  <span className="ms-auto rounded-full bg-brand-100 px-2 py-0.5 text-xs font-bold text-brand-700">{requests[house.id] === 'accepted' ? t('houses.approved') : t('houses.requested')}</span>
                )}
              </div>
            </Link>
          </li>
        ))}
      </ul>
      {shown.length === 0 && <p className="text-sm text-slate-600">{t('houses.none')}</p>}
      {hidden > 0 && <p className="text-center text-xs text-slate-600">{t('houses.hidden', { n: hidden })}</p>}
    </>
  );
}

function MyHouse() {
  const mine = useHouses((s) => s.mine);
  return mine ? <Candidates house={mine} /> : <PublishForm />;
}

function PublishForm() {
  const { t, lang } = useT();
  const me = useApp((s) => s.me)!;
  const matches = useApp((s) => s.matches);
  const publish = useHouses((s) => s.publish);
  const [area, setArea] = useState('');
  const [rent, setRent] = useState(me.filters.maxBudget);
  const [about, setAbout] = useState('');
  const [picked, setPicked] = useState<string[]>([]);
  const people = matches.flatMap((m) => getProfile(m.profileId) ?? []);
  const valid = area && picked.length > 0 && rent > 0;

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!valid) return;
    publish({ id: 'mine', area, rent, about: about.trim(), memberIds: picked });
  }

  if (people.length === 0) {
    return (
      <p className="text-sm text-slate-600">
        {t('houses.needMatch')} <Link to="/discover" className="font-bold text-brand-600">{t('houses.discover')}</Link>
      </p>
    );
  }

  return (
    <Section title={t('houses.publishTitle')}>
      <form onSubmit={onSubmit} className="space-y-3">
        <fieldset>
          <legend className="mb-1 text-sm font-medium">{t('houses.who')}</legend>
          {people.map((p) => (
            <label key={p.id} className="flex items-center gap-2 py-1 text-sm">
              <input type="checkbox" checked={picked.includes(p.id)} disabled={!picked.includes(p.id) && picked.length >= 3} onChange={(e) => setPicked(e.target.checked ? [...picked, p.id] : picked.filter((x) => x !== p.id))} />
              {p.name}
            </label>
          ))}
        </fieldset>
        <label className="block text-sm font-medium">
          {t('houses.where')}
          <select value={area} onChange={(e) => setArea(e.target.value)} className={input}>
            <option value="">—</option>
            {AREAS.map((a) => (
              <option key={a.id} value={a.id}>
                {optionLabel(lang, AREAS, a.id)}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-sm font-medium">
          {t('houses.rent')}
          <input type="number" inputMode="numeric" min={500} max={20000} value={rent || ''} onChange={(e) => setRent(Number(e.target.value))} className={input} />
        </label>
        <label className="block text-sm font-medium">
          {t('houses.about')}
          <textarea value={about} onChange={(e) => setAbout(e.target.value)} maxLength={200} className={`${input} min-h-20`} />
        </label>
        <PrimaryButton type="submit" disabled={!valid} className="w-full">
          {t('houses.publish')}
        </PrimaryButton>
      </form>
    </Section>
  );
}

function Candidates({ house }: { house: House }) {
  const { t, lang, locale } = useT();
  const me = useApp((s) => s.me)!;
  const invites = useHouses((s) => s.invites);
  const invite = useHouses((s) => s.invite);
  const unpublish = useHouses((s) => s.unpublish);
  const members = [me, ...membersOf(house.memberIds)];
  const candidates = SEED_POOL.filter((p) => !house.memberIds.includes(p.id) && houseClashes(p, house, members).length === 0)
    .map((p) => ({ p, score: houseScore(p, members) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 6);

  return (
    <>
      <Section title={t('houses.myGroup')}>
        <p className="text-xs text-slate-600">{t('houses.perMonth', { area: optionLabel(lang, AREAS, house.area), rent: house.rent.toLocaleString(locale) })} · {members.map((m) => (m === me ? t('houses.you') : m.name)).join(', ')}</p>
        {house.about && <p className="mt-1 text-sm">{house.about}</p>}
        <button type="button" onClick={unpublish} className="mt-2 text-sm font-bold text-brand-700 underline">
          {t('houses.unpublish')}
        </button>
      </Section>
      <h2 className="font-bold">{t('houses.candidates')}</h2>
      {candidates.length === 0 && <p className="text-sm text-slate-600">{t('houses.noCandidates')}</p>}
      <ul className="space-y-2">
        {candidates.map(({ p, score }) => (
          <li key={p.id} className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
            <Link to={`/profile/${p.id}`} className="flex min-w-0 flex-1 items-center gap-3">
              <Avatar name={p.name} photo={p.photo} id={p.id} className="h-12 w-12" />
              <span className="min-w-0">
                <b className="block">{p.name}, {p.age}</b>
                <span className="block truncate text-xs text-slate-600">{p.occupation}</span>
              </span>
            </Link>
            <ScoreRing score={score} size={44} />
            {invites[p.id] ? (
              <span role="status" className="w-20 text-center text-xs font-bold text-brand-700">{invites[p.id] === 'accepted' ? t('houses.accepted') : t('houses.invited')}</span>
            ) : (
              <button type="button" onClick={() => invite(p.id)} aria-label={t('houses.inviteNamed', { name: p.name })} className="min-h-[40px] w-20 rounded-xl bg-brand-500 text-sm font-bold text-white">
                {t('houses.invite')}
              </button>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}
