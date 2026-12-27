import { useState } from 'react';
import { useLang } from '../i18n';

/**
 * The interface-language button, at the top end corner of EVERY screen, beside the accessibility and theme buttons.
 * One tap switches between Hebrew and English. It shows the language it switches to, and names it in that language.
 */
export default function LanguageToggle() {
  const lang = useLang((s) => s.lang);
  const setLang = useLang((s) => s.setLang);
  const [announce, setAnnounce] = useState('');
  const next = lang === 'he' ? 'en' : 'he';
  const label = next === 'en' ? 'Switch to English' : 'מעבר לעברית';
  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-[45] mx-auto max-w-[430px]">
      <button
        type="button"
        lang={next}
        aria-label={label}
        title={label}
        onClick={() => {
          setLang(next);
          setAnnounce(next === 'he' ? 'השפה שונתה לעברית' : 'Language changed to English');
        }}
        className="pointer-events-auto absolute top-3 end-[7.25rem] flex h-10 w-10 items-center justify-center rounded-full bg-white text-sm font-bold text-brand-600 shadow-lg ring-1 ring-slate-200 transition hover:scale-105"
      >
        {next === 'en' ? 'EN' : 'עב'}
      </button>
      <p role="status" className="sr-only">{announce}</p>
    </div>
  );
}
