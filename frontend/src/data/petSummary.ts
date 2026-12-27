import type { Lang } from '../i18n';
import { optionLabel } from '../i18n/labels';
import type { HardFilters } from '../types';
import { PET_TYPES } from './questions';

/** "Has a pet: dog, cat · details", or null for someone without a pet. Kinds are translated; the free-text details stay as written. */
export function petSummary(f: HardFilters, lang: Lang = 'he'): string | null {
  if (!f.hasPet) return null;
  const kinds = (f.petTypes ?? []).map((id) => optionLabel(lang, PET_TYPES, id)).join(', ');
  const head = lang === 'en' ? 'Has a pet' : 'יש חיית מחמד';
  return [head + (kinds ? `: ${kinds}` : ''), f.petDetails].filter(Boolean).join(' · ');
}
