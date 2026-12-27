/**
 * Spoken languages. Stored as stable identifiers (lowercase ISO 639-1 codes), never as translated
 * labels: the labels live in the dictionaries under `languages.<id>` (src/i18n). To offer another
 * language, add its code here and a label in he.ts / en.ts; no migration is needed.
 */
/** The six languages offered first (they keep their hand-written labels in the dictionaries). */
export const PINNED_LANGUAGE_IDS = ['he', 'en', 'ru', 'ar', 'fr', 'es'] as const;

/**
 * Every language offered in the searchable list: ISO 639-1 codes (plus a few 3-letter codes), pinned languages first.
 * Their names come from `Intl.DisplayNames` in the interface language (see `languageLabel` in src/i18n/labels.ts), so there
 * is nothing to translate by hand. Any other 2-3 letter code that is already stored stays valid and is still shown.
 */
export const LANGUAGE_IDS: readonly string[] = [
  ...PINNED_LANGUAGE_IDS,
  'af', 'sq', 'am', 'hy', 'az', 'eu', 'be', 'bn', 'bs', 'bg', 'my', 'ca', 'zh', 'hr', 'cs', 'da', 'nl', 'et', 'fil', 'fi', 'ka', 'de', 'el',
  'gu', 'ht', 'ha', 'hi', 'hu', 'is', 'id', 'ga', 'it', 'ja', 'kn', 'kk', 'km', 'ko', 'ku', 'ky', 'lo', 'lv', 'lt', 'mk', 'ms', 'ml', 'mt',
  'mr', 'mn', 'ne', 'no', 'ps', 'fa', 'pl', 'pt', 'pa', 'ro', 'sr', 'si', 'sk', 'sl', 'so', 'sw', 'sv', 'ta', 'te', 'th', 'ti', 'tr', 'tk',
  'uk', 'ur', 'uz', 'vi', 'cy', 'yi', 'yo', 'zu',
];
export type LanguageId = string;

/** Any stored id must look like an ISO 639 code. The backend enforces the same pattern and limit. */
export const LANGUAGE_ID_PATTERN = /^[a-z]{2,3}$/;
export const MAX_LANGUAGES = 12;

/** Cleans a value coming from storage or the API: keeps valid ids, drops duplicates, caps the length, sorts. */
export function normalizeLanguages(input: unknown): string[] {
  if (!Array.isArray(input)) return [];
  const out: string[] = [];
  for (const v of input) {
    if (typeof v === 'string' && LANGUAGE_ID_PATTERN.test(v) && !out.includes(v)) out.push(v);
    if (out.length >= MAX_LANGUAGES) break;
  }
  // Canonical order (catalogue order, then any other code alphabetically) so the same selection is stored and read in the
  // same order on every device and card, whatever the interface language.
  const rank = (id: string) => {
    const i = LANGUAGE_IDS.indexOf(id);
    return i < 0 ? LANGUAGE_IDS.length : i;
  };
  return out.sort((a, b) => rank(a) - rank(b) || a.localeCompare(b));
}

export function toggleLanguage(list: string[] | undefined, id: string): string[] {
  const cur = normalizeLanguages(list);
  return cur.includes(id) ? cur.filter((x) => x !== id) : normalizeLanguages([...cur, id]);
}
