import { useId, type ButtonHTMLAttributes, type KeyboardEvent, type ReactNode } from 'react';
import type { Option } from '../data/questions';
import type { Gap, Insights } from '../matching/insights';
import { useT, type MessageKey } from '../i18n';
import { GapIcon } from './icons';

const GRADIENTS = [
  'from-brand-400 to-brand-700',
  'from-coral-400 to-brand-500',
  'from-emerald-400 to-teal-600',
  'from-amber-400 to-coral-500',
  'from-sky-400 to-brand-600',
  'from-pink-400 to-fuchsia-600',
];

function hash(s: string) {
  let h = 0;
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) | 0;
  return Math.abs(h);
}

/** Placeholder for people without a picture. Takes its color from the text color. */
function Silhouette() {
  return (
    <svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="xMidYMax meet" fill="currentColor" className="h-full w-full">
      <circle cx={50} cy={38} r={19} />
      <path d="M12 100c0-24 16-37 38-37s38 13 38 37Z" />
    </svg>
  );
}

const placeholder = (id: string) =>
  `flex shrink-0 justify-center overflow-hidden bg-gradient-to-br text-white/90 ${GRADIENTS[hash(id) % GRADIENTS.length]}`;

/** Small avatar: photo, or a silhouette on the person's gradient. Decorative: every place that shows it also shows the name as text. */
export function Avatar({ photo, id, className = 'h-12 w-12' }: { photo?: string; id: string; className?: string }) {
  if (photo) return <img src={photo} alt="" className={`${className} shrink-0 rounded-full object-cover`} />;
  return (
    <div aria-hidden="true" className={`${className} rounded-full ${placeholder(id)}`}>
      <Silhouette />
    </div>
  );
}

/** Large hero image for cards: photo or a gradient with the initial. */
export function Hero({ name, photo, id, className = '', alt }: { name: string; photo?: string; id: string; className?: string; alt?: string }) {
  const { t } = useT();
  if (photo) return <img src={photo} alt={alt ?? t('card.photoAlt', { name })} className={`${className} object-cover`} draggable={false} />;
  return (
    <div aria-hidden="true" className={`${className} ${placeholder(id)}`}>
      <Silhouette />
    </div>
  );
}

export function scoreColor(score: number) {
  if (score >= 75) return '#16a34a';
  if (score >= 55) return '#6b3fa0';
  return '#f59e0b';
}

/** Dictionary key for the text level of a score, so the tier is never conveyed by the ring color alone. */
export function scoreLevelKey(score: number): MessageKey {
  if (score >= 75) return 'score.high';
  if (score >= 55) return 'score.mid';
  return 'score.low';
}

export function ScoreRing({ score, size = 64 }: { score: number; size?: number }) {
  const { t } = useT();
  const r = size / 2 - 5;
  const c = 2 * Math.PI * r;
  return (
    <div role="img" aria-label={`${score}% ${t(scoreLevelKey(score))}`} className="relative shrink-0" style={{ width: size, height: size }}>
      <svg aria-hidden="true" width={size} height={size} className="score-ring -rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} strokeWidth={5} className="fill-white stroke-[#ece9f8] dark:fill-[#1c1f30] dark:stroke-[#3a3f5c]" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={scoreColor(score)}
          strokeWidth={5}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - score / 100)}
        />
      </svg>
      <div aria-hidden="true" className="absolute inset-0 flex flex-col items-center justify-center leading-none">
        <span dir="ltr" className="font-extrabold text-slate-800" style={{ fontSize: size * 0.28 }}>{score}%</span>
        {size >= 64 && <span className="mt-0.5 text-[0.625rem] text-slate-600">{t('score.caption')}</span>}
      </div>
    </div>
  );
}

/** Arrow-key navigation for a custom radiogroup (Down, or Left in RTL = next; Up, or Right in RTL = previous). */
export function radioKeys(e: KeyboardEvent<HTMLElement>, index: number, count: number, select: (i: number) => void) {
  const rtl = getComputedStyle(e.currentTarget).direction === 'rtl';
  let next: number;
  switch (e.key) {
    case 'ArrowDown':
      next = index + 1;
      break;
    case 'ArrowUp':
      next = index - 1;
      break;
    case 'ArrowLeft':
      next = rtl ? index + 1 : index - 1;
      break;
    case 'ArrowRight':
      next = rtl ? index - 1 : index + 1;
      break;
    case 'Home':
      next = 0;
      break;
    case 'End':
      next = count - 1;
      break;
    default:
      return;
  }
  e.preventDefault();
  next = (next + count) % count;
  select(next);
  const group = e.currentTarget.closest('[role="radiogroup"]');
  group?.querySelectorAll<HTMLElement>('[role="radio"]')[next]?.focus();
}

