import { LANGUAGE_IDS, toggleLanguage } from '../data/languages';
import { useT, type MessageKey } from '../i18n';
import { Chip } from './design';

/**
 * Spoken-languages multi-select. Selections are stable ids (see data/languages.ts); only the labels
 * are translated. Chips are toggle buttons, so it works with keyboard and screen readers.
 */
export default function LanguagePicker({ value, onChange }: { value: string[] | undefined; onChange: (next: string[]) => void }) {
  const { t } = useT();
  const selected = value ?? [];
  return (
    <div role="group" aria-label={t('languages.title')} className="flex flex-wrap gap-2">
      {LANGUAGE_IDS.map((id) => (
        <Chip key={id} variant="brand" selected={selected.includes(id)} onClick={() => onChange(toggleLanguage(selected, id))}>
          {t(`languages.${id}` as MessageKey)}
        </Chip>
      ))}
    </div>
  );
}
