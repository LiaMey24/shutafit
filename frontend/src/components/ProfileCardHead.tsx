import type { ReactNode } from 'react';
import { areaLabel } from '../data/areas';
import { monthLabel } from '../data/moveIn';
import { useT } from '../i18n';
import type { Profile } from '../types';
import { Hero, ScoreRing } from './ui';
import { formatShekel } from '../data/format';
import GenderBadge from './GenderBadge';

/**
 * Fixed upper section of the Discover card (Stitch screens 07–09): photo, name and age, occupation,
 * optional match ring (not shown when previewing my own card: the score is per viewer) and the
 * area / budget / move-in strip. `overlay` is rendered inside the photo (swipe stamps).
 */
export default function ProfileCardHead({ profile, score, overlay }: { profile: Profile; score?: number; overlay?: ReactNode }) {
  const { t, lang, locale } = useT();
  // All areas stay readable: wrapped (never cut off with an ellipsis); beyond three, the rest is a "+N" and the
  // complete list is in the title tooltip and on the full profile.
  const allAreas = profile.filters.areas.map((a) => areaLabel(a, lang));
  const areas = allAreas.slice(0, 3).join(' · ') + (allAreas.length > 3 ? ` +${allAreas.length - 3}` : '');
  const areasFull = allAreas.join(', ');
  const budget = t('card.upToPerMonth', { amount: formatShekel(profile.filters.maxBudget, locale) });
  const moveIn = profile.moveIn ? monthLabel(profile.moveIn, locale) : t('card.flexible');
  return (
    <>
      <div className="relative h-[27%] min-h-[calc(13rem-104px)] shrink-0">
        <Hero name={profile.name} photo={profile.photo} id={profile.id} alt={t('card.photoAlt', { name: profile.name })} className="h-full w-full" />
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/35 to-transparent p-4 pt-14 text-white">
          <h2 id={`card-${profile.id}`} className="text-2xl font-extrabold leading-tight">
            <bdi>{profile.name}</bdi>, {profile.age}
            <GenderBadge gender={profile.gender} />
          </h2>
          {profile.occupation && <div className="text-sm"><bdi>{profile.occupation}</bdi></div>}
        </div>
        {score !== undefined && (
          <div className="absolute top-3 end-3 rounded-full bg-white/95 p-1 shadow-md">
            <ScoreRing score={score} size={52} />
          </div>
        )}
        {overlay}
      </div>

      <dl className="flex shrink-0 flex-wrap border-b border-slate-200 bg-brand-50 py-2 text-center [&>div+div]:border-s [&>div+div]:border-slate-200">
        <div className="min-w-[min(100%,5rem)] flex-[1.35] px-1">
          <dt className="text-[0.6875rem] text-slate-600">{t('card.area')}</dt>
          <dd title={areasFull} className="break-words text-[0.8125rem] font-semibold leading-tight">{areas}</dd>
        </div>
        <div className="min-w-min flex-1 px-1">
          <dt className="text-[0.6875rem] text-slate-600">{t('card.budget')}</dt>
          <dd className="break-words text-[0.8125rem] font-semibold leading-tight text-brand-600">{budget}</dd>
        </div>
        <div className="min-w-min flex-1 px-1">
          <dt className="text-[0.6875rem] text-slate-600">{t('card.moveIn')}</dt>
          <dd className="break-words text-[0.8125rem] font-semibold leading-tight">{moveIn}</dd>
        </div>
      </dl>
    </>
  );
}