/**
 * Chip picker. Multi-select chips are toggle buttons (aria-pressed);
 * with `single` the chips form a radiogroup.
 */
export function ChipSelect({
  options,
  value,
  onChange,
  max,
  label,
  single,
}: {
  options: Option[];
  value: string[];
  onChange: (v: string[]) => void;
  max?: number;
  label: string;
  single?: boolean;
}) {
  const anyOn = options.some((o) => value.includes(o.id));
  return (
    <div role={single ? 'radiogroup' : 'group'} aria-label={label} className="flex flex-wrap gap-2">
      {options.map((o, i) => {
        const on = value.includes(o.id);
        const state = single
          ? {
              role: 'radio' as const,
              'aria-checked': on,
              tabIndex: on || (!anyOn && i === 0) ? 0 : -1,
              onKeyDown: (e: KeyboardEvent<HTMLElement>) => radioKeys(e, i, options.length, (j) => onChange([options[j].id])),
            }
          : { 'aria-pressed': on };
        return (
          <button
            key={o.id}
            type="button"
            {...state}
            onClick={() => {
              if (single) onChange([o.id]);
              else if (on) onChange(value.filter((x) => x !== o.id));
              else if (!max || value.length < max) onChange([...value, o.id]);
            }}
            className={`rounded-full border px-3.5 py-1.5 text-sm transition ${
              on ? 'border-brand-500 bg-brand-500 text-white' : 'border-slate-200 bg-white text-slate-700 hover:border-brand-200'
            }`}
          >
            {on && <span aria-hidden="true">✓ </span>}
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

export function ScalePicker({ question, options, value, onChange }: { question: string; options: string[]; value: number; onChange: (v: number) => void }) {
  const id = useId();
  return (
    <div role="radiogroup" aria-labelledby={id} className="space-y-2">
      <div id={id} className="mb-2 font-semibold text-slate-800">{question}</div>
      {options.map((label, i) => {
        const on = value === i + 1;
        return (
          <button
            key={label}
            type="button"
            role="radio"
            aria-checked={on}
            tabIndex={on || (value < 1 && i === 0) ? 0 : -1}
            onKeyDown={(e) => radioKeys(e, i, options.length, (j) => onChange(j + 1))}
            onClick={() => onChange(i + 1)}
            className={`block w-full rounded-xl border px-4 py-2.5 text-start text-sm transition ${
              on ? 'border-brand-500 bg-brand-50 font-medium text-brand-700' : 'border-slate-200 bg-white text-slate-700 hover:border-brand-200'
            }`}
          >
            {on && <span aria-hidden="true">✓ </span>}
            {label}
          </button>
        );
      })}
    </div>
  );
}

/** Single choice between a few short answers; the pills wrap under the question. */
export function PillRadio<T extends string>({ label, options, value, onChange }: { label: string; options: { id: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  const id = useId();
  return (
    <div className="py-2.5">
      <div id={id} className="text-sm font-medium text-slate-800">{label}</div>
      <div role="radiogroup" aria-labelledby={id} className="mt-2 flex flex-wrap gap-2 text-sm">
        {options.map((o, i) => (
          <button
            key={o.id}
            type="button"
            role="radio"
            aria-checked={value === o.id}
            tabIndex={value === o.id ? 0 : -1}
            onKeyDown={(e) => radioKeys(e, i, options.length, (j) => onChange(options[j].id))}
            onClick={() => onChange(o.id)}
            className={`rounded-full border px-4 py-1.5 ${value === o.id ? 'border-brand-500 bg-brand-500 text-white' : 'border-slate-200 bg-white text-slate-600'}`}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export function YesNo({ label, value, onChange, hint }: { label: string; value: boolean; onChange: (v: boolean) => void; hint?: string }) {
  const id = useId();
  const { t } = useT();
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 py-2.5">
      <div className="min-w-0 break-words">
        <div id={`${id}-l`} className="text-sm font-medium text-slate-800">{label}</div>
        {hint && <div id={`${id}-h`} className="text-xs text-slate-500">{hint}</div>}
      </div>
      <div
        role="radiogroup"
        aria-labelledby={`${id}-l`}
        aria-describedby={hint ? `${id}-h` : undefined}
        className="flex shrink-0 overflow-hidden rounded-full border border-slate-200 text-sm"
      >
        {[true, false].map((v, i) => (
          <button
            key={String(v)}
            type="button"
            role="radio"
            aria-checked={value === v}
            tabIndex={value === v ? 0 : -1}
            onKeyDown={(e) => radioKeys(e, i, 2, (j) => onChange(j === 0))}
            onClick={() => onChange(v)}
            className={`px-4 py-1.5 ${value === v ? 'bg-brand-500 text-white' : 'bg-white text-slate-600'}`}
          >
            {v ? t('common.yes') : t('common.no')}
          </button>
        ))}
      </div>
    </div>
  );
}

export function Section({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="rounded-2xl bg-white p-4 shadow-sm">
      <div className="mb-2 flex items-center justify-between gap-2">
        <h2 className="text-sm font-bold text-slate-600">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

export function GapItem({ gap, otherName }: { gap: Gap; otherName: string }) {
  const { t } = useT();
  return (
    <li className="flex items-start gap-2 text-sm">
      <GapIcon size={16} className="mt-0.5 shrink-0" />
      <span>
        <span className="sr-only">{t('insightsView.gapSr')}</span>
        <b className="font-semibold">{gap.topic}:</b> {t('insightsView.gapLine', { mine: gap.mine, name: otherName, theirs: gap.theirs })}
      </span>
    </li>
  );
}

export function InsightsView({ insights, otherName, limit }: { insights: Insights; otherName: string; limit?: { shared: number; gaps: number } }) {
  const { t } = useT();
  const shared = limit ? insights.shared.slice(0, limit.shared) : insights.shared;
  const gaps = limit ? insights.gaps.slice(0, limit.gaps) : insights.gaps;
  return (
    <div className="space-y-3">
      {shared.length > 0 && (
        <div>
          <div className="mb-1 text-xs font-bold text-emerald-700">
            <span aria-hidden="true">✓ </span>{t('insightsView.shared')}
          </div>
          <ul className="space-y-1">
            {shared.map((s) => (
              <li key={s} className="flex items-start gap-2 text-sm">
                <span aria-hidden="true" className="mt-0.5 text-emerald-600">●</span>
                <span>{s}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {gaps.length > 0 && (
        <div>
          <div className="mb-1 text-xs font-bold text-amber-700">
            <span className="inline-flex items-center gap-1"><GapIcon size={14} />{t('insightsView.gaps')}</span>
          </div>
          <ul className="space-y-1">
            {gaps.map((g) => (
              <GapItem key={g.topic} gap={g} otherName={otherName} />
            ))}
          </ul>
        </div>
      )}
      {shared.length === 0 && gaps.length === 0 && <p className="text-sm text-slate-500">{t('insightsView.none')}</p>}
    </div>
  );
}

export function PrimaryButton(props: ButtonHTMLAttributes<HTMLButtonElement>) {
  const { className = '', ...rest } = props;
  return (
    <button
      {...rest}
      className={`rounded-2xl bg-brand-500 px-5 py-3 font-bold text-white shadow-lg shadow-brand-500/25 transition hover:bg-brand-600 disabled:cursor-not-allowed disabled:opacity-40 ${className}`}
    />
  );
}

/**
 * Page title for the main tabs (My Profile, Matches, Chats): same type, same logical-start alignment, and a solid sticky bar so
 * scrolling content never slides under the floating Home button (start corner) or accessibility button (end corner).
 * The floats clear the floating buttons in both directions.
 */
export function PageTitle({ children }: { children: ReactNode }) {
  return (
    // The floats keep clear the corners under the floating buttons. They are in px like the buttons, so large text
    // does not widen them, and a title that does not fit between them moves below.
    <div className="sticky top-0 z-30 flow-root min-h-[64px] bg-slate-50 px-[16px] pb-[8px] pt-[16px]">
      <span aria-hidden="true" className="float-start h-[40px] w-[48px]" />
      <span aria-hidden="true" className="float-end h-[40px] w-[144px]" />
      <h1 className="break-words text-2xl font-extrabold">{children}</h1>
    </div>
  );
}
