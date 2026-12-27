import { useId } from 'react';
import { useT, type MessageKey } from '../i18n';
import { habitLevel, habitQuestion } from '../i18n/labels';
import { radioKeys } from './ui';
import { scalePositions } from '../data/questions';
import type { ScaleKey } from '../types';

const TITLE: Record<ScaleKey, MessageKey> = {
  cleanliness: 'habitScale.cleanliness',
  noise: 'habitScale.noise',
  socialBattery: 'habitScale.socialBattery',
  weekendHome: 'habitScale.weekendHome',
  guests: 'habitScale.guests',
  partner: 'habitScale.partner',
  presence: 'habitScale.presence',
};

/** A real answer is 1–5. Anything else (0, missing) is "not answered": no marker and no invented default. */
const answered = (v: number | undefined): v is number => v !== undefined && Number.isInteger(v) && v >= 1 && v <= 5;

/**
 * One five-position scale for a living habit, drawn from the existing 1–5 questionnaire answer (the order along the page
 * direction is `scalePositions`, which never changes what the stored value means). The same component is used by
 * My Profile (one marker + the selected label) and by the full-profile comparison (two markers).
 *
 *  - you: filled circle (brand purple)
 *  - the other person: larger diamond (amber), drawn behind, so when both answers are equal the circle sits inside the
 *    diamond and the two stay distinguishable by shape, not only by colour.
 */
export default function HabitScale({ habit, mine, theirs, compare = false }: { habit: ScaleKey; mine: number | undefined; theirs?: number; compare?: boolean }) {
  const { t, lang } = useT();
  const title = t(TITLE[habit]);
  const label = (v: number | undefined) => (answered(v) ? habitLevel(lang, habit, v) : t('habitScale.unanswered'));
  const aria = compare
    ? `${title}. ${t('habitScale.you')}: ${label(mine)}. ${t('habitScale.other')}: ${label(theirs)}`
    : `${title}: ${label(mine)}`;
  return (
    <div>
      <div className="mb-1 flex items-baseline justify-between gap-3 text-sm">
        <span className="font-medium">{title}</span>
        {!compare && <span className={`text-end font-semibold ${answered(mine) ? 'text-brand-700' : 'text-slate-500'}`}>{label(mine)}</span>}
      </div>
      <div role="img" aria-label={aria} className="relative">
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-[10%] top-1/2 h-0.5 -translate-y-1/2 rounded-full bg-slate-200" />
        <div aria-hidden="true" className="relative grid h-7 grid-cols-5 items-center justify-items-center">
          {scalePositions(habit).map((pos) => (
            <div key={pos} className="relative flex h-7 w-full items-center justify-center">
              <span className="h-1.5 w-1.5 rounded-full bg-slate-300" />
              {compare && answered(theirs) && theirs === pos && (
                <span data-marker="other" className="absolute h-4 w-4 rotate-45 rounded-[3px] bg-amber-500 ring-1 ring-white" />
              )}
              {answered(mine) && mine === pos && (
                <span data-marker="you" className={`absolute rounded-full bg-brand-600 ring-1 ring-white ${compare ? 'h-3 w-3' : 'h-3.5 w-3.5'}`} />
              )}
            </div>
          ))}
        </div>
      </div>
      <div aria-hidden="true" className="mt-0.5 flex justify-between gap-2 text-[11px] text-slate-500">
        <span>{habitLevel(lang, habit, scalePositions(habit)[0])}</span>
        <span className="text-end">{habitLevel(lang, habit, scalePositions(habit)[4])}</span>
      </div>
      {compare && (
        <p className="sr-only">
          {t('habitScale.you')}: {label(mine)}. {t('habitScale.other')}: {label(theirs)}.
        </p>
      )}
    </div>
  );
}

/** Legend for the comparison: which marker is you and which is the other person (shape and colour). */
export function HabitScaleLegend({ otherName }: { otherName: string }) {
  const { t } = useT();
  return (
    <p className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
      <span className="inline-flex items-center gap-1.5">
        <span aria-hidden="true" className="h-3 w-3 rounded-full bg-brand-600 ring-1 ring-white" />
        {t('habitScale.you')}
      </span>
      <span className="inline-flex items-center gap-1.5">
        <span aria-hidden="true" className="h-3 w-3 rotate-45 rounded-[3px] bg-amber-500 ring-1 ring-white" />
        <bdi>{otherName}</bdi>
      </span>
    </p>
  );
}

/**
 * The same five-position scale as an input (onboarding and My Profile editing). It writes the existing 1–5 answer, so
 * nothing about the questionnaire changes: same question, same five answers, same values, in `scalePositions` order. With no answer yet no position is selected and nothing is assumed: the person must pick one.
 *
 * It is a radio group: each position is a 44 px button named by its full answer text; arrow keys follow the reading
 * direction (`radioKeys`), Tab enters the group at the selected position (or the first one when unanswered).
 */
export function HabitScaleInput({ habit, value, onChange, showTitle = true }: { habit: ScaleKey; value: number | undefined; onChange: (v: number) => void; showTitle?: boolean }) {
  const { t, lang } = useT();
  const labelId = useId();
  const hintId = useId();
  const { question, hint, options } = habitQuestion(lang, habit);
  const has = answered(value);
  const title = t(TITLE[habit]);
  return (
    <div role="radiogroup" aria-labelledby={labelId} aria-describedby={hint ? hintId : undefined}>
      {/* The scale title appears once (as the card title in forms, or here); the selected answer is described once, under the scale. */}
      <span id={labelId} className={showTitle ? 'mb-1 block text-sm font-medium' : 'sr-only'}>{title}</span>
      <p className="mb-1 text-sm text-slate-700">{question}</p>
      {hint && <p id={hintId} className="mb-1 text-xs text-slate-600">{hint}</p>}
      <div className="relative">
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-[10%] top-1/2 h-0.5 -translate-y-1/2 rounded-full bg-slate-200" />
        <div className="relative grid grid-cols-5">
          {scalePositions(habit).map((pos, i) => {
            const on = has && value === pos;
            return (
              <button
                key={pos}
                type="button"
                role="radio"
                aria-checked={on}
                aria-label={options[pos - 1]}
                tabIndex={on || (!has && i === 0) ? 0 : -1}
                onKeyDown={(e) => radioKeys(e, i, 5, (to) => onChange(scalePositions(habit)[to]))}
                onClick={() => onChange(pos)}
                className="group flex h-11 w-full items-center justify-center rounded-lg"
              >
                {on ? (
                  <span data-marker="you" className="h-4 w-4 rounded-full bg-brand-600 ring-2 ring-white" />
                ) : (
                  <span className="h-3.5 w-3.5 rounded-full border-2 border-slate-300 bg-white group-hover:border-brand-400" />
                )}
              </button>
            );
          })}
        </div>
      </div>
      <div aria-hidden="true" className="flex justify-between gap-2 text-[11px] text-slate-500">
        <span>{habitLevel(lang, habit, scalePositions(habit)[0])}</span>
        <span className="text-end">{habitLevel(lang, habit, scalePositions(habit)[4])}</span>
      </div>
      <p aria-live="polite" className={has ? 'mt-2 rounded-lg bg-brand-50 px-3 py-2 text-sm text-brand-700' : 'mt-2 px-1 text-sm text-slate-500'}>{has ? options[value - 1] : t('habitScale.choose')}</p>
    </div>
  );
}
