import { Link } from 'react-router-dom';
import { useT } from '../i18n';
import { useApp } from '../store/useApp';
import { hasPersonalityAnswers } from './Personality';

/**
 * Skippable prompt after sign-up: hobbies and personality are optional and can be added or edited later in My Profile.
 * Shown until the person adds something or taps "Not now" (remembered on this device).
 */
export default function PersonalityPrompt({ inProfile = false, bar = false }: { inProfile?: boolean; bar?: boolean }) {
  const { t } = useT();
  const me = useApp((s) => s.me);
  const dismissed = useApp((s) => s.personalityPromptDismissed);
  const dismiss = useApp((s) => s.dismissPersonalityPrompt);
  if (!me || dismissed || me.personality.hobbies.length > 0 || hasPersonalityAnswers(me)) return null;
  if (bar) {
    // Slim one-line version for the Discover screen, which has no spare height.
    return (
      <section aria-label={t('prompt.title')} className="mb-2 flex shrink-0 items-center gap-2 rounded-xl border border-brand-200 bg-brand-50 px-3 py-1.5">
        <Link to="/me" className="flex min-h-[36px] min-w-0 flex-1 items-center text-xs font-bold text-brand-700">{t('prompt.bar')}</Link>
        <button type="button" onClick={dismiss} className="min-h-[36px] shrink-0 rounded-lg px-2 text-xs font-bold text-slate-600">{t('prompt.skip')}</button>
      </section>
    );
  }
  return (
    <section aria-label={t('prompt.title')} className="mb-3 rounded-2xl border border-brand-200 bg-brand-50 p-4">
      <h2 className="font-bold text-brand-700">{t('prompt.title')}</h2>
      <p className="mt-1 text-sm text-slate-700">{t('prompt.body')}</p>
      <div className="mt-3 flex gap-2">
        {inProfile ? (
          <span className="flex min-h-[44px] flex-1 items-center text-xs text-slate-600">{t('prompt.hereBelow')}</span>
        ) : (
          <Link to="/me" className="flex min-h-[44px] flex-1 items-center justify-center rounded-xl bg-brand-500 px-3 text-sm font-bold text-white">{t('prompt.add')}</Link>
        )}
        <button type="button" onClick={dismiss} className="min-h-[44px] rounded-xl border border-brand-200 bg-white px-4 text-sm font-bold text-brand-700">{t('prompt.skip')}</button>
      </div>
    </section>
  );
}
