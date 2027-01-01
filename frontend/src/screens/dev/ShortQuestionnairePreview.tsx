import { useState } from 'react';
import HabitScale from '../../components/HabitScale';
import InterfaceLanguageMenu from '../../components/InterfaceLanguageMenu';
import { HabitFields } from '../../components/ProfileFields';
import { PrimaryButton } from '../../components/ui';
import { emptyProfile } from '../../data/newProfile';
import { HABIT_QUESTIONS, scaleValue } from '../../data/questions';
import { useT } from '../../i18n';
import type { Profile } from '../../types';

/**
 * DEVELOPMENT-ONLY preview (route /dev/short-questionnaire, not in the production bundle): the questionnaire the team is
 * considering, with ONLY the living-habit questions. It uses the real habit controls and the real "all of them must be
 * answered" rule, keeps its answers in this page's own state, and saves nothing: no profile, no store, no database. The
 * personality questions, the onboarding validation and the matching formula are unchanged (see docs/short-questionnaire-proposal.md).
 */
export default function ShortQuestionnairePreview() {
  const { t } = useT();
  const [draft, setDraft] = useState<Profile>(emptyProfile()); // every habit starts unanswered (0): nothing is assumed
  const [done, setDone] = useState(false);
  const complete = HABIT_QUESTIONS.every((q) => (scaleValue(draft, q.key) ?? 0) >= 1);

  return (
    <div className="space-y-4 px-5 pb-16 pt-16">
      <p role="note" className="rounded-xl border border-amber-500 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900 dark:bg-amber-500/10 dark:text-amber-200">{t('devPreview.badge')}</p>
      <InterfaceLanguageMenu />
      <h1 className="mt-2 text-2xl font-extrabold">{t('onboarding.steps.s4Title')}</h1>
      <p className="text-sm text-slate-600">{t('devPreview.note')}</p>

      {!done ? (
        <>
          <HabitFields card value={draft} update={(fn) => setDraft(fn)} />
          {!complete && <p id="short-hint" className="text-xs text-slate-600">{t('devPreview.hint')}</p>}
          <PrimaryButton className="min-h-[48px] w-full" disabled={!complete} aria-describedby={complete ? undefined : 'short-hint'} onClick={() => setDone(true)}>
            {t('devPreview.cta')}
          </PrimaryButton>
        </>
      ) : (
        <section className="space-y-4 rounded-2xl bg-white p-4 shadow-sm">
          <h2 className="text-sm font-bold text-slate-600">{t('devPreview.answers')}</h2>
          {HABIT_QUESTIONS.map((q) => (
            <HabitScale key={q.key} habit={q.key} mine={scaleValue(draft, q.key)} />
          ))}
          <p className="text-xs text-slate-600">{t('devPreview.notSaved')}</p>
          <button type="button" onClick={() => setDone(false)} className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white font-semibold text-slate-700">
            {t('devPreview.edit')}
          </button>
        </section>
      )}
    </div>
  );
}
