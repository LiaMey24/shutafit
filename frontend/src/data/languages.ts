/**
 * Spoken languages. Stored as stable identifiers (lowercase ISO 639-1 codes), never as translated
 * labels: the labels live in the dictionaries under `languages.<id>` (src/i18n). To offer another
 * language, add its code here and a label in he.ts / en.ts; no migration is needed.
 */
export const LANGUAGE_IDS = ['he', 'en', 'ru', 'ar', 'fr', 'es'] as const;
export type LanguageId = (typeof LANGUAGE_IDS)[number];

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
  // Canonical order (offered languages first, in list order, then any other code alphabetically) so the
  // same selection reads the same on every device and card.
  const rank = (id: string) => {
    const i = (LANGUAGE_IDS as readonly string[]).indexOf(id);
    return i < 0 ? LANGUAGE_IDS.length : i;
  };
  return out.sort((a, b) => rank(a) - rank(b) || a.localeCompare(b));
}

export function toggleLanguage(list: string[] | undefined, id: string): string[] {
  const cur = normalizeLanguages(list);
  return cur.includes(id) ? cur.filter((x) => x !== id) : normalizeLanguages([...cur, id]);
}
