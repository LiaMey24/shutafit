import { motion } from 'framer-motion';
import { useId, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useDialog } from '../a11y/useDialog';
import { useT } from '../i18n';
import { buildInsights } from '../matching/insights';
import { matchScore } from '../matching/score';
import type { Profile } from '../types';
import { Avatar } from './ui';
import { CheckIcon, LikeIcon, SendIcon, SparklesIcon } from './icons';

/** Decorative confetti dots (static, so they respect "stop animations" and reduced motion). */
const DOTS = [
  'top-[8%] start-[14%] h-3 w-3 bg-life-200',
  'top-[14%] end-[10%] h-4 w-4 bg-brand-200',
  'top-[24%] start-[6%] h-2 w-2 bg-brand-400',
  'top-[30%] end-[22%] h-2.5 w-2.5 bg-life-200',
  'top-[52%] start-[8%] h-3 w-3 bg-life-200',
  'top-[56%] end-[7%] h-2.5 w-2.5 bg-brand-200',
  'top-[66%] start-[20%] h-2 w-2 bg-brand-400',
  'top-[70%] end-[24%] h-2 w-2 bg-life-600',
];

/**
 * "It's a FIT!" (Hebrew: "יש פיט!") mutual-match screen (Stitch "Final UI"): both photos with a heart badge, the match
 * percentage, what the two of you share (real data from the matching insights), and the actions.
 * The reference also has a conversation-starter card; that is not built because the product spec
 * excludes auto-generated ice-breakers (see CLAUDE.md).
 */
export default function MatchModal({ me, other, onClose }: { me: Profile; other: Profile; onClose: () => void }) {
  const navigate = useNavigate();
  const { t, lang } = useT();
  const ref = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const descId = useId();
  useDialog(ref, onClose);
  const score = useMemo(() => matchScore(me, other).total, [me, other]);
  const shared = useMemo(() => buildInsights(me, other, lang).shared.slice(0, 2), [me, other, lang]);
  return (
    <motion.div
      ref={ref}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={descId}
      tabIndex={-1}
      className="fixed inset-0 z-50 flex justify-center overflow-y-auto bg-brand-50"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
    >
      <div className="relative mx-auto flex min-h-full w-full max-w-[430px] flex-col items-center px-6 pt-14 pb-6 text-center">
        {DOTS.map((d) => (
          <span key={d} aria-hidden="true" className={`pointer-events-none absolute z-0 rounded-full ${d}`} />
        ))}
        <div className="relative z-10 flex w-full flex-1 flex-col items-center">
        <span className="rounded-full border border-brand-200 bg-brand-100 px-4 py-1.5 text-sm font-bold text-brand-700">
          <span className="inline-flex items-center gap-1.5">{t('match.badge')} <SparklesIcon size={16} /></span>
        </span>
        <motion.h2
          id={titleId}
          aria-label={t('match.headingLabel')}
          className="mt-6 text-5xl font-extrabold tracking-tight text-brand-600"
          initial={{ scale: 0.6, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: 'spring', damping: 12, delay: 0.1 }}
        >
          {t('match.heading')}
        </motion.h2>
        <p id={descId} className="mt-2 text-xl font-bold">
          {t('match.subtitle')}
          <span className="sr-only">. {t('match.description', { name: other.name })}</span>
        </p>

        {/* Photos: me first, then the other person, in reading order (mirrors with the language). */}
        <div className="my-8 flex items-center justify-center">
          <Avatar name={me.name} photo={me.photo} id="me" className="h-28 w-28 border-4 border-white text-4xl shadow-lg" />
          <span aria-hidden="true" className="z-10 -mx-4 flex h-11 w-11 items-center justify-center rounded-full border-4 border-white bg-brand-500 text-white shadow">
            <LikeIcon size={20} fill="currentColor" />
          </span>
          <Avatar name={other.name} photo={other.photo} id={other.id} className="h-28 w-28 border-4 border-white text-4xl shadow-lg" />
        </div>

        <p className="rounded-full border border-brand-200 bg-brand-100 px-5 py-2 text-lg font-bold text-brand-700">
          <span className="inline-flex items-center gap-1.5"><bdi dir="ltr">{score}%</bdi> {t('match.percentWord')} <CheckIcon size={20} /></span>
        </p>

        {shared.length > 0 && (
          <section className="mt-6 w-full rounded-2xl border border-slate-200 bg-white p-4 text-start">
            <h3 className="mb-2 text-sm font-bold text-slate-600">{t('match.shared')}</h3>
            <ul className="space-y-1.5">
              {shared.map((s) => (
                <li key={s} className="flex items-start gap-2 text-sm">
                  <span aria-hidden="true" className="mt-0.5 text-ok-600">✓</span>
                  <span>{s}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        <div className="mt-auto w-full space-y-3 pt-8">
          <button
            type="button"
            onClick={() => navigate(`/chat/${other.id}`)}
            className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-brand-500 font-bold text-white shadow-lg shadow-brand-500/25 transition hover:bg-brand-600"
          >
            {t('match.sendMessage')} <SendIcon width={18} height={18} className="rtl:-scale-x-100" />
          </button>
          <button type="button" onClick={onClose} className="min-h-[52px] w-full rounded-xl border border-brand-200 bg-brand-100 font-bold text-brand-700">
            {t('match.keepDiscovering')}
          </button>
        </div>
        </div>
      </div>
    </motion.div>
  );
}
