import { useState } from 'react';
import { useLang, useT, type Lang } from '../i18n';
import { LanguagesIcon } from './icons';
import SortMenu, { type SortOption } from './SortMenu';

const LANGUAGE_OPTIONS: SortOption<Lang>[] = [
  { id: 'he', label: 'עברית', lang: 'he' },
  { id: 'en', label: 'English', lang: 'en' },
];

/**
 * Interface-language row: label and icon at the logical start, a compact dropdown at the logical end. The names are always
 * in their own language, the change applies immediately (direction, saved choice, announcement) and nothing else changes.
 * Used in My Profile > Settings and, as `buttonOnly` (no visible label, smaller), in the onboarding top bar.
 */
export default function InterfaceLanguageMenu({ buttonOnly = false }: { buttonOnly?: boolean }) {
  const { t, lang } = useT();
  const setLang = useLang((s) => s.setLang);
  const [announce, setAnnounce] = useState('');
  return (
    <div className={buttonOnly ? '' : 'flex flex-wrap items-center justify-between gap-3'}>
      {!buttonOnly && <span className="flex items-center gap-2 text-sm font-medium"><LanguagesIcon size={18} className="text-brand-600" />{t('settings.language')}</span>}
      <SortMenu
        compact
        small={buttonOnly}
        label={t('settings.language')}
        options={LANGUAGE_OPTIONS}
        value={lang}
        onChange={(l) => {
          setLang(l);
          setAnnounce(l === 'he' ? 'השפה שונתה לעברית' : 'Language changed to English');
        }}
      />
      <p role="status" className="sr-only">{announce}</p>
    </div>
  );
}
